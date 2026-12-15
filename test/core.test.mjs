// Tests con el runner nativo de Node:  npm test   (node --test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
test('data/demos-parsed.json: sin nombres de terceros y con coordenadas dentro del radar', { skip: !fs.existsSync('data/demos-parsed.json') }, () => {
  const J = JSON.parse(fs.readFileSync('data/demos-parsed.json', 'utf8'));
  for (const demo of J.demos) {
    for (const h of demo.highlights) for (const p of h.replay?.players || [])
      assert.ok(p.me || /^(Teammate|Enemy) \d+$/.test(p.name), `nombre no anonimizado: ${p.name}`);
    for (const pl of demo.lobbyBenchmarks?.players || []) assert.match(pl.alias, /^(Teammate|Enemy) \d+$/);
    for (const k of [...demo.kills, ...demo.deaths]) if (k.x != null) assert.ok(k.x >= -50 && k.x <= 1074 && k.y >= -50 && k.y <= 1074, 'coordenada fuera del radar');
  }
  assert.ok(!JSON.stringify(J).match(/7656119\d{10}/g)?.some(id => id !== J.steamid), 'no debe haber steamids de terceros');
});
