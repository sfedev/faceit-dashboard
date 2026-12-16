// Parsea los .dem de ./demos con demoparser2 y escribe data/demos-parsed.json
// Uso: node parse-demos.mjs [steamid64]      (por defecto lo lee de data/raw.json)
//
// Todas las coordenadas salen NORMALIZADAS al radar 0..1024 (ver maps.mjs), listas para el SVG del dashboard.
// Cada highlight lleva además un `replay` con snapshots cada 16 ticks de todos los jugadores de esa ronda.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { createRequire } from 'module';
import { toRadar } from './maps.mjs';
import { TICKRATE, OVERPEEK_TICKS, OVERPEEK_RADIUS, UNUSED_UTIL_AFTER, NOFIRE_WINDOW, dist3d, unitsToMeters, normWeapon, isGrenadeOrKnife,
  analyzeRound, classifyBuy, coordinationFlag, aggregate, emptyTotals, addRound, mergeTotals,
  MEASURED_FUSE_TICKS, DEFUSE_S, analyzePostPlant, emptyPostplant, addPostplantRound, mergePostplant, summarizePostplant } from './lib/analysis.mjs';

const require = createRequire(import.meta.url);
const DEMOS = 'demos';
const CACHE = path.join(DEMOS, '.cache');
const OUT = 'data/demos-parsed.json';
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
const validId = v => (v && v !== 'undefined' && v !== 'null' && v !== '0' ? v : null);
const r4 = v => (v == null ? null : +Number(v).toFixed(4));
/** Distancia 3D atacante→víctima de un player_death, en metros */
const evDist = e => {
  const a = { x: num(get(e, 'attacker_X')), y: num(get(e, 'attacker_Y')), z: num(get(e, 'attacker_Z')) }, v = { x: num(get(e, 'user_X')), y: num(get(e, 'user_Y')), z: num(get(e, 'user_Z')) };
  if ([a.x, a.y, v.x, v.y].some(q => q === null || Number.isNaN(q))) return null;
  return +unitsToMeters(dist3d(a, v)).toFixed(1);
};
/** Nombre mostrado de los demás jugadores. Por defecto, el real (la web publicada va cifrada y los datos se suben cifrados: ver radar-pack.mjs).
 *  Con ANONYMIZE=1 se sustituyen por Teammate n / Enemy n. */
const ANON = process.env.ANONYMIZE === '1';
function makeAlias(names = new Map()) {
  const m = new Map(), c = { T: 0, E: 0 };
  return (id, rel) => { if (!m.has(id)) { c[rel]++; m.set(id, (!ANON && names.get(id)) || (rel === 'T' ? 'Teammate ' : 'Enemy ') + c[rel]); } return m.get(id); };
}
const UTIL = new Set(['hegrenade', 'inferno', 'molotov', 'incgrenade', 'incendiary']);

/**
 * Snapshots de movimiento de una ronda entre winStart..winEnd (ticks).
 * Formato compacto:
 *   players: [{name, team:'CT'|'T', me}]   (índice 0 = yo)
 *   frames:  [[tSeg, [[x, y, yaw, vivo] | null, ...]]]   (un elemento por jugador, mismo orden)
 *   kills:   [{t, a, v, ax, ay, vx, vy, w, hs}]           (a/v = índice de jugador; t exacto de la baja)
 */
function buildReplay(fp, mapKey, winStart, winEnd, roundEvents, alias) {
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
  const players = ids.map(id => ({ name: id === me ? (first.get(id).name || 'zHqdes') : alias(id, teamOf(first.get(id).team_num) === myT ? 'T' : 'E'), team: teamOf(first.get(id).team_num) === 2 ? 'T' : 'CT', me: id === me }));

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
  // Humos y molotovs activos (con su duración real si hay evento de expiración) y estado de la bomba
  const T = tk => +((tk - winStart) / TICKRATE).toFixed(2), utils = [], bomb = [];
  for (const e of roundEvents) {
    const isS = e.event_name === 'smokegrenade_detonate', isM = e.event_name === 'inferno_startburn';
    if (!isS && !isM) continue;
    const [x, y] = toRadar(mapKey, num(get(e, 'x')), num(get(e, 'y'))); if (x === null) continue;
    const exp = roundEvents.find(q => q.event_name === (isS ? 'smokegrenade_expired' : 'inferno_expire') && q.entityid === e.entityid && q.tick >= e.tick);
    const dur = exp ? (exp.tick - e.tick) / TICKRATE : (isS ? 20 : 7);
    if (e.tick > winEnd || e.tick + dur * TICKRATE < winStart) continue;
    utils.push({ type: isS ? 'smoke' : 'molo', t: T(e.tick), x, y, dur: +dur.toFixed(1) });
  }
  const BT = { bomb_dropped: 'drop', bomb_pickup: 'pickup', bomb_planted: 'plant', bomb_defused: 'defuse' };
  for (const e of roundEvents) {
    if (!BT[e.event_name] || e.tick > winEnd) continue;
    const [x, y] = toRadar(mapKey, num(get(e, 'user_X')), num(get(e, 'user_Y')));
    bomb.push({ t: T(e.tick), type: BT[e.event_name], x, y, p: idx.get(String(get(e, 'user_steamid'))) ?? -1 });
  }
  return { tickrate: TICKRATE, step: STEP, dur: frames.length ? frames[frames.length - 1][0] : 0, players, frames, kills, utils, bomb };
}

function parseOne(file) {
  const fp = plain(file);
  const header = dp.parseHeader(fp) || {};
  const map = header.map_name || 'unknown';
  const mapKey = map.replace(/^de_/, '');
  let ev = dp.parseEvents(fp, ['player_death', 'player_hurt', 'round_start', 'round_end', 'round_freeze_end',
    'smokegrenade_detonate', 'flashbang_detonate', 'inferno_startburn', 'hegrenade_detonate', 'player_blind',
    'smokegrenade_expired', 'inferno_expire', 'weapon_fire', 'bomb_planted', 'bomb_dropped', 'bomb_pickup', 'bomb_defused',
    'bomb_exploded', 'bomb_begindefuse', 'bomb_abortdefuse'], ['X', 'Y', 'Z', 'team_num', 'last_place_name'], []);   // bomb_abortdefuse no siempre se emite: nada depende de él
  if (!Array.isArray(ev)) ev = Object.values(ev || {});
  ev.sort((a, b) => (a.tick ?? 0) - (b.tick ?? 0));
  const starts = ev.filter(e => e.event_name === 'round_start').map(e => e.tick);
  const ends = ev.filter(e => e.event_name === 'round_end');
  const freezeEnds = ev.filter(e => e.event_name === 'round_freeze_end').map(e => e.tick);

  const out = { file, map, date: fs.statSync(path.join(DEMOS, file)).mtime.toISOString(), rounds: 0, roundsWon: 0, roundsLost: 0,
    kills: [], deaths: [], weapons: {}, highlights: [], clutches: { attempts: 0, won: 0 }, multi: { k3: 0, k4: 0, k5: 0 }, roundsDetail: [], utility: [] };
  let prevEnd = -1, roundNo = 0;
  const names = new Map();
  for (const e of ev) if (e.event_name === 'player_death') for (const k of ['user', 'attacker']) { const id = String(get(e, k + '_steamid')), n = get(e, k + '_name'); if (validId(id) && n && !names.has(id)) names.set(id, String(n)); }
  const alias = makeAlias(names), lobby = new Map(), meTotals = emptyTotals();

  // Pre-pase: un único parseTicks con el fin del tiempo de compra de cada ronda (economía) y el instante previo a cada muerte mía (inventario, posiciones)
  const want = new Set();
  { let pe = -1; for (const en of ends) { const t0 = Math.max(-1, ...starts.filter(x => x < en.tick && x > pe)); pe = en.tick; if (t0 < 0) continue; want.add(Math.max(t0, ...freezeEnds.filter(t => t > t0 && t <= en.tick))); } }
  for (const e of ev) if (e.event_name === 'player_death' && String(get(e, 'user_steamid')) === me) want.add(e.tick - 1);
  for (const e of ev) if (e.event_name === 'bomb_planted') want.add(e.tick);   // vivos en el momento del plant
  // Mecha real de esta demo: mediana de planted -> exploded
  const fuses = ev.filter(e => e.event_name === 'bomb_exploded').map(x => { const p = ev.filter(e => e.event_name === 'bomb_planted' && e.tick < x.tick).pop(); return p ? x.tick - p.tick : null; }).filter(Boolean).sort((a, b) => a - b);
  const fuseTicks = fuses.length ? (fuses[(fuses.length - 1) >> 1] + fuses[fuses.length >> 1]) / 2 : MEASURED_FUSE_TICKS;
  const postplant = emptyPostplant();
  postplant.fuseS = +(fuseTicks / TICKRATE).toFixed(1);
  const snap = new Map();
  try {
    let tr = dp.parseTicks(fp, ['X', 'Y', 'Z', 'health', 'team_num', 'active_weapon_name', 'inventory', 'balance', 'current_equip_value'], [...want]);
    if (!Array.isArray(tr)) tr = Object.values(tr || {});
    for (const r of tr) { if (!snap.has(r.tick)) snap.set(r.tick, []); snap.get(r.tick).push(r); }
  } catch (err) { console.log('\n  (snapshots de economía/inventario no disponibles: ' + err.message + ')'); }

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
          out.deaths.push({ x, y, weapon: wname(e.weapon), round: roundNo, side, dist: evDist(e) });
        }
        if (aid === me && vid !== me && aTeam !== vTeam) {
          kills++; wUsed.push(wname(e.weapon)); firstKillTick ||= e.tick;
          out.weapons[wname(e.weapon)] = (out.weapons[wname(e.weapon)] || 0) + 1;
          const [x, y] = toRadar(mapKey, num(get(e, 'attacker_X')), num(get(e, 'attacker_Y')));
          const [vx, vy] = toRadar(mapKey, num(get(e, 'user_X')), num(get(e, 'user_Y')));
          out.kills.push({ x, y, vx, vy, weapon: wname(e.weapon), hs: !!e.headshot, round: roundNo, side, dist: evDist(e) });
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
    // ---- Análisis ampliado: KAST, asistencias, economía, errores de disciplina y benchmarks del lobby ----
    const nd = e => ({ tick: e.tick, v: idOf(e, 'user'), a: idOf(e, 'attacker'), s: validId(idOf(e, 'assister')), vT: teamOf(get(e, 'user_team_num')), aT: teamOf(get(e, 'attacker_team_num')), hs: !!e.headshot, w: wname(e.weapon) });
    const ndeaths = dEv.map(nd);
    const nhurts = re.filter(e => e.event_name === 'player_hurt' && e.tick >= live).map(e => ({ a: idOf(e, 'attacker'), v: idOf(e, 'user'), aT: teamOf(get(e, 'attacker_team_num')), vT: teamOf(get(e, 'user_team_num')), dmg: Number(get(e, 'dmg_health') || 0) }));
    const snapL = snap.get(live) || [];
    let roster = snapL.filter(r => teamOf(r.team_num)).map(r => ({ id: String(r.steamid), team: teamOf(r.team_num) }));
    if (roster.length < 10) { const seen = new Map(roster.map(p => [p.id, p])); for (const d of ndeaths) { if (d.vT && !seen.has(d.v)) seen.set(d.v, { id: d.v, team: d.vT }); if (d.aT && d.a && !seen.has(d.a)) seen.set(d.a, { id: d.a, team: d.aT }); } roster = [...seen.values()]; }
    if (!roster.some(p => p.id === me)) roster.push({ id: me, team: myTeam });
    const stats = analyzeRound({ deaths: ndeaths, hurts: nhurts, roster, live });
    for (const p of roster) {
      const st = stats.get(p.id);
      if (p.id === me) addRound(meTotals, st);
      else { const key = alias(p.id, p.team === myTeam ? 'T' : 'E'); if (!lobby.has(key)) lobby.set(key, { alias: key, mate: p.team === myTeam, totals: emptyTotals() }); addRound(lobby.get(key).totals, st); }
    }
    const my = stats.get(me);

    // Economía: valor de equipo de todo mi equipo al acabar el tiempo de compra
    const mineRow = snapL.find(r => String(r.steamid) === me), teamRows = snapL.filter(r => teamOf(r.team_num) === myTeam), eq = r => Number(r.current_equip_value) || 0;
    let econ = null;
    if (mineRow && teamRows.length) {
      const avg = teamRows.reduce((t, r) => t + eq(r), 0) / teamRows.length, mates = teamRows.filter(r => String(r.steamid) !== me).map(eq);
      econ = { type: classifyBuy(roundNo, avg), equip: eq(mineRow), teamAvg: Math.round(avg), mates, flag: coordinationFlag(eq(mineRow), mates) };
    }

    // Disciplina táctica (solo si muero en la ronda)
    const err = { overpeek: false, unusedUtil: false, noFire: false };
    let myW = 'other';
    if (myDeath) {
      const snapD = snap.get(myDeath.tick - 1) || [], meRow = snapD.find(r => String(r.steamid) === me), afterLive = (myDeath.tick - live) / TICKRATE;
      myW = normWeapon(meRow && meRow.active_weapon_name);
      const myPos = meRow ? { x: meRow.X, y: meRow.Y, z: meRow.Z } : { x: num(get(myDeath, 'user_X')), y: num(get(myDeath, 'user_Y')), z: num(get(myDeath, 'user_Z')) };
      // Over-peek: baja y muerte en <= 3.5 s sin ningún compañero vivo a <= 650 u para hacer trade
      if (snapD.length && myKillEvs.some(k => k.tick < myDeath.tick && myDeath.tick - k.tick <= OVERPEEK_TICKS))
        err.overpeek = !snapD.some(r => String(r.steamid) !== me && teamOf(r.team_num) === myTeam && num(r.health) > 0 && dist3d({ x: r.X, y: r.Y, z: r.Z }, myPos) <= OVERPEEK_RADIUS);
      // Morir con humo/flash en el inventario pasados 25 s de ronda
      if (meRow && afterLive > UNUSED_UTIL_AFTER) err.unusedUtil = (meRow.inventory || []).some(n => /smoke|flash/i.test(n));
      // Morir a tiros sin haber disparado en los 2 s previos
      const aT = teamOf(get(myDeath, 'attacker_team_num'));
      if (aT && aT !== myTeam && !isGrenadeOrKnife(myDeath.weapon) && afterLive >= 2)
        err.noFire = !re.some(e => e.event_name === 'weapon_fire' && idOf(e, 'user') === me && e.tick > myDeath.tick - NOFIRE_WINDOW && e.tick <= myDeath.tick && !isGrenadeOrKnife(e.weapon));
    }
    out.roundsDetail.push({ round: roundNo, side, won: winner ? winner === myTeam : null, kills: myKillEvs.length, assists: my.a, died: !!myDeath, survived: !myDeath, kast: my.kast, dmg: Math.round(my.dmg),
      deathT: myDeath ? +((myDeath.tick - live) / TICKRATE).toFixed(1) : null, dur, opening, traded, tradeKills, mateDeaths, utilDmg: Math.round(utilDmg), clutch: clutchN || 0, econ, err });
    // ---- Post-plant / retake ----
    const planted = re.find(e => e.event_name === 'bomb_planted' && e.tick >= live);
    if (planted) {
      const exploded = re.find(e => e.event_name === 'bomb_exploded'), defused = re.find(e => e.event_name === 'bomb_defused');
      const defuses = re.filter(e => e.event_name === 'bomb_begindefuse').map(e => ({ tick: e.tick, id: idOf(e, 'user'), kit: !!e.haskit }));
      const plantRows = (snap.get(planted.tick) || []).filter(r => teamOf(r.team_num));
      const before = dEv.filter(d => d.tick <= planted.tick);
      const aliveOf = t => (plantRows.length ? plantRows.filter(r => teamOf(r.team_num) === t && num(r.health) > 0).length : 5 - before.filter(d => teamOf(get(d, 'user_team_num')) === t).length);
      const meRow = plantRows.find(r => String(r.steamid) === me);
      const reason = String(get(end, 'reason') ?? '');
      // is_defusing solo hace falta para distinguir pérdidas por no llevar kit: se muestrea cada STEP durante los 5 s de cada intento sin kit
      let defusingSamples = null;
      const noKit = defuses.filter(x => !x.kit);
      if (side === 'CT' && exploded && noKit.length) {
        const ticks = [];
        for (const x of noKit) for (let t = x.tick; t <= x.tick + DEFUSE_S.kit * TICKRATE; t += STEP) ticks.push(t);
        try {
          let rows = dp.parseTicks(fp, ['is_defusing'], ticks);
          if (!Array.isArray(rows)) rows = Object.values(rows || {});
          if (rows.some(r => typeof r.is_defusing === 'boolean')) {
            defusingSamples = new Map();
            for (const r of rows) { if (!defusingSamples.has(r.tick)) defusingSamples.set(r.tick, new Set()); if (r.is_defusing) defusingSamples.get(r.tick).add(String(r.steamid)); }
          }
        } catch (err) { console.log(`\n  (is_defusing no disponible: ${err.message})`); }
      }
      const place = String(get(planted, 'user_last_place_name') ?? '').match(/bombsite ?([ab])/i);
      addPostplantRound(postplant, analyzePostPlant({ round: roundNo, live, side, me, plant: { tick: planted.tick, site: place ? place[1].toUpperCase() : null, by: idOf(planted, 'user') },
        explodeTick: exploded ? exploded.tick : null, defuse: defused ? { tick: defused.tick, by: idOf(defused, 'user') } : null, endTick: end.tick, winner, reason,
        deaths: ndeaths, defuses, alive: { T: aliveOf(2), CT: aliveOf(3) }, meAlive: meRow ? num(meRow.health) > 0 : !before.some(d => idOf(d, 'user') === me),
        myFireTicks: re.filter(e => e.event_name === 'weapon_fire' && idOf(e, 'user') === me && !isGrenadeOrKnife(e.weapon)).map(e => e.tick), defusingSamples, fuseTicks }));
    }

    // Marca cada kill/muerte de esta ronda para el análisis por zonas, distancias y errores
    for (const d of out.deaths) if (d.round === roundNo) { d.opening = opening === 'death'; d.traded = traded; d.myWeapon = myW; d.err = Object.entries(err).filter(([, v]) => v).map(([k]) => k); }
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
      try { replay = buildReplay(fp, mapKey, winStart, winEnd, re, alias); }
      catch (err) { console.log(`\n  (replay ronda ${roundNo} no disponible: ${err.message})`); }
      for (const [type, detail] of found)
        out.highlights.push({ type, round: roundNo, side, detail, weapons: [...new Set(wUsed)], replay });
    }
  }
  // Benchmarks del lobby: métricas agregadas de mis compañeros y rivales (anonimizados) en esta demo
  const othersTotals = emptyTotals(); lobby.forEach(p => mergeTotals(othersTotals, p.totals));
  const fmt = (t) => { const a = aggregate(t); return { totals: t, rounds: a.rounds, kd: r4(a.kd), adr: r4(a.adr), hs: r4(a.hs), kast: r4(a.kast), entry: r4(a.entry), trade: r4(a.trade), surv: r4(a.surv) }; };
  out.lobbyBenchmarks = { me: fmt(meTotals), others: fmt(othersTotals), players: [...lobby.values()].sort((x, y) => (y.mate - x.mate) || x.alias.localeCompare(y.alias)).map(p => ({ alias: p.alias, mate: p.mate, ...fmt(p.totals) })) };
  out.postplant = postplant;
  return out;
}

// Caché por demo: solo se parsean las demos nuevas o modificadas (clave = nombre + tamaño + mtime + versión del parser + steamid).
// La versión es el hash del código de análisis: si cambias parse-demos.mjs, lib/analysis.mjs o maps.mjs se reparsean todas las demos solas.
const PARSER_VERSION = crypto.createHash('sha1').update(['parse-demos.mjs', 'lib/analysis.mjs', 'maps.mjs'].map(f => fs.readFileSync(f)).join('\n')).digest('hex').slice(0, 8);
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
// Referencia agregada de todos los lobbies (suma de totales → métricas ponderadas por rondas)
const poolOf = side => demos.reduce((t, d) => mergeTotals(t, (d.lobbyBenchmarks && d.lobbyBenchmarks[side].totals) || emptyTotals()), emptyTotals());
const mkPool = side => { const t = poolOf(side), a = aggregate(t); return { totals: t, rounds: a.rounds, kd: r4(a.kd), adr: r4(a.adr), hs: r4(a.hs), kast: r4(a.kast), entry: r4(a.entry), trade: r4(a.trade), surv: r4(a.surv) }; };
const lobbyBenchmarks = { demos: demos.length, rounds: poolOf('others').rounds / 9 | 0, me: mkPool('me'), others: mkPool('others') };
// Post-plant agregado de todas las demos, con proporciones y supervivencia ya calculadas
const postplant = { ...summarizePostplant(demos.reduce((t, d) => (d.postplant ? mergePostplant(t, d.postplant) : t), emptyPostplant())),
  demos: demos.length, totalRounds: demos.reduce((s, d) => s + d.rounds, 0) };
fs.writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString(), steamid: me, lobbyBenchmarks, postplant, demos }));
console.log(`\nGuardado ${OUT} (${demos.length}/${files.length} demos)`);
