// Sinergia, mitades, mapas, post-plant, validación y humo de la UI nueva.
// Los logs del CI son visibles: ninguna aserción sobre datos reales debe volcar su contenido (solo assert.ok con texto fijo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { MAPS } from '../maps.mjs';
import { ZONES } from '../zones.mjs';
import * as A from '../lib/analysis.mjs';
import { buildSynergy, matchHalves, buildHalves, buildMapCards, buildInsights } from '../lib/insights.mjs';
import { validateRaw, validateDemos, checkBundle } from '../validate.mjs';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} no está a ${eps} de ${b}`);
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- Intervalos ---------- */
test('wilson / newcombeDiff / zBonferroni: extremos y valores de referencia', () => {
  assert.deepEqual(A.wilson(0, 0), { w: 0, n: 0, p: null, lo: 0, hi: 1 });
  assert.equal(A.wilson(0, 8).lo, 0); assert.ok(A.wilson(0, 8).hi > 0.2);
  assert.equal(A.wilson(8, 8).hi, 1); assert.ok(A.wilson(8, 8).lo < 0.8);
  near(A.wilson(19, 39).lo, 0.34, 0.005); near(A.wilson(19, 39).hi, 0.64, 0.005);
  near(A.zBonferroni(1), 1.96, 0.001); assert.ok(A.zBonferroni(20) > A.zBonferroni(2));
  assert.equal(A.newcombeDiff(1, 2, 0, 0), null); assert.equal(A.newcombeDiff(0, 0, 1, 2), null);
  const x = A.newcombeDiff(56, 70, 48, 80);   // ejemplo publicado del método 10: 0.2000 [0.0524, 0.3339]
  near(x.d, 0.2, 1e-9); near(x.lo, 0.0524, 0.0005); near(x.hi, 0.3339, 0.0005);
  const z = A.newcombeDiff(0, 10, 10, 10);
  assert.ok(z.lo >= -1 && z.hi <= 1 && z.d === -1);
});

/* ---------- Mitades ---------- */
const hm = (rounds, final, f, s, o = 0) => ({ Rounds: String(rounds), 'Final Score': String(final), Result: final > rounds - final ? '1' : '0', 'First Half Score': String(f), 'Second Half Score': String(s), 'Overtime score': String(o) });

test('matchHalves: incompleta, OT sin rondas de prórroga, ronda decisiva y OT = s/12', () => {
  const inc = matchHalves(hm(12, 12, 12, 0));
  assert.equal(inc.valid, false); assert.equal(inc.reason, 'incomplete');
  assert.equal(matchHalves(hm(28, 12, 6, 6, 0)).ot, true, 'OT por Rounds > 24, aunque Overtime score = 0');
  near(matchHalves(hm(24, 13, 7, 6)).d, 5 / 11 - 7 / 12);
  near(matchHalves(hm(24, 11, 5, 6)).d, 6 / 11 - 5 / 12);
  near(matchHalves(hm(30, 16, 4, 8, 4)).d, 8 / 12 - 4 / 12);
});
test('buildHalves: n < 30 es insuficiente; sin efecto real la media es ~0 (Monte Carlo, semilla 42)', () => {
  assert.equal(buildHalves(Array.from({ length: 29 }, () => hm(20, 13, 9, 4))).verdict, 'insuficiente');
  const empty = buildHalves([]);
  assert.equal(empty.verdict, 'insuficiente'); assert.equal(empty.nValid, 0); assert.equal(empty.d.mean, null);
  const r = rng(42), games = [];
  for (let i = 0; i < 100000; i++) {
    const p = 0.45 + 0.3 * r();
    let w = 0, l = 0, f = 0;
    while (w < 13 && l < 13 && !(w === 12 && l === 12)) { r() < p ? w++ : l++; if (w + l === 12) f = w; }
    const s = w - f;
    if (w === 12 && l === 12) { let ow = 0, ol = 0; while (ow < 4 && ol < 4) r() < p ? ow++ : ol++; games.push(hm(24 + ow + ol, 12 + ow, f, s, ow)); }
    else games.push(hm(w + l, w, f, s));
  }
  const h = buildHalves(games);
  assert.ok(Math.abs(h.d.mean) < 0.01, `sesgo ${h.d.mean}`); assert.equal(h.verdict, 'neutral');
});

/* ---------- Sinergia (nicks sintéticos) ---------- */
const player = (id, nickname) => ({ player_id: id, nickname, avatar: 'https://cdn.invalid/av-' + id, faceit_url: 'https://faceit.invalid/p-' + id, game_player_id: 'gp-' + id, skill_level: 6 });
function synergyRaw(lineups, nicks = { 'pid-a': 'Sint_Alfa', 'pid-b': 'Sint_Beta', 'pid-c': '___', 'pid-d': 'Sint_Delta' }) {
  const history = [], matches = [];
  lineups.forEach((ids, i) => {
    const id = 'm' + i;
    history.push({ match_id: id, started_at: 1000 + i, teams: { faction1: { players: [player('pid-me', 'Sint_Yo'), ...ids.map(x => player(x, nicks[x] || x))] }, faction2: { players: [player('pid-e' + i, 'Sint_Rival' + i)] } } });
    matches.push({ 'Match Id': id, Result: String(i % 2), Kills: '20', Deaths: '10', Damage: '1600', Rounds: '20' });
  });
  return { player: { player_id: 'pid-me' }, history, matches };
}
const repeat = (n, ids) => Array.from({ length: n }, () => ids);

test('buildSynergy: umbral de 3, SoloQ disjunto, Jaccard, iniciales y sin identificadores de terceros', () => {
  const S = buildSynergy(synergyRaw([...repeat(10, []), ...repeat(8, ['pid-a', 'pid-b']), ...repeat(2, ['pid-a']), ...repeat(3, ['pid-c']), ...repeat(2, ['pid-d'])]));
  assert.deepEqual(S.mates.map(m => m.nick), ['Sint_Alfa', 'Sint_Beta', '___'], 'pid-d (2 partidas) no es habitual');
  assert.equal(S.soloq.n, 12, 'las 2 partidas con pid-d cuentan como SoloQ'); assert.equal(S.soloq.n + S.withAnyHabitual.n, S.window.matches);
  assert.equal(S.baseline, 'complement', 'SoloQ < 20');
  const [a, b, c] = S.mates;
  near(a.overlap.find(o => o.alias === b.alias).jaccard, 0.8); assert.equal(a.overlap.length, 1);
  assert.equal(a.initials, 'SI'); assert.equal(c.initials, c.alias, 'nick sin letras ni números → alias');
  assert.equal(a.soloWith, 2); assert.equal(c.verdict, 'muestra-insuficiente');
  near(a.kd, 2); near(a.adr, 80);
  const txt = JSON.stringify(S);
  for (const bad of ['pid-', 'avatar', 'faceit_url', 'game_player_id', '.invalid', 'player_id', 'Sint_Rival']) assert.ok(!txt.includes(bad), 'no debe aparecer ' + bad);
  assert.equal(buildSynergy(synergyRaw([...repeat(20, []), ...repeat(5, ['pid-a'])])).baseline, 'soloq');
});
test('buildSynergy: historial vacío no rompe', () => {
  const S = buildSynergy({ player: { player_id: 'pid-me' } });
  assert.equal(S.window.matches, 0); assert.deepEqual(S.mates, []); assert.equal(S.soloq.kd, null); assert.equal(S.stratified.d, null);
});

/* ---------- Mapas ---------- */
const seg = (label, o = {}) => ({ label, mode: '5v5', type: 'Map', stats: { Matches: '20', Wins: '12', Rounds: '400', Kills: '300', Deaths: '200', Headshots: '150', 'Total Damage': '32000',
  'Total 1v1 Count': '8', 'Total 1v1 Wins': '4', 'Total Sniper Kills': '30', 'Total Kills with extended stats': '300', 'Total Rounds with extended stats': '400',
  'K/D Ratio': '30.75', 'Total Headshots %': '999', 'Sniper Kill Rate': '0.1', 'Sniper Kill Rate per Round': '0.075', ...o } });

test('buildMapCards: desde totales, francotirador recalculado y show según n', () => {
  const M = buildMapCards([seg('Mirage'), seg('Overpass', { Matches: '1', Wins: '1' }), { ...seg('Wingman'), mode: '2v2' }]);
  assert.deepEqual(M.cards.map(c => c.map), ['mirage', 'overpass']);
  const [m, o] = M.cards;
  near(m.kd, 1.5); near(m.adr, 80); near(m.hs.p, 0.5);
  near(m.sniperShare.p, 30 / 300); near(m.sniperPerRound.rate, 30 / 400);
  assert.equal(m.wr.show, 'pct'); assert.equal(m.clutch1v1.show, 'count'); assert.equal(m.clutch1v2.show, 'hide');
  assert.equal(o.insufficient, true); assert.equal(o.hs.show, 'count'); assert.deepEqual(o.flags, []);
  assert.deepEqual(buildMapCards(undefined).cards, []);
});

/* ---------- Post-plant ---------- */
const S = 64, PLANT = 1000, BOOM = PLANT + 41 * S;
const samples = (from, id) => new Map(Array.from({ length: 21 }, (_, i) => [from + i * 16, new Set([id])]));
const ct = (left, o = {}) => A.analyzePostPlant({ side: 'CT', me: 'me', plant: { tick: PLANT, site: 'A', by: 't1' }, explodeTick: BOOM, endTick: BOOM, winner: 2, reason: 'bomb_exploded',
  deaths: [], defuses: [{ tick: BOOM - left, id: 'me', kit: false }], alive: { T: 2, CT: 2 }, meAlive: true, defusingSamples: samples(BOOM - left, 'me'), fuseTicks: 41 * S, ...o });

test('post-plant: pérdida por falta de kit (estricta / probable / ninguna)', () => {
  assert.equal(ct(Math.round(10.98 * S)).kitLoss, null, 'con 10.98 s habría terminado sin kit: se interrumpió (caso real)');
  assert.equal(ct(7 * S).kitLoss, 'strict'); assert.equal(ct(7 * S).myKitLoss, true);
  assert.equal(ct(7 * S, { deaths: [{ tick: BOOM - 100, v: 'me', a: 't1', vT: 3, aT: 2, w: 'ak47' }] }).kitLoss, null, 'murió antes de explotar');
  assert.equal(ct(7 * S, { defusingSamples: null }).kitLoss, 'probable');
  assert.equal(ct(7 * S, { defusingSamples: samples(BOOM - 7 * S, 'otro') }).kitLoss, null, 'soltó el defuse');
});
const tRound = (o = {}) => A.analyzePostPlant({ side: 'T', me: 'me', plant: { tick: PLANT, site: 'B', by: 'me' }, explodeTick: BOOM, endTick: BOOM, winner: 2, reason: 'bomb_exploded',
  deaths: [{ tick: BOOM - 4 * S, v: 'me', a: 'c1', vT: 2, aT: 3, w: 'ak47' }], alive: { T: 3, CT: 2 }, meAlive: true, myFireTicks: [BOOM - 5 * S], fuseTicks: 41 * S, ...o });

test('post-plant T: muerte en tiempo muerto, supervivencia censurada y sin plant', () => {
  const r = tRound();
  assert.equal(r.deadTime, true); assert.equal(r.preDefuse, true); assert.equal(r.preDefuseEngaged, true); assert.deepEqual(r.surv, [37, 1]); assert.equal(r.state, 'adv');
  assert.deepEqual(tRound({ deaths: [{ tick: BOOM, v: 'me', a: null, vT: 2, aT: null, w: 'planted_c4' }] }).surv, [41, 0], 'morir por la explosión no es un evento');
  assert.equal(A.analyzePostPlant({ side: 'T', plant: null }), null);
});
test('kmSummary: todo censurado; paridad parser / navegador', () => {
  const k = A.kmSummary([[12, 0], [30, 0]], 41);
  assert.equal(k.events, 0); near(k.rmst, 41); assert.equal(k.s30, 1);
  assert.equal(A.kmSummary([], 41).rmst, null);
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(new URL('../src/core.js', import.meta.url), 'utf8'), ctx);
  const pairs = [[3, 1], [8, 0], [8, 1], [15, 1], [22, 0], [37, 1], [41, 0]];
  const a = A.kmSummary(pairs, 41), b = ctx.kmSurvival(pairs, 41);
  for (const key of ['n', 'events', 'rmst', 's10', 's20', 's30']) near(a[key], b[key], 1e-12);
});
test('mergePostplant: asociativo, muta y devuelve el primer argumento; summarizePostplant', () => {
  const mk = rec => A.addPostplantRound(A.emptyPostplant(), rec);
  const parts = () => [mk(tRound()), mk(ct(7 * S)), mk(tRound({ deaths: [] }))];
  let [a, b, c] = parts();
  const left = A.mergePostplant(A.mergePostplant(a, b), c);
  assert.equal(left, a);
  [a, b, c] = parts();
  assert.deepEqual(A.mergePostplant(a, A.mergePostplant(b, c)), left);
  assert.equal(left.t.plants, 2); assert.equal(left.ct.plants, 1); assert.equal(left.ct.kitLossStrict, 1); assert.equal(left.t.surv.length, 2); assert.equal(left.rounds.length, 3);
  const sum = A.summarizePostplant(left);
  assert.equal(sum.tWin.show, 'count'); assert.equal(sum.surv.n, 2);
});

/* ---------- Validación de esquema ---------- */
test('validate: detecta campos ausentes sin citar valores; script embebido con error de sintaxis', () => {
  const m = { 'Match Id': 'x', Map: 'de_mirage', Result: '1', Kills: '1', Deaths: '1', Assists: '1', ADR: '1', 'Headshots %': '1', 'K/D Ratio': '1', 'Match Finished At': 1, Rounds: '20', 'Final Score': '13', 'Triple Kills': '0', 'Quadro Kills': '0', 'Penta Kills': '0' };
  const raw = { player: { player_id: 'p', nickname: 'Sint', games: { cs2: { faceit_elo: 1, skill_level: 1 } } }, stats: { lifetime: {}, segments: [] }, history: [], matches: [m] };
  assert.deepEqual(validateRaw(raw), []);
  assert.deepEqual(validateRaw({ ...raw, matches: [{ ...m, Kills: 'SecretoSintetico' }] }), ['matches[0].Kills']);
  const demo = { file: 'a.dem', map: 'mirage', rounds: 1, kills: [], deaths: [], roundsDetail: [] };
  assert.deepEqual(validateDemos({ demos: [demo] }), []);
  assert.ok(validateDemos({ demos: [{ ...demo, rounds: NaN }] }).length);
  const pp = A.emptyPostplant(); pp.t.plants = null;
  assert.ok(validateDemos({ demos: [{ ...demo, postplant: pp }] }).includes('demos[0].postplant.t.plants'));
  assert.ok(checkBundle('<script>const a=1;</script>') > 0);
  assert.throws(() => checkBundle('<script>const a=;</script>'), { name: 'SyntaxError' });
});

/* ---------- Humo de la UI nueva: DOM mínimo, mismo scope que en dashboard.html ---------- */
function ui(data) {
  const els = new Map();
  const el = () => ({ innerHTML: '', textContent: '', style: { setProperty() {}, getPropertyValue: () => '' }, classList: { add() {}, remove() {}, toggle() {} }, dataset: {},
    addEventListener() {}, setAttribute() {}, getAttribute: () => null, appendChild() {}, querySelector: () => null, querySelectorAll: () => [] });
  const document = { querySelector: s => { if (!els.has(s)) els.set(s, el()); return els.get(s); }, querySelectorAll: () => [], addEventListener() {}, createElement: el, body: el() };
  const ctx = vm.createContext({ document, console, window: {}, addEventListener() {}, matchMedia: () => ({ matches: true, addEventListener() {} }), requestAnimationFrame() {}, performance: { now: () => 0 } });
  const code = ['core', 'data', 'ui', 'charts', 'demos'].map(n => fs.readFileSync(new URL(`../src/${n}.js`, import.meta.url), 'utf8')).join('\n')
    .replace('/*__DATA__*/null', () => JSON.stringify(data));
  vm.runInContext(code, ctx, { filename: 'bundle-ui.js' });
  return {
    run: c => vm.runInContext(c, ctx),
    html: s => els.get(s)?.innerHTML || '',
    all: () => [...els.values()].map(e => e.innerHTML).join('\n'),
  };
}
const pageData = (insights, o = {}) => ({ nick: 'Sint', elo: 1, level: 1, life: {}, matches: [], maps: MAPS, zones: ZONES, radars: {}, demos: null, insights, ...o });
const renderAll = u => u.run('renderSynergy(); renderHalves(); renderMaps();');
const clean = html => !/\bNaN\b|\bundefined\b|\[object Object\]|>null</.test(html);

test('humo UI: sin datos (sin insights y con insights vacíos) no lanza', () => {
  const none = ui(pageData(undefined));
  renderAll(none);
  assert.ok(none.html('#insSyn').includes('Sin datos') && none.html('#insHalf').includes('Sin datos'));
  const empty = ui(pageData(buildInsights({ player: { player_id: 'pid-me' }, matches: [], history: [], stats: { segments: [] } })));
  renderAll(empty);
  assert.ok(clean(empty.all()));
  for (const list of ['[]', '[{map:"mirage",rounds:0}]', '[{map:"mirage",rounds:0,postplant:' + JSON.stringify(A.emptyPostplant()) + '}]'])
    assert.ok(clean(empty.run(`postplantHtml(${list},"mirage")`)));
});
test('humo UI: nicks maliciosos escapados en sinergia; post-plant y mapas con datos', () => {
  const nicks = { 'pid-a': '<img src=x onerror=alert(1)>', 'pid-b': '"><script>alert(2)</script>', 'pid-c': "a'&b" };
  const raw = synergyRaw([...repeat(22, []), ...repeat(12, ['pid-a', 'pid-b']), ...repeat(4, ['pid-c'])], nicks);
  raw.stats = { segments: [seg('Mirage'), seg('Inferno', { Wins: '2' })] };
  const u = ui(pageData(buildInsights(raw), { matches: [{ map: 'mirage', win: 1, k: 1, d: 1, kd: 1, adr: 80, t: 1, score: '13 / 1' }] }));
  renderAll(u);
  const syn = u.html('#insSyn');
  assert.ok(syn.includes('&lt;img') && syn.includes('&lt;script&gt;') && syn.includes('a&#39;&amp;b'));
  assert.ok(!/<img|<script|onerror=alert\(1\)>/.test(syn));
  assert.ok(u.html('#maps').includes('Lifetime 5v5'));
  assert.ok(clean(u.all()));
  const pp = A.emptyPostplant();
  for (const r of [tRound(), tRound({ deaths: [] }), ct(7 * S), ct(7 * S, { defusingSamples: null })]) A.addPostplantRound(pp, r);
  const out = u.run(`postplantHtml(${JSON.stringify([{ map: 'mirage', rounds: 4, postplant: pp }])},"mirage")`);
  assert.ok(out.includes('Retake') && clean(out));
  assert.ok(out.includes('<b>2</b> plants</span>') && out.includes('<b>2</b> plants rivales') && !out.includes('Sin plants'), 'la tarjeta suma el campo postplant de cada demo');
});

const hasRaw = fs.existsSync('data/raw.json');
test('humo UI e identidad con datos reales (sin volcar contenido)', { skip: !hasRaw }, () => {
  const raw = JSON.parse(fs.readFileSync('data/raw.json', 'utf8'));
  const insights = buildInsights(raw), txt = JSON.stringify(insights);
  const others = (raw.history || []).flatMap(h => Object.values(h.teams || {}).flatMap(t => t.players || [])).filter(p => p.player_id !== raw.player.player_id);
  const forbidden = new Set(others.flatMap(p => [p.player_id, p.avatar, p.faceit_url, p.game_player_id]).filter(v => typeof v === 'string' && v.length > 8));
  assert.ok(![...forbidden].some(v => txt.includes(v)), 'insights contiene identificadores o avatares de terceros');
  assert.ok(!/player_id|avatar|faceit_url|game_player_id|7656119\d{10}/.test(txt), 'insights contiene claves de identidad');
  const matches = raw.matches.map(x => ({ map: String(x.Map).replace('de_', ''), win: +x.Result, k: +x.Kills, d: +x.Deaths, kd: +x['K/D Ratio'], adr: +x.ADR, t: x['Match Finished At'], score: '' }));
  const demos = fs.existsSync('data/demos-parsed.json') ? JSON.parse(fs.readFileSync('data/demos-parsed.json', 'utf8')).demos : [];
  let ok = true;
  try {
    const u = ui(pageData(insights, { matches }));
    renderAll(u);
    ok = clean(u.all()) && clean(u.run(`postplantHtml(${JSON.stringify(demos)},"todos")`));
  } catch (e) { assert.fail('la UI lanza con datos reales: ' + e.name); }
  assert.ok(ok, 'la UI con datos reales muestra NaN, undefined o null');
});
