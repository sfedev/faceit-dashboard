// Funciones PURAS (sin I/O) sobre data/raw.json: sinergia con compañeros, rendimiento por mitades y tarjetas de mapa.
// De terceros solo sale el nickname: nunca player_id, avatar, faceit_url ni game_player_id.
import { wilson, prop, newcombeDiff, zBonferroni } from './analysis.mjs';
export { wilson, newcombeDiff, zBonferroni };

const num = v => Number(v) || 0;
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

// ---------- Sinergia ----------
/** Stat agregado desde sumas (nunca medias de ratios). */
function statOf(games) {
  let w = 0, k = 0, d = 0, dmg = 0, rounds = 0;
  for (const g of games) { w += num(g.m.Result); k += num(g.m.Kills); d += num(g.m.Deaths); dmg += num(g.m.Damage); rounds += num(g.m.Rounds); }
  return { n: games.length, w, wr: prop(w, games.length), k, d, kd: d ? k / d : k || null, dmg, rounds, adr: rounds ? dmg / rounds : null };
}
const diff = (a, b) => (a == null || b == null ? null : a - b);
const deltaWrOf = (a, b) => newcombeDiff(a.w, a.n, b.w, b.n);
function verdictOf(s, ref, m, minN) {
  if (s.n < minN) return 'muestra-insuficiente';
  const ci = newcombeDiff(s.w, s.n, ref.w, ref.n, zBonferroni(m));
  return ci && ci.lo > 0 ? 'mejor' : ci && ci.hi < 0 ? 'peor' : 'sin-diferencia';
}
const initialsOf = (nick, alias) => (String(nick).match(/[\p{L}\p{N}]/gu) || []).slice(0, 2).join('').toUpperCase() || alias;

export function buildSynergy(raw, { minTogether = 3, minN = 10, minSolo = 20, blocks = 4 } = {}) {
  const me = raw.player.player_id, rows = new Map((raw.matches || []).map(m => [m['Match Id'], m]));
  const games = [];
  for (const h of raw.history || []) {
    const m = rows.get(h.match_id), teams = Object.values(h.teams || {});
    const mine = teams.find(t => (t.players || []).some(p => p.player_id === me));
    if (!m || !mine) continue;
    games.push({ m, at: num(h.started_at), mates: mine.players.filter(p => p.player_id !== me), enemies: teams.filter(t => t !== mine).flatMap(t => t.players || []) });
  }
  games.sort((a, b) => a.at - b.at);

  const seen = new Map();   // id -> { nick, games }, en orden de primera partida juntos
  for (const g of games) for (const p of g.mates) {
    if (!seen.has(p.player_id)) seen.set(p.player_id, { id: p.player_id, games: [] });
    const e = seen.get(p.player_id); e.nick = p.nickname; e.games.push(g);
  }
  const habitual = [...seen.values()].filter(e => e.games.length >= minTogether).sort((a, b) => b.games.length - a.games.length);   // estable: desempata la primera partida juntos
  habitual.forEach((e, i) => { e.alias = 'C' + (i + 1); });
  const aliasOf = new Map(habitual.map(e => [e.id, e.alias]));
  for (const g of games) g.stack = g.mates.map(p => aliasOf.get(p.player_id)).filter(Boolean).sort((a, b) => a.slice(1) - b.slice(1));

  const soloGames = games.filter(g => !g.stack.length), stackGames = games.filter(g => g.stack.length);
  const soloq = statOf(soloGames), withAny = statOf(stackGames);
  const baseline = soloq.n < minSolo ? 'complement' : 'soloq';
  const refFor = own => { if (baseline === 'soloq') return soloq; const set = new Set(own); return statOf(games.filter(g => !set.has(g))); };

  const groups = new Map();
  for (const g of stackGames) { const key = g.stack.join('+'); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(g); }
  const lineupGroups = [...groups].filter(([, gs]) => gs.length >= minTogether).sort((a, b) => b[1].length - a[1].length);
  const mLineups = lineupGroups.filter(([, gs]) => gs.length >= minN).length;
  const lineups = lineupGroups.map(([key, gs]) => {
    const s = statOf(gs), ref = refFor(gs);
    return { key, members: key.split('+'), ...s, deltaWr: deltaWrOf(s, ref), verdict: verdictOf(s, ref, mLineups, minN) };
  });

  const mMates = habitual.filter(e => e.games.length >= minN).length;
  const mates = habitual.map(e => {
    const s = statOf(e.games), ref = refFor(e.games);
    const overlap = habitual.filter(o => o !== e).map(o => {
      const both = e.games.filter(g => o.games.includes(g)).length;
      return { alias: o.alias, jaccard: both / (e.games.length + o.games.length - both) };
    }).filter(o => o.jaccard > 0).sort((a, b) => b.jaccard - a.jaccard);
    return { alias: e.alias, nick: e.nick, initials: initialsOf(e.nick, e.alias), ...s, soloWith: e.games.filter(g => g.stack.length === 1).length,
      deltaWr: deltaWrOf(s, ref), deltaKd: diff(s.kd, ref.kd), deltaAdr: diff(s.adr, ref.adr), overlap, verdict: verdictOf(s, ref, mMates, minN) };
  });

  // Mantel-Haenszel (diferencia de riesgos) "con habitual - SoloQ" en bloques temporales consecutivos
  let top = 0, bottom = 0;
  for (let i = 0; i < blocks; i++) {
    const block = games.slice(Math.round(i * games.length / blocks), Math.round((i + 1) * games.length / blocks));
    const on = block.filter(g => g.stack.length), off = block.filter(g => !g.stack.length);
    if (!on.length || !off.length) continue;
    const wins = gs => gs.reduce((s, g) => s + num(g.m.Result), 0);
    top += (wins(on) * off.length - wins(off) * on.length) / block.length;
    bottom += on.length * off.length / block.length;
  }

  const level = (gs, key) => mean(gs.flatMap(g => g[key]).map(p => Number(p.skill_level)).filter(v => v > 0));
  const lobbyOf = gs => ({ enemyLvl: level(gs, 'enemies'), mateLvl: level(gs, 'mates') });
  const iso = g => (g ? new Date(g.at * 1000).toISOString() : null);

  return { v: 1, window: { matches: games.length, from: iso(games[0]), to: iso(games[games.length - 1]) }, minTogether, baseline,
    soloq, withAnyHabitual: { ...withAny, deltaWr: deltaWrOf(withAny, soloq) }, stratified: { blocks, d: bottom ? top / bottom : null },
    lobby: { soloq: lobbyOf(soloGames), stack: lobbyOf(stackGames) }, lineups, mates };
}

// ---------- Mitades ----------
/** Rondas ganadas por MI equipo en cada mitad; d = tasa 2ª (ajustada) - tasa 1ª. */
export function matchHalves(m) {
  const R = num(m.Rounds), F = num(m['Final Score']), w = num(m.Result);
  const f = Number(m['First Half Score']), s = Number(m['Second Half Score']);
  const n2 = Math.min(R, 24) - 12, ot = R > 24, base = { f, s, n2, w, ot };
  if (!Number.isFinite(f) || !Number.isFinite(s) || (R <= 24 && Math.max(F, R - F) !== 13)) return { valid: false, reason: 'incomplete', ...base, d: null };
  if (n2 < 2) return { valid: false, reason: 'shortHalf', ...base, d: null };
  // En regulación se quita la última ronda: la gana por construcción el ganador de la partida
  const r2adj = ot ? s / 12 : (s - w) / (n2 - 1);
  return { valid: true, ...base, d: r2adj - f / 12 };
}

export function buildHalves(matches, { minN = 30, minEffect = 0.04 } = {}) {
  const excluded = { incomplete: 0, shortHalf: 0 }, ok = [];
  for (const m of matches) { const h = matchHalves(m); if (h.valid) ok.push(h); else excluded[h.reason]++; }
  const n = ok.length, ds = ok.map(h => h.d), avg = mean(ds);
  const sd = n > 1 ? Math.sqrt(ds.reduce((t, d) => t + (d - avg) ** 2, 0) / (n - 1)) : null;
  const half = sd == null ? null : 1.96 * sd / Math.sqrt(n), lo = half == null ? null : avg - half, hi = half == null ? null : avg + half;
  const r1 = mean(ok.map(h => h.f / 12)), r2adj = mean(ok.map(h => h.f / 12 + h.d)), per12 = r => (r == null ? null : 12 * (2 * r - 1));
  const verdict = n < minN || lo == null ? 'insuficiente' : lo > 0 && avg >= minEffect ? 'slow-starter' : hi < 0 && avg <= -minEffect ? 'fade' : 'neutral';
  const ots = matches.filter(m => num(m.Rounds) > 24);
  return { v: 1, nTotal: matches.length, nValid: n, excluded, r1, r2adj, diff1Per12: per12(r1), diff2Per12: per12(r2adj),
    d: { mean: avg, lo, hi, sd, n }, minN, minEffect, verdict,
    ot: { ...prop(ots.filter(m => num(m.Result)).length, ots.length), roundsWon: ots.reduce((t, m) => t + num(m['Overtime score']), 0), roundsPlayed: ots.reduce((t, m) => t + num(m.Rounds) - 24, 0) } };
}

// ---------- Tarjetas de mapa ----------
// Claves de stats.segments. FACEIT trae intercambiadas las etiquetas "Sniper Kill Rate": aquí se recalcula desde los totales.
const RAW = { matches: 'Matches', wins: 'Wins', rounds: 'Rounds', k: 'Kills', d: 'Deaths', hs: 'Headshots', dmg: 'Total Damage',
  c1w: 'Total 1v1 Wins', c1n: 'Total 1v1 Count', c2w: 'Total 1v2 Wins', c2n: 'Total 1v2 Count',
  entryN: 'Total Entry Count', entryW: 'Total Entry Wins', extRounds: 'Total Rounds with extended stats', flashW: 'Total Flash Successes', flashN: 'Total Flash Count',
  sniper: 'Total Sniper Kills', extKills: 'Total Kills with extended stats' };
const PROPS = { wr: ['wins', 'matches'], hs: ['hs', 'k'], clutch1v1: ['c1w', 'c1n'], clutch1v2: ['c2w', 'c2n'], entryRate: ['entryN', 'extRounds'],
  entrySuccess: ['entryW', 'entryN'], flashSuccess: ['flashW', 'flashN'], sniperShare: ['sniper', 'extKills'] };

function mapFields(t, minPct, insufficient) {
  const out = { matches: t.matches, rounds: t.rounds, kd: t.d ? t.k / t.d : t.k || null, adr: t.rounds ? t.dmg / t.rounds : null,
    sniperPerRound: { k: t.sniper, rounds: t.extRounds, rate: t.extRounds ? t.sniper / t.extRounds : null } };
  for (const [key, [w, n]] of Object.entries(PROPS)) out[key] = prop(t[w], t[n], insufficient ? Infinity : minPct);
  return out;
}

export function buildMapCards(segments, { minMatches = 5, minPct = 10, minFlag = 20 } = {}) {
  const maps = (segments || []).filter(s => s.mode === '5v5' && s.type === 'Map').map(s => ({ label: s.label, t: Object.fromEntries(Object.entries(RAW).map(([k, name]) => [k, num(s.stats[name])])) }));
  const all = Object.fromEntries(Object.keys(RAW).map(k => [k, maps.reduce((sum, m) => sum + m.t[k], 0)]));
  const cards = maps.map(({ label, t }) => ({ map: label.toLowerCase(), label, insufficient: t.matches < minMatches, ...mapFields(t, minPct, t.matches < minMatches), flags: [] }))
    .sort((a, b) => b.matches - a.matches);
  // Auto-benchmark: cada mapa contra el resto de mapas sin él, con Bonferroni sobre todos los pares evaluados
  const pairs = [];
  for (const c of cards) if (!c.insufficient) for (const metric of Object.keys(PROPS)) {
    const [w, n] = PROPS[metric], mine = c[metric], restN = all[n] - mine.n;
    if (mine.n >= minFlag && restN > 0) pairs.push({ c, metric, mine, restW: all[w] - mine.w, restN });
  }
  const z = zBonferroni(pairs.length);
  for (const { c, metric, mine, restW, restN } of pairs) {
    const ci = newcombeDiff(mine.w, mine.n, restW, restN, z);
    if (ci && (ci.lo > 0 || ci.hi < 0)) c.flags.push({ metric, dir: ci.d > 0 ? '+' : '-', ...ci });
  }
  return { v: 1, scope: 'lifetime', source: 'segments-5v5', pooled: mapFields(all, minPct, false), cards };
}

export function buildInsights(raw) {
  return { synergy: buildSynergy(raw), halves: buildHalves(raw.matches || []), maps: buildMapCards(raw.stats?.segments) };
}
