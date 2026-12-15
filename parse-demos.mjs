// Parsea los .dem de ./demos con demoparser2 y escribe data/demos-parsed.json
// Uso: node parse-demos.mjs [steamid64]      (por defecto lo lee de data/raw.json)
//
// Todas las coordenadas salen NORMALIZADAS al radar 0..1024 (ver maps.mjs), listas para el SVG del dashboard.
// Cada highlight lleva además un `replay` con snapshots cada 16 ticks de todos los jugadores de esa ronda.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { createRequire } from 'module';
import { toRadar } from './maps.mjs';

const require = createRequire(import.meta.url);
const DEMOS = 'demos';
const CACHE = path.join(DEMOS, '.cache');
const OUT = 'data/demos-parsed.json';
const TICKRATE = 64;   // CS2 FACEIT: 64 ticks/s
const STEP = 16;       // snapshot cada 16 ticks (0.25 s)

let dp;
try { dp = require('@laihoe/demoparser2'); }
catch { console.error('Falta demoparser2. Ejecuta: npm install'); process.exit(1); }

const me = String(process.argv[2] || (fs.existsSync('data/raw.json') ? JSON.parse(fs.readFileSync('data/raw.json')).player.steam_id_64 : '') || '');
if (!me) { console.error('No tengo tu steamid64. Pásalo como argumento: node parse-demos.mjs 7656...'); process.exit(1); }

fs.mkdirSync(DEMOS, { recursive: true });
const files = fs.readdirSync(DEMOS).filter(f => /\.dem(\.zst|\.gz)?$/i.test(f));
if (!files.length) {
  console.log('No hay demos en ./demos. Copia aquí tus .dem (o .dem.zst / .dem.gz de FACEIT) y vuelve a ejecutar.');
  if (fs.existsSync(OUT)) fs.rmSync(OUT);
  process.exit(0);
}

// Devuelve la ruta a un .dem plano (descomprime a demos/.cache si hace falta)
function plain(file) {
  const src = path.join(DEMOS, file);
  if (/\.dem$/i.test(file)) return src;
  fs.mkdirSync(CACHE, { recursive: true });
  const dst = path.join(CACHE, file.replace(/\.(zst|gz)$/i, ''));
  if (fs.existsSync(dst)) return dst;
  const buf = fs.readFileSync(src);
  const out = /\.zst$/i.test(file) ? zlib.zstdDecompressSync(buf) : zlib.gunzipSync(buf);
  fs.writeFileSync(dst, out);
  return dst;
}

const get = (e, k, ...alts) => { for (const key of [k, ...alts]) if (e[key] !== undefined && e[key] !== null) return e[key]; return undefined; };
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
const teamOf = v => { if (v === 2 || v === 3) return v; const s = String(v ?? '').toUpperCase(); return s === 'T' || s === '2' ? 2 : s === 'CT' || s === '3' ? 3 : null; };
const wname = w => String(w || '').replace(/^weapon_/, '');
const UTIL = new Set(['hegrenade', 'inferno', 'molotov', 'incgrenade', 'incendiary']);

/**
 * Snapshots de movimiento de una ronda entre winStart..winEnd (ticks).
 * Formato compacto:
 *   players: [{name, team:'CT'|'T', me}]   (índice 0 = yo)
 *   frames:  [[tSeg, [[x, y, yaw, vivo] | null, ...]]]   (un elemento por jugador, mismo orden)
 *   kills:   [{t, a, v, ax, ay, vx, vy, w, hs}]           (a/v = índice de jugador; t exacto de la baja)
 */
function buildReplay(fp, mapKey, winStart, winEnd, roundEvents) {
  const ticks = [];
  for (let t = winStart; t <= winEnd; t += STEP) ticks.push(t);
  let rows = dp.parseTicks(fp, ['X', 'Y', 'yaw', 'team_num', 'health'], ticks);
  if (!Array.isArray(rows)) rows = Object.values(rows || {});
  rows = rows.filter(r => teamOf(r.team_num));
  if (!rows.length) return null;

  // Jugadores: yo primero, luego mi equipo, luego rivales
  const first = new Map();
  for (const r of rows) if (!first.has(String(r.steamid))) first.set(String(r.steamid), r);
  const myT = teamOf(first.get(me)?.team_num);
  const ids = [...first.keys()].sort((a, b) => {
    const rank = id => id === me ? 0 : teamOf(first.get(id).team_num) === myT ? 1 : 2;
    return rank(a) - rank(b);
  });
  const idx = new Map(ids.map((id, i) => [id, i]));
  const players = ids.map(id => ({ name: first.get(id).name || id, team: teamOf(first.get(id).team_num) === 2 ? 'T' : 'CT', me: id === me }));

  const byTick = new Map();
  for (const r of rows) {
    if (!byTick.has(r.tick)) byTick.set(r.tick, new Array(ids.length).fill(null));
    const [x, y] = toRadar(mapKey, num(r.X), num(r.Y));
    if (x === null) continue;
    byTick.get(r.tick)[idx.get(String(r.steamid))] = [x, y, Math.round(num(r.yaw) ?? 0), num(r.health) > 0 ? 1 : 0];
  }
  const frames = [...byTick.keys()].sort((a, b) => a - b).map(tk => [+((tk - winStart) / TICKRATE).toFixed(2), byTick.get(tk)]);

  const kills = roundEvents.filter(e => e.event_name === 'player_death' && e.tick >= winStart && e.tick <= winEnd).map(e => {
    const [ax, ay] = toRadar(mapKey, num(get(e, 'attacker_X')), num(get(e, 'attacker_Y')));
    const [vx, vy] = toRadar(mapKey, num(get(e, 'user_X')), num(get(e, 'user_Y')));
    return { t: +((e.tick - winStart) / TICKRATE).toFixed(2), a: idx.get(String(get(e, 'attacker_steamid'))) ?? -1, v: idx.get(String(get(e, 'user_steamid'))) ?? -1,
      ax, ay, vx, vy, w: wname(e.weapon), hs: !!e.headshot };
  });
  return { tickrate: TICKRATE, step: STEP, dur: frames.length ? frames[frames.length - 1][0] : 0, players, frames, kills };
}

function parseOne(file) {
  const fp = plain(file);
  const header = dp.parseHeader(fp) || {};
  const map = header.map_name || 'unknown';
  const mapKey = map.replace(/^de_/, '');
  let ev = dp.parseEvents(fp, ['player_death', 'player_hurt', 'round_start', 'round_end', 'round_freeze_end',
    'smokegrenade_detonate', 'flashbang_detonate', 'inferno_startburn', 'hegrenade_detonate', 'player_blind'], ['X', 'Y', 'team_num'], []);
  if (!Array.isArray(ev)) ev = Object.values(ev || {});
  ev.sort((a, b) => (a.tick ?? 0) - (b.tick ?? 0));
  const starts = ev.filter(e => e.event_name === 'round_start').map(e => e.tick);
  const ends = ev.filter(e => e.event_name === 'round_end');
  const freezeEnds = ev.filter(e => e.event_name === 'round_freeze_end').map(e => e.tick);

  const out = { file, map, date: fs.statSync(path.join(DEMOS, file)).mtime.toISOString(), rounds: 0, roundsWon: 0, roundsLost: 0,
    kills: [], deaths: [], weapons: {}, highlights: [], clutches: { attempts: 0, won: 0 }, multi: { k3: 0, k4: 0, k5: 0 }, roundsDetail: [], utility: [] };
  let prevEnd = -1, roundNo = 0;

  for (const end of ends) {
    const ts = Math.max(-1, ...starts.filter(s => s < end.tick && s > prevEnd));
    prevEnd = end.tick;
    if (ts < 0) continue;
    const re = ev.filter(e => e.tick > ts && e.tick <= end.tick);
    const winner = teamOf(get(end, 'winner'));
    roundNo++;

    // Mi equipo en esta ronda
    let myTeam = null;
    for (const e of re) {
      if (String(get(e, 'user_steamid')) === me) myTeam = teamOf(get(e, 'user_team_num')) ?? myTeam;
      if (String(get(e, 'attacker_steamid')) === me) myTeam = teamOf(get(e, 'attacker_team_num')) ?? myTeam;
      if (myTeam) break;
    }
    if (!myTeam) continue;
    out.rounds++;
    if (winner) (winner === myTeam ? out.roundsWon++ : out.roundsLost++);
    const side = myTeam === 2 ? 'T' : 'CT';

    let aliveMine = 5, aliveEnemy = 5, iAlive = true, clutchN = 0, clutchTick = 0, kills = 0, utilDmg = 0, firstUtilTick = 0, firstKillTick = 0;
    const wUsed = [];
    for (const e of re) {
      if (e.event_name === 'player_death') {
        const vTeam = teamOf(get(e, 'user_team_num')), aTeam = teamOf(get(e, 'attacker_team_num'));
        const vid = String(get(e, 'user_steamid')), aid = String(get(e, 'attacker_steamid'));
        if (vTeam === myTeam) aliveMine--; else aliveEnemy--;
        if (vid === me) {
          iAlive = false;
          const [x, y] = toRadar(mapKey, num(get(e, 'user_X')), num(get(e, 'user_Y')));
          out.deaths.push({ x, y, weapon: wname(e.weapon), round: roundNo, side });
        }
        if (aid === me && vid !== me && aTeam !== vTeam) {
          kills++; wUsed.push(wname(e.weapon)); firstKillTick ||= e.tick;
          out.weapons[wname(e.weapon)] = (out.weapons[wname(e.weapon)] || 0) + 1;
          const [x, y] = toRadar(mapKey, num(get(e, 'attacker_X')), num(get(e, 'attacker_Y')));
          const [vx, vy] = toRadar(mapKey, num(get(e, 'user_X')), num(get(e, 'user_Y')));
          out.kills.push({ x, y, vx, vy, weapon: wname(e.weapon), hs: !!e.headshot, round: roundNo, side });
        }
        if (iAlive && aliveMine === 1 && aliveEnemy >= 1 && !clutchN) { clutchN = aliveEnemy; clutchTick = e.tick; }
      } else if (e.event_name === 'player_hurt') {
        if (String(get(e, 'attacker_steamid')) === me && teamOf(get(e, 'attacker_team_num')) !== teamOf(get(e, 'user_team_num')) && UTIL.has(wname(e.weapon))) {
          utilDmg += Number(get(e, 'dmg_health') || 0); firstUtilTick ||= e.tick;
        }
      }
    }
    // ---- Detalle por ronda para el análisis (duelos de apertura, trades, tiempo de vida) ----
    const live = Math.max(ts, ...freezeEnds.filter(t => t > ts && t <= end.tick));
    const dEv = re.filter(e => e.event_name === 'player_death' && e.tick >= live);
    const idOf = (e, k) => String(get(e, k + '_steamid'));
    const TRADE = 4 * TICKRATE;   // un trade es vengar una baja en <= 4 s
    let opening = null;
    if (dEv[0]) {
      if (idOf(dEv[0], 'attacker') === me) opening = 'kill';          // FK: primera baja de la ronda es mía
      else if (idOf(dEv[0], 'user') === me) opening = 'death';        // FD: la primera muerte es la mía
      else opening = teamOf(get(dEv[0], 'attacker_team_num')) === myTeam ? 'team-kill' : 'team-death';
    }
    const myDeath = dEv.find(e => idOf(e, 'user') === me);
    const traded = myDeath ? dEv.some(e => e.tick > myDeath.tick && e.tick - myDeath.tick <= TRADE && idOf(e, 'user') === idOf(myDeath, 'attacker') && teamOf(get(e, 'attacker_team_num')) === myTeam) : false;
    const myKillEvs = dEv.filter(e => idOf(e, 'attacker') === me && idOf(e, 'user') !== me && teamOf(get(e, 'attacker_team_num')) !== teamOf(get(e, 'user_team_num')));
    const tradeKills = myKillEvs.filter(k => dEv.some(d => d.tick < k.tick && k.tick - d.tick <= TRADE && idOf(d, 'attacker') === idOf(k, 'user') && teamOf(get(d, 'user_team_num')) === myTeam)).length;
    // compañeros que murieron estando yo vivo (los únicos a los que podía hacer trade)
    const mateDeaths = dEv.filter(e => teamOf(get(e, 'user_team_num')) === myTeam && idOf(e, 'user') !== me && (!myDeath || e.tick < myDeath.tick)).length;
    const dur = +((end.tick - live) / TICKRATE).toFixed(1);
    out.roundsDetail.push({ round: roundNo, side, won: winner ? winner === myTeam : null, kills: myKillEvs.length, died: !!myDeath,
      deathT: myDeath ? +((myDeath.tick - live) / TICKRATE).toFixed(1) : null, dur, opening, traded, tradeKills, mateDeaths, utilDmg: Math.round(utilDmg), clutch: clutchN || 0 });
    // Marca cada kill/muerte de esta ronda para el análisis por zonas
    for (const d of out.deaths) if (d.round === roundNo) { d.opening = opening === 'death'; d.traded = traded; }
    const firstMyKill = out.kills.find(k => k.round === roundNo);
    for (const k of out.kills) if (k.round === roundNo) k.opening = opening === 'kill' && k === firstMyKill;

    // ---- Utilidad lanzada por mí (posición de detonación normalizada al radar) ----
    const blinds = re.filter(e => e.event_name === 'player_blind' && idOf(e, 'attacker') === me);
    const hurts = re.filter(e => e.event_name === 'player_hurt' && idOf(e, 'attacker') === me && teamOf(get(e, 'attacker_team_num')) !== teamOf(get(e, 'user_team_num')));
    const molos = [];
    for (const e of re) {
      if (idOf(e, 'user') !== me) continue;
      const [x, y] = toRadar(mapKey, num(get(e, 'x')), num(get(e, 'y')));
      if (x === null) continue;
      const base = { x, y, round: roundNo, side, t: +((e.tick - live) / TICKRATE).toFixed(1) };
      if (e.event_name === 'smokegrenade_detonate') out.utility.push({ type: 'smoke', ...base });
      else if (e.event_name === 'flashbang_detonate') {
        let bl = blinds.filter(b => b.entityid !== undefined && b.entityid === e.entityid);
        if (!bl.length) bl = blinds.filter(b => Math.abs(b.tick - e.tick) <= 2);
        const enemy = bl.filter(b => teamOf(get(b, 'user_team_num')) !== myTeam);
        const mates = bl.filter(b => teamOf(get(b, 'user_team_num')) === myTeam && idOf(b, 'user') !== me && num(b.blind_duration) > 1.5);
        const eff = enemy.filter(b => num(b.blind_duration) > 1.5);   // cegados más de 1.5 s
        out.utility.push({ type: 'flash', ...base, blinded: eff.length, blindSec: +eff.reduce((s, b) => s + num(b.blind_duration), 0).toFixed(1), touched: enemy.length, teamBlinded: mates.length });
      } else if (e.event_name === 'hegrenade_detonate') {
        const dm = hurts.filter(h => wname(h.weapon) === 'hegrenade' && Math.abs(h.tick - e.tick) <= 3);
        out.utility.push({ type: 'he', ...base, dmg: Math.round(dm.reduce((s, h) => s + Number(get(h, 'dmg_health') || 0), 0)), hit: new Set(dm.map(h => idOf(h, 'user'))).size });
      } else if (e.event_name === 'inferno_startburn') {
        const item = { type: 'molo', ...base, dmg: 0, hit: new Set() };
        molos.push({ tick: e.tick, item }); out.utility.push(item);
      }
    }
    // Daño de fuego: al molotov más reciente que lleve <= 8 s ardiendo
    for (const h of hurts.filter(h => wname(h.weapon) === 'inferno')) {
      const m = molos.filter(m => m.tick <= h.tick && h.tick - m.tick <= 8 * TICKRATE).pop();
      if (m) { m.item.dmg += Number(get(h, 'dmg_health') || 0); m.item.hit.add(idOf(h, 'user')); }
    }
    for (const m of molos) { m.item.dmg = Math.round(m.item.dmg); m.item.hit = m.item.hit.size; }

    if (kills === 3) out.multi.k3++;
    if (kills === 4) out.multi.k4++;
    if (kills >= 5) out.multi.k5++;

    const found = [];
    if (kills >= 5) found.push(['ACE', '5 kills en la ronda']);
    else if (kills === 4) found.push(['4K', '4 kills en la ronda']);
    else if (kills === 3) found.push(['3K', '3 kills en la ronda']);
    if (clutchN) {
      out.clutches.attempts++;
      if (winner === myTeam && iAlive) { out.clutches.won++; if (clutchN >= 2) found.push(['CLUTCH', `1v${clutchN} ganado`]); }
    }
    if (utilDmg >= 70) found.push(['UTIL', `${Math.round(utilDmg)} de daño con utilidad`]);

    if (found.length) {
      // Ventana del replay: desde 6 s antes de la primera acción relevante hasta 3 s después de la última baja
      const deaths = re.filter(e => e.event_name === 'player_death');
      const anchor = Math.min(...[firstKillTick, clutchTick, firstUtilTick].filter(Boolean), deaths[0]?.tick ?? end.tick);
      const winStart = Math.max(ts, anchor - 6 * TICKRATE);
      const winEnd = Math.min(end.tick, (deaths.length ? deaths[deaths.length - 1].tick : anchor) + 3 * TICKRATE);
      let replay = null;
      try { replay = buildReplay(fp, mapKey, winStart, winEnd, re); }
      catch (err) { console.log(`\n  (replay ronda ${roundNo} no disponible: ${err.message})`); }
      for (const [type, detail] of found)
        out.highlights.push({ type, round: roundNo, side, detail, weapons: [...new Set(wUsed)], replay });
    }
  }
  return out;
}

// Caché por demo: solo se parsean las demos nuevas o modificadas (clave = nombre + tamaño + mtime + versión del parser + steamid).
// Si cambias la lógica de este archivo, sube PARSER_VERSION para forzar el reparseo de todas.
const PARSER_VERSION = 3;
const DCACHE = 'data/demo-cache';
fs.mkdirSync(DCACHE, { recursive: true });
const keyOf = f => { const st = fs.statSync(path.join(DEMOS, f)); return `v${PARSER_VERSION}_${me}_${st.size}_${Math.round(st.mtimeMs)}_${f.replace(/[^\w.-]/g, '_')}.json`; };
const demos = [], keep = new Set();
for (const f of files) {
  const ck = keyOf(f), cp = path.join(DCACHE, ck); keep.add(ck);
  process.stdout.write(`${f} ... `);
  try {
    let r;
    if (fs.existsSync(cp)) { r = JSON.parse(fs.readFileSync(cp, 'utf8')); console.log('(caché) '); }
    else { r = parseOne(f); fs.writeFileSync(cp, JSON.stringify(r)); }
    demos.push(r); console.log(`${r.map}, ${r.rounds} rondas, ${r.kills.length} kills, ${r.highlights.length} highlights`);
  } catch (e) { console.log('ERROR: ' + e.message); }
}
// Limpia cachés de demos que ya no existen
for (const c of fs.readdirSync(DCACHE)) if (!keep.has(c)) fs.rmSync(path.join(DCACHE, c));
demos.sort((x, y) => String(y.date).localeCompare(String(x.date)));
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString(), steamid: me, demos }));
console.log(`\nGuardado ${OUT} (${demos.length}/${files.length} demos)`);
