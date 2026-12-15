// Game State Integration de CS2: normaliza lo que envía el juego, guarda el último estado y lo reparte por SSE.
// Solo lectura y pasivo: el juego nos manda datos (POST) y nosotros no devolvemos nada al juego.
import { EventEmitter } from 'events';
import fs from 'fs';

export const STALE_MS = 10000;                 // sin pulso en 10 s → pestaña IN-GAME deshabilitada
const ACTIVE_PHASES = new Set(['warmup', 'live', 'intermission']);
const n = v => (v === undefined || v === null || v === '' || Number.isNaN(+v) ? null : +v);

/** Payload crudo de GSI → vista compacta para el dashboard */
export function normalize(p, prev) {
  const map = p.map || {}, round = p.round || {}, pl = p.player || {}, st = pl.state || {}, ms = pl.match_stats || {};
  const mine = !p.provider || !pl.steamid || String(pl.steamid) === String(p.provider.steamid);   // en espectador/GOTV player ≠ tú
  const ct = map.team_ct || {}, t = map.team_t || {};
  const weapons = Object.values(pl.weapons || {}).map(w => ({ name: String(w.name || '').replace(/^weapon_/, ''), type: w.type || '', state: w.state || '', ammo: n(w.ammo_clip), reserve: n(w.ammo_reserve) }));
  const bomb = round.bomb || null, pcd = p.phase_countdowns || {};
  const bombPrev = prev && prev.round && prev.round.bomb;
  const side = pl.team === 'CT' || pl.team === 'T' ? pl.team : null;
  const roster = Object.keys(p.allplayers_id || p.allplayers_match_stats || {}).filter(id => /^\d{17}$/.test(id));
  return {
    map: map.name ? String(map.name).replace(/^de_/, '') : null,
    mapPhase: map.phase || null,
    mode: map.mode || null,                       // competitive | scrimcomp2v2 (Wingman) | deathmatch…
    roundNo: n(map.round) === null ? null : n(map.round) + 1,   // GSI cuenta rondas jugadas
    score: { ct: n(ct.score) ?? 0, t: n(t.score) ?? 0 },
    losses: { ct: n(ct.consecutive_round_losses) ?? 0, t: n(t.consecutive_round_losses) ?? 0 },
    round: { phase: round.phase || null, bomb, winTeam: round.win_team || null },
    bombElapsed: bomb === 'planted' ? (bombPrev === 'planted' && prev.round.bombSince ? (Date.now() - prev.round.bombSince) / 1000 : 0) : null,
    bombRemainingGsi: pcd.phase === 'bomb' ? n(pcd.phase_ends_in) : null,
    me: mine && pl.steamid ? {
      steamid: String(pl.steamid), name: pl.name || '', side, health: n(st.health), armor: n(st.armor), helmet: !!st.helmet, defuse: !!st.defusekit,
      armorN: n(st.armor), money: n(st.money), equip: n(st.equip_value), k: n(ms.kills) ?? 0, d: n(ms.deaths) ?? 0, a: n(ms.assists) ?? 0, mvps: n(ms.mvps) ?? 0, score: n(ms.score) ?? 0,
      roundKills: n(st.round_kills) ?? 0, weapons,
    } : null,
    roster,
  };
}

export class Gsi extends EventEmitter {
  constructor() { super(); this.view = null; this.last = 0; this.sim = false; this.bombSince = 0; this.timer = null; this.setMaxListeners(50); }
  ingest(payload, sim = false) {
    this.sim = sim; this.last = Date.now();
    const v = normalize(payload, this.view);
    if (v.round.bomb === 'planted') { if (!this.bombSince) this.bombSince = Date.now() - (v.bombRemainingGsi != null ? (40 - v.bombRemainingGsi) * 1000 : 0); v.round.bombSince = this.bombSince; v.bombElapsed = (Date.now() - this.bombSince) / 1000; }
    else { this.bombSince = 0; this.bombRef = null; }
    // Cuenta atrás AUTORITATIVA del juego (phase_countdowns.phase_ends_in): se re-sincroniza en cada pulso; si no llega, se estima desde la plantada
    if (v.round.bomb === 'planted' && v.bombRemainingGsi != null) this.bombRef = { rem: v.bombRemainingGsi, t: this.last };
    if (v.round.bomb === 'planted') this.logBomb(v);
    this.view = v; this.emit('state', this.snapshot());
  }
  snapshot() {
    const v = this.view, age = this.last ? Date.now() - this.last : null;
    const active = !!(v && v.map && age !== null && age <= STALE_MS && ACTIVE_PHASES.has(v.mapPhase));
    if (v && v.round.bomb === 'planted' && this.bombSince) { v.bombElapsed = (Date.now() - this.bombSince) / 1000; v.bombRemaining = this.bombRef ? Math.max(0, this.bombRef.rem - (Date.now() - this.bombRef.t) / 1000) : Math.max(0, 40 - v.bombElapsed); v.bombSource = this.bombRef ? 'gsi' : 'estimado'; }
    return { active, sim: this.sim, age, now: Date.now(), state: v };
  }
  /** Diagnóstico: muestras de la cuenta atrás de la bomba (data/gsi-bomb.log) para comparar nuestro reloj con el del juego */
  logBomb(v) { if (this.sim) return; try { fs.appendFileSync('data/gsi-bomb.log', `${new Date().toISOString()} map=${v.map} mode=${v.mode} gsiRemaining=${v.bombRemainingGsi} ourElapsed=${((Date.now() - this.bombSince) / 1000).toFixed(2)}\n`); } catch { /* sin carpeta data */ } }
  startHeartbeat() { this.timer ||= setInterval(() => this.emit('state', this.snapshot()), 2500); this.timer.unref?.(); }
  stopSim() { if (this.simTimer) { clearTimeout(this.simTimer); this.simTimer = null; } }

  /** Partida simulada: warmup → freezetime (compra) → live → bomba plantada → over. Escenarios: full | force | eco */
  simulate(scenario = 'force') {
    this.stopSim();
    const wm = scenario === 'wingman', money = { full: 5200, force: 2650, eco: 900, wingman: 800 }[scenario] ?? 2650, loss = { full: [0, 1], force: [3, 1], eco: [4, 0], wingman: [0, 0] }[scenario] || [3, 1], RN = wm ? 8 : 13;
    const mk = (phase, mapPhase, rnd, extra = {}) => ({
      provider: { steamid: '76561198000000000' },
      map: { name: wm ? 'de_inferno' : 'de_inferno', ...(wm ? { mode: 'scrimcomp2v2' } : {}), phase: mapPhase, round: rnd, team_ct: { score: 6, consecutive_round_losses: loss[1] }, team_t: { score: 7, consecutive_round_losses: loss[0] } },
      round: { phase, ...(extra.bomb ? { bomb: extra.bomb } : {}) },
      player: { steamid: '76561198000000000', name: 'zHqdes', team: 'CT', state: { health: 100, armor: phase === 'freezetime' ? 0 : 100, helmet: phase !== 'freezetime', money: phase === 'freezetime' ? money : 200, equip_value: 800, defusekit: false },
        match_stats: { kills: 9, assists: 2, deaths: 5, mvps: 2, score: 24 },
        weapons: { weapon_0: { name: 'weapon_knife', type: 'Knife', state: 'holstered' }, weapon_1: { name: 'weapon_usp_silencer', type: 'Pistol', state: 'active', ammo_clip: 12 } } },
      ...(extra.pcd ? { phase_countdowns: extra.pcd } : {}),
    });
    const seq = [[0, () => mk('freezetime', 'warmup', 0)], [2500, () => mk('freezetime', 'live', RN)], [12500, () => mk('live', 'live', RN)], [20000, () => mk('live', 'live', RN, { bomb: 'planted' })]];
    for (let s = 21; s <= 62; s += 1) seq.push([20000 + (s - 20) * 1000, () => mk('live', 'live', RN, { bomb: 'planted' })]);
    seq.push([62500, () => mk('over', 'live', RN, { bomb: 'exploded' })], [68000, () => ({ provider: { steamid: '76561198000000000' }, map: { name: 'de_inferno', phase: 'gameover' } })]);
    const t0 = Date.now(); let i = 0;
    const step = () => { if (i >= seq.length) return; const [at, f] = seq[i++]; this.simTimer = setTimeout(() => { this.ingest(f(), true); step(); }, Math.max(0, t0 + at - Date.now())); };
    step(); return { scenario, steps: seq.length };
  }
}
