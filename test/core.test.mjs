// Tests con el runner nativo de Node:  npm test   (node --test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { MAPS, toRadar } from '../maps.mjs';
import { ZONES, zoneOf } from '../zones.mjs';
import * as A from '../lib/analysis.mjs';
import * as C from '../lib/crypto.mjs';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} no está a ${eps} de ${b}`);

/* ---------- 1. Coordenadas del juego → radar 0..1024 ---------- */
test('toRadar: esquinas y centro del radar', () => {
  for (const m of ['inferno', 'mirage', 'dust2', 'ancient', 'anubis', 'nuke']) {
    const c = MAPS[m];
    assert.deepEqual(toRadar(m, c.x, c.y), [0, 0], m + ' esquina superior izquierda');
    assert.deepEqual(toRadar(m, c.x + 1024 * c.s, c.y - 1024 * c.s), [1024, 1024], m + ' esquina inferior derecha');
    assert.deepEqual(toRadar('de_' + m, c.x + 512 * c.s, c.y - 512 * c.s), [512, 512], m + ' centro (acepta prefijo de_)');
  }
});
test('toRadar: el eje Y se invierte y los datos ausentes dan [null, null]', () => {
  const c = MAPS.inferno;
  assert.ok(toRadar('inferno', c.x, c.y - 100 * c.s)[1] === 100, 'más al sur del mundo = más abajo en el radar');
  assert.deepEqual(toRadar('mapa_inexistente', 0, 0), [null, null]);
  assert.deepEqual(toRadar('inferno', null, 5), [null, null]);
  assert.deepEqual(toRadar('inferno', undefined, undefined), [null, null]);
});
test('zonas: cada mapa tiene polígonos válidos dentro del radar y zoneOf los resuelve', () => {
  for (const [m, zs] of Object.entries(ZONES)) for (const z of zs) for (const p of z.polys) {
    assert.ok(p.length >= 3, `${m}/${z.id} necesita >= 3 vértices`);
    for (const [x, y] of p) assert.ok(x >= 0 && x <= 1024 && y >= 0 && y <= 1024, `${m}/${z.id} fuera del radar`);
  }
  assert.equal(zoneOf('inferno', 1, 1), 'other');
  const z = ZONES.inferno[0], [x0, y0] = z.polys[0][0];
  assert.equal(zoneOf('inferno', x0 + 5, y0 + 5), z.id);
});

/* ---------- 2. KAST%, trades (4 s), daño y aperturas ---------- */
const T = 64, d = (tick, v, a, vT, aT, extra = {}) => ({ tick, v, a, s: null, vT, aT, hs: false, w: 'ak47', ...extra });
const roster = [{ id: 'A1', team: 2 }, { id: 'A2', team: 2 }, { id: 'B1', team: 3 }, { id: 'B2', team: 3 }];

test('ventana de trade: <= 4 s cuenta, > 4 s no', () => {
  assert.equal(A.TRADE_TICKS, 4 * T);
  const kill = d(1000, 'A1', 'B1', 2, 3);
  const ok = d(1000 + 4 * T, 'B1', 'A2', 3, 2), late = d(1000 + 4 * T + 1, 'B1', 'A2', 3, 2);
  assert.equal(A.isTraded(kill, [kill, ok]), true, 'justo 4 s = trade');
  assert.equal(A.isTraded(kill, [kill, late]), false, '4 s + 1 tick = sin trade');
  assert.equal(A.isTraded(kill, [kill, d(1100, 'B2', 'A2', 3, 2)]), false, 'matar a OTRO rival no es trade');
  assert.equal(A.isTraded(d(1000, 'A1', 'A2', 2, 2), []), false, 'fuego amigo no se vengará');
});
test('KAST: kill, asistencia, supervivencia o trade; sin ninguno = ronda sin KAST', () => {
  const deaths = [
    d(1000, 'A1', 'B1', 2, 3),                                   // A1 muere (B1 le mata)
    d(1100, 'B1', 'A2', 3, 2, { s: 'A1' }),                      // A2 vengó a A1 en <1 s → A1 tradeado; A1 "asiste"? no: s es asistente del kill de A2 sobre B1
    d(2000, 'B2', 'A2', 3, 2),                                   // A2 mata a B2
  ];
  const r = A.analyzeRound({ deaths, roster, live: 0 });
  assert.equal(r.get('A1').traded, true);
  assert.equal(r.get('A1').kast, true, 'tradeado cuenta para KAST');
  assert.equal(r.get('A1').a, 1, 'asistencia contada');
  assert.equal(r.get('A2').k, 2); assert.equal(r.get('A2').survived, true);
  // jugador que muere sin kill/asistencia/trade
  const lone = A.analyzeRound({ deaths: [d(1000, 'A1', 'B1', 2, 3)], roster, live: 0 });
  assert.equal(lone.get('A1').kast, false, 'muere solo = sin KAST');
  assert.equal(lone.get('B1').kast, true, 'B1 tiene kill');
  assert.equal(lone.get('A2').kast, true, 'sobrevive');
});
test('analyzeRound: entry (FK/FD), tradeKills, fuego amigo y tope de ADR por víctima', () => {
  const deaths = [d(500, 'A1', 'B1', 2, 3), d(600, 'B1', 'A2', 3, 2), d(700, 'A1', 'A2', 2, 2)];
  const hurts = [{ a: 'A1', v: 'B2', aT: 2, vT: 3, dmg: 70 }, { a: 'A1', v: 'B2', aT: 2, vT: 3, dmg: 70 }, { a: 'A1', v: 'A2', aT: 2, vT: 2, dmg: 50 }];
  const r = A.analyzeRound({ deaths, hurts, roster, live: 0 });
  assert.equal(r.get('A1').fd, 1, 'A1 muere primero (d = víctima, atacante)'); assert.equal(r.get('B1').fk, 1, 'el primer kill es de B1');
  assert.equal(r.get('A2').tradeKills, 1, 'A2 hizo trade a A1 (B1 mató a A1 hace < 4 s)');
  assert.equal(r.get('A1').k, 0, 'matar a un compañero no suma kills');
  assert.equal(r.get('A1').dmg, 100, '70+70 sobre la misma víctima se limita a 100 y el fuego amigo no cuenta');
});
test('agregados: KAST, supervivencia y entry ponderados por rondas', () => {
  const t = A.emptyTotals();
  A.addRound(t, { k: 2, d: 0, a: 0, hs: 1, dmg: 150, kast: true, fk: 1, fd: 0, traded: false, survived: true });
  A.addRound(t, { k: 0, d: 1, a: 0, hs: 0, dmg: 40, kast: false, fk: 0, fd: 1, traded: false, survived: false });
  const m = A.aggregate(t);
  near(m.kast, .5); near(m.surv, .5); near(m.entry, .5); near(m.adr, 95); near(m.hs, .5); near(m.kd, 2);
});

/* ---------- 3. Economía, distancias, errores y Wilson ---------- */
test('economía y distancias', () => {
  assert.equal(A.classifyBuy(1, 800), 'pistol'); assert.equal(A.classifyBuy(13, 4500), 'pistol');
  assert.equal(A.classifyBuy(5, 1200), 'eco'); assert.equal(A.classifyBuy(5, 2500), 'force'); assert.equal(A.classifyBuy(5, 4200), 'full');
  assert.equal(A.coordinationFlag(2000, [500, 600, 900, 3500]), 'force-solo');
  assert.equal(A.coordinationFlag(500, [4000, 4000, 3900, 800]), 'eco-solo');
  assert.equal(A.coordinationFlag(4000, [4000, 4000, 4000, 4000]), null);
  assert.equal(A.distBucket(11.9), 'short'); assert.equal(A.distBucket(12), 'mid'); assert.equal(A.distBucket(25), 'mid'); assert.equal(A.distBucket(25.1), 'long');
  near(A.unitsToMeters(A.dist3d({ x: 0, y: 0, z: 0 }, { x: 300, y: 400, z: 0 })), 500 * 0.01905);
  assert.equal(A.normWeapon('AK-47'), 'ak47'); assert.equal(A.normWeapon('M4A1-S'), 'm4a1_silencer'); assert.equal(A.normWeapon('weapon_awp'), 'awp'); assert.equal(A.normWeapon('Desert Eagle'), 'deagle');
});
test('Wilson: valor de referencia, muestras pequeñas y monotonía', () => {
  near(A.wilsonLower(50, 100, 1.96), 0.4038, 0.001);
  assert.equal(A.wilsonLower(0, 0), 0);
  assert.ok(A.wilsonLower(6, 10) < A.wilsonLower(60, 100), 'mismo 60% con menos partidas = límite inferior más bajo');
  assert.ok(A.wilsonLower(9, 10) > A.wilsonLower(6, 10));
});

/* ---------- 4. Código del navegador (src/*.js) en un contexto aislado ---------- */
const ctx = vm.createContext({ Math, console });
for (const f of ['core', 'simulator']) vm.runInContext(fs.readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), ctx, { filename: f + '.js' });
const ev = code => vm.runInContext(code, ctx);

test('Monte Carlo: determinista, ordenado y coherente con la teoría', () => {
  assert.equal(ev('mcRuns(0.5, 10, 7)'), null, 'WR <= 50% no converge');
  const a = ev('mcRuns(0.6, 10, 7)'), b = ev('mcRuns(0.6, 10, 7)');
  assert.deepEqual(a, b, 'misma semilla = mismo resultado');
  assert.ok(a.p10 <= a.med && a.med <= a.p90);
  const det = 10 / (2 * 0.6 - 1);                       // 50 partidas esperadas
  assert.ok(Math.abs(a.med - det) < 12, `mediana ${a.med} cerca de ${det}`);
  assert.ok(ev('mcRuns(0.7, 10, 7)').med < a.med, 'más WR = menos partidas');
});
test('niveles FACEIT y referencias por nivel', () => {
  assert.equal(ev('levelOf(1530)'), 7); assert.equal(ev('levelOf(1531)'), 8); assert.equal(ev('levelOf(1751)'), 9); assert.equal(ev('levelOf(2001)'), 10);
  const lo = ev('benchAt(1700)'), hi = ev('benchAt(2100)');
  assert.ok(hi.kd > lo.kd && hi.adr > lo.adr, 'las referencias suben con el nivel');
});
test('calibración con el lobby: pocas demos pesan poco', () => {
  const lb = { demos: 1, others: { kd: 1.3, adr: 100, hs: 50, entry: 60, surv: 40 } };
  const none = ev('calibratedBench(1556, 2001, null)'); assert.equal(none.w, 0);
  const r = ev(`calibratedBench(1556, 2001, ${JSON.stringify(lb)})`), base = ev('benchAt(2001)');
  near(r.w, 0.1);
  assert.ok(Math.abs(r.bench.kd - base.kd) < Math.abs(1.3 / ev('benchAt(1556)').kd - 1) * base.kd * 0.11, 'con 1 demo el cambio es ~10% de la desviación');
  const full = ev(`calibratedBench(1556, 2001, ${JSON.stringify({ ...lb, demos: 10 })})`);
  near(full.bench.kd, base.kd * 1.3 / ev('benchAt(1556)').kd, 1e-9);
});
test('Wilson del navegador coincide con el del parser', () => {
  for (const [w, n] of [[3, 10], [26, 40], [0, 5], [5, 5]]) near(ev(`wilsonLower(${w}, ${n})`), A.wilsonLower(w, n), 1e-12);
});

/* ---------- 5. Cifrado AES-256-GCM compatible con WebCrypto (lo que usa el navegador) ---------- */
test('cifrado: ida y vuelta en Node, descifrado con WebCrypto y contraseña incorrecta', async () => {
  const plain = Buffer.from('<html>dashboard 🎯 ' + 'x'.repeat(5000) + '</html>');
  const enc = C.encrypt(plain, 'una-contraseña-larga');
  assert.deepEqual(C.decrypt(enc, 'una-contraseña-larga'), plain);
  assert.throws(() => C.decrypt(enc, 'incorrecta'), 'contraseña incorrecta debe fallar la autenticación GCM');
  // Mismo procedimiento que el script de la página
  const s = webcrypto.subtle, base = await s.importKey('raw', new TextEncoder().encode('una-contraseña-larga'), 'PBKDF2', false, ['deriveKey']);
  const key = await s.deriveKey({ name: 'PBKDF2', salt: C.SALT, iterations: C.ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const out = Buffer.from(await s.decrypt({ name: 'AES-GCM', iv: enc.iv }, key, enc.ct));
  assert.deepEqual(out, plain, 'el navegador puede descifrar lo que cifra Node');
  const other = C.encrypt(plain, 'una-contraseña-larga');
  assert.notDeepEqual(other.iv, enc.iv, 'IV aleatorio en cada cifrado');
});

/* ---------- 6. Datos publicados: anonimato y coordenadas ---------- */
test('data/demos-parsed.json: coordenadas dentro del radar y sin steamids de terceros', { skip: !fs.existsSync('data/demos-parsed.json') }, () => {
  const J = JSON.parse(fs.readFileSync('data/demos-parsed.json', 'utf8'));
  for (const demo of J.demos)
    for (const k of [...demo.kills, ...demo.deaths]) if (k.x != null) assert.ok(k.x >= -50 && k.x <= 1074 && k.y >= -50 && k.y <= 1074, 'coordenada fuera del radar');
  assert.ok(!JSON.stringify(J).match(/7656119\d{10}/g)?.some(id => id !== J.steamid), 'no debe haber steamids de terceros');
});

/* ---------- 7. Coach In-Game: GSI, economía y servidor local ---------- */
import { Gsi, normalize, STALE_MS } from '../lib/gsi.mjs';
for (const f of ['ingame']) vm.runInContext(fs.readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), ctx, { filename: f + '.js' });

const gsiPayload = (o = {}) => ({ provider: { steamid: '1' }, map: { name: 'de_inferno', phase: 'live', round: 12, team_ct: { score: 6, consecutive_round_losses: 2 }, team_t: { score: 7, consecutive_round_losses: 0 } },
  round: { phase: 'freezetime' }, player: { steamid: '1', name: 'x', team: 'T', state: { money: 3000 }, match_stats: { kills: 5, deaths: 2, assists: 1 }, weapons: { weapon_0: { name: 'weapon_glock', type: 'Pistol', state: 'active' } } }, ...o });

test('GSI: normaliza mapa, ronda (cuenta rondas jugadas + 1), dinero y racha de derrotas', () => {
  const v = normalize(gsiPayload());
  assert.equal(v.map, 'inferno'); assert.equal(v.roundNo, 13); assert.equal(v.losses.ct, 2); assert.equal(v.me.money, 3000); assert.equal(v.me.side, 'T'); assert.equal(v.me.weapons[0].name, 'glock');
  assert.equal(normalize(gsiPayload({ player: { steamid: '2', name: 'otro', team: 'CT' } })).me, null, 'si player != provider (espectador) no se muestra como "yo"');
});
test('GSI: activa solo en warmup/live con pulso reciente; se apaga a los 10 s o en el menú', () => {
  const g = new Gsi(); assert.equal(g.snapshot().active, false);
  g.ingest(gsiPayload()); assert.equal(g.snapshot().active, true);
  g.last -= STALE_MS + 1; assert.equal(g.snapshot().active, false, 'sin pulso en 10 s');
  g.ingest(gsiPayload({ map: { name: 'de_inferno', phase: 'gameover' } })); assert.equal(g.snapshot().active, false);
  g.ingest({ provider: { steamid: '1' } }); assert.equal(g.snapshot().active, false, 'menú principal: sin mapa');
  g.ingest(gsiPayload({ map: { ...gsiPayload().map, phase: 'warmup' } })); assert.equal(g.snapshot().active, true);
});
test('GSI: la bomba arranca el contador de 40 s al plantar y se reinicia al acabar la ronda', async () => {
  const g = new Gsi(); g.ingest(gsiPayload({ round: { phase: 'live', bomb: 'planted' } }));
  await new Promise(r => setTimeout(r, 120)); const e = g.snapshot().state.bombElapsed; assert.ok(e > 0.05 && e < 1, 'transcurrido ' + e);
  g.ingest(gsiPayload({ round: { phase: 'over', bomb: 'exploded' } })); assert.equal(g.snapshot().state.bombElapsed, null); assert.equal(g.bombSince, 0);
  const w = new Gsi(); w.ingest(gsiPayload({ round: { phase: 'live', bomb: 'planted' }, phase_countdowns: { phase: 'bomb', phase_ends_in: '31.0' } }));
  assert.ok(Math.abs(w.snapshot().state.bombElapsed - 9) < 0.5, 'respeta phase_ends_in del juego');
});
test('GSI: Wingman se identifica por map.mode y el simulador arranca en la ronda 9', async () => {
  const g = new Gsi(); g.simulate('wingman'); await new Promise(r => setTimeout(r, 2700)); g.stopSim();
  const v = g.snapshot().state; assert.equal(v.mode, 'scrimcomp2v2'); assert.equal(v.roundNo, 9);
});
test('GSI: el simulador genera freezetime → live → bomba y para al detenerlo', async () => {
  const g = new Gsi(), seen = []; g.on('state', s => seen.push(s.state && s.state.round.phase));
  g.simulate('force'); await new Promise(r => setTimeout(r, 150)); g.stopSim();
  assert.ok(seen.includes('freezetime')); assert.equal(g.snapshot().active, true); assert.equal(g.snapshot().sim, true);
});
test('economía Wingman: 2000 + 300 por rayita (2 rayitas = 2600)', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 8].map(n => ev(`lossBonus(${n}, 'scrimcomp2v2')`)), [2000, 2300, 2600, 2900, 3200, 3200]);
  assert.equal(ev("lossBonus(3, 'competitive')"), 2400, 'competitivo no cambia');
});
test('economía: bonus por racha de derrotas y estado recomendado', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(n => ev(`lossBonus(${n})`)), [1400, 1400, 1900, 2400, 2900, 3400, 3400]);
  assert.equal(ev("econState(800, 1, 'T')"), 'pistol'); assert.equal(ev("econState(800, 13, 'CT')"), 'pistol');
  assert.equal(ev("econState(1200, 5, 'T')"), 'eco'); assert.equal(ev("econState(2650, 5, 'CT')"), 'force');
  assert.equal(ev("econState(800, 9, 'T', 'scrimcomp2v2')"), 'pistol', 'Wingman: pistolas en la ronda 9'); assert.equal(ev("econState(800, 9, 'T', 'competitive')"), 'eco', 'competitivo: la ronda 9 no es de pistolas'); assert.equal(ev("econState(800, 13, 'T', 'scrimcomp2v2')"), 'eco');
  assert.equal(ev("econState(4100, 5, 'T')"), 'full'); assert.equal(ev("econState(4100, 5, 'CT')"), 'force', 'CT necesita más para full (kit)');
});
test('compra: respeta el presupuesto y elige la arma con mejor rendimiento real tuyo', () => {
  const kills = n => Array.from({ length: n }, () => ({ weapon: 'deagle', hs: true, side: 'CT' })), deaths = (w, n) => Array.from({ length: n }, () => ({ myWeapon: w, side: 'CT' }));
  const demos = [{ kills: [...kills(12), ...Array.from({ length: 8 }, () => ({ weapon: 'mp9', hs: false, side: 'CT' }))], deaths: [...deaths('deagle', 3), ...deaths('mp9', 10)] }];
  ctx.__demos = demos;
  const p = ev("planBuy({money:2650, side:'CT', roundNo:5, weapons:[], demos:__demos})");
  assert.equal(p.state, 'force'); assert.equal(p.items[0].name, 'Desert Eagle', 'Deagle con mejor K/D y HS% que el SMG');
  assert.ok(p.items.some(i => /Chaleco/.test(i.name))); assert.ok(p.left >= 0 && p.items.reduce((s, i) => s + i.cost, 0) + p.left === 2650, 'el gasto cuadra con el dinero');
  const full = ev("planBuy({money:5200, side:'T', roundNo:5, weapons:[], demos:[]})"); assert.equal(full.items[0].name, 'AK-47'); assert.ok(full.left >= 0);
  const eco = ev("planBuy({money:900, side:'T', roundNo:5, weapons:[], demos:[]})"); assert.equal(eco.state, 'eco');
  const owned = ev("planBuy({money:3000, side:'T', roundNo:5, weapons:[{name:'ak47'}], demos:[]})"); assert.ok(!owned.items.some(i => /AK|Galil|Deagle/.test(i.name)), 'si ya llevas rifle no compra otra arma principal');
});
test('servidor local: /api/gsi exige token, el SSE emite el estado y el simulador rechaza otros orígenes', async () => {
  const { server, gsi } = await import('../serve.mjs');
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const port = server.address().port, base = 'http://127.0.0.1:' + port;
  const tok = (fs.existsSync('.env') ? (fs.readFileSync('.env', 'utf8').match(/^GSI_TOKEN=(.+)$/m) || [])[1] : '') || '';
  try {
    if (tok) assert.equal((await fetch(base + '/api/gsi', { method: 'POST', body: JSON.stringify(gsiPayload({ auth: { token: 'mal' } })) })).status, 403);
    assert.equal((await fetch(base + '/api/gsi', { method: 'POST', body: JSON.stringify(gsiPayload({ auth: { token: tok } })) })).status, 200);
    const st = await (await fetch(base + '/api/gsi/state')).json(); assert.equal(st.active, true); assert.equal(st.state.map, 'inferno');
    const res = await fetch(base + '/api/gsi-stream'), rd = res.body.getReader(), chunk = new TextDecoder().decode((await rd.read()).value);
    assert.match(chunk, /^data: .*"active":true/); await rd.cancel();
    assert.equal((await fetch(base + '/api/gsi/simulate', { method: 'POST', body: '{}', headers: { Origin: 'https://evil.example', 'X-Demo-Manager': '1' } })).status, 403);
    assert.equal((await fetch(base + '/api/gsi/simulate', { method: 'POST', body: '{}' })).status, 403, 'sin cabecera propia (CSRF)');
    const code = await new Promise(r => http.get({ host: '127.0.0.1', port, path: '/', headers: { Host: 'evil.example' } }, x => { x.resume(); r(x.statusCode); }));
    assert.equal(code, 403, 'Host ajeno (DNS rebinding)');
    for (const ruta of ['/.env', '/.ENV', '/.Env', '/.env::$DATA', '/data/raw.json', '/.git/config']) assert.equal((await fetch(base + ruta)).status, 404, ruta);
    assert.equal((await fetch(base + '/')).status, fs.existsSync('dashboard.html') ? 200 : 404);
  } finally { gsi.stopSim(); server.closeAllConnections?.(); server.close(); }
});

test('compra: respeta el máximo de 4 granadas (cuenta la de la ronda anterior) y los topes por tipo', () => {
  const G = (name, reserve = 0) => ({ name, type: 'Grenade', reserve });
  const run = a => { ctx.__a = { money: 9000, side: 'T', roundNo: 5, demos: [], armor: 100, helmet: true, ...a }; return ev('planBuy(__a)'); };
  const grenades = p => p.items.filter(i => /Flash|Humo|HE|Molotov|Incend/.test(i.name));
  const none = run({ weapons: [] });
  assert.ok(grenades(none).length <= 4, 'nunca más de 4 en total'); assert.equal(grenades(none).filter(i => i.name === 'Flash').length, 2, 'flash hasta 2');
  const three = run({ weapons: [{ name: 'ak47', type: 'Rifle' }, G('flashbang', 1), G('smokegrenade')] });   // 3 utilidades ya: solo cabe 1 más
  assert.equal(grenades(three).length, 1, 'con 3 encima solo puedes comprar 1'); assert.equal(three.carried.utilHave, 3); assert.equal(three.carried.slots, 1);
  assert.ok(!grenades(three).some(i => i.name === 'Humo'), 'ya tienes humo: tope 1');
  const four = run({ weapons: [{ name: 'ak47', type: 'Rifle' }, G('flashbang', 1), G('smokegrenade'), G('hegrenade')] });
  assert.equal(grenades(four).length, 0, 'con 4 encima no se recomienda ninguna'); assert.match(four.notes.join(' '), /4\/4/);
  const dup = run({ weapons: [{ name: 'ak47', type: 'Rifle' }, G('flashbang', 1)] });
  assert.equal(grenades(dup).filter(i => i.name === 'Flash').length, 0, 'ya llevas 2 flashes: no más');
  assert.ok(grenades(dup).length <= 2, 'quedan 2 huecos como mucho');
  const poor = run({ money: 250, weapons: [{ name: 'ak47', type: 'Rifle' }], armor: 100, helmet: true });
  assert.ok(poor.items.reduce((s, i) => s + i.cost, 0) <= 250 && poor.left >= 0, 'sin dinero no recomienda lo que no puedes pagar');
});
