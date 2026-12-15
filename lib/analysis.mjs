// Funciones PURAS de análisis (sin I/O): usadas por parse-demos.mjs y cubiertas por test/core.test.mjs.
// Un "death" normalizado es: { tick, v, a, s, vT, aT, hs, w }  (víctima, atacante, asistente, equipos 2/3, headshot, arma).
export const TICKRATE = 64;
export const TRADE_SECONDS = 4;                       // trade = vengar una baja en <= 4 s
export const TRADE_TICKS = TRADE_SECONDS * TICKRATE;
export const UNIT_M = 0.01905;                        // 1 unidad de Source = 0.01905 m (coincide con el campo `distance` de la demo)
export const OVERPEEK_TICKS = 3.5 * TICKRATE;         // baja y muerte en <= 3.5 s
export const OVERPEEK_RADIUS = 650;                   // unidades: sin compañero en este radio no hay trade posible
export const UNUSED_UTIL_AFTER = 25;                  // s de ronda a partir de los cuales morir con humo/flash sin usar es un error
export const NOFIRE_WINDOW = 2 * TICKRATE;            // sin weapon_fire en los 2 s previos a morir
// Umbrales de equipamiento medio del equipo al acabar el tiempo de compra (valor de equipo en $)
export const EQUIP = { eco: 1500, full: 3400 };

export const dist3d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
export const unitsToMeters = u => u * UNIT_M;
/** Corto (<12 m), Medio (12–25 m), Largo (>25 m) */
export const distBucket = m => (m < 12 ? 'short' : m <= 25 ? 'mid' : 'long');

/** Límite inferior del intervalo de confianza de Wilson para una proporción (z = 1.28 ≈ 80% unilateral 90%). */
export function wilsonLower(wins, n, z = 1.28) {
  if (!n) return 0;
  const p = wins / n, z2 = z * z;
  return (p + z2 / (2 * n) - z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / (1 + z2 / n);
}

/** Normaliza nombres de arma ("AK-47", "weapon_ak47", "M4A1-S"…) al id interno ("ak47", "m4a1_silencer"…). */
const WEAPON_ALIAS = { ak47: 'ak47', m4a1s: 'm4a1_silencer', m4a1silencer: 'm4a1_silencer', m4a4: 'm4a1', m4a1: 'm4a1', awp: 'awp', deserteagle: 'deagle', deagle: 'deagle',
  usps: 'usp_silencer', uspsilencer: 'usp_silencer', glock18: 'glock', glock: 'glock', famas: 'famas', galilar: 'galilar', galil: 'galilar', ssg08: 'ssg08', aug: 'aug', sg553: 'sg556', sg556: 'sg556',
  mp9: 'mp9', mac10: 'mac10', p250: 'p250', fiveseven: 'fiveseven', tec9: 'tec9', mp7: 'mp7', mp5sd: 'mp5sd', p90: 'p90', ump45: 'ump45', nova: 'nova', xm1014: 'xm1014', cz75auto: 'cz75a', cz75a: 'cz75a', r8revolver: 'revolver' };
export function normWeapon(name) {
  const k = String(name || '').toLowerCase().replace(/^weapon_/, '').replace(/[^a-z0-9]/g, '');
  return WEAPON_ALIAS[k] || (k.length ? k : 'other');
}
export const isGrenadeOrKnife = w => /grenade|flashbang|molotov|incgrenade|decoy|inferno|knife|bayonet|c4|taser/i.test(String(w || ''));

/** ¿La muerte `d` tuvo trade? Un compañero de la víctima mata a su asesino en <= 4 s. */
export function isTraded(d, deaths, windowTicks = TRADE_TICKS) {
  if (!d || d.aT === d.vT) return false;                      // fuego amigo / mundo: no cuenta
  return deaths.some(e => e.tick > d.tick && e.tick - d.tick <= windowTicks && e.v === d.a && e.aT === d.vT);
}

/**
 * Estadísticas de UNA ronda para todos los jugadores del roster.
 * deaths: muertes normalizadas ordenadas por tick (solo desde el fin del tiempo de compra); hurts: [{a,v,aT,vT,dmg}]; roster: [{id, team}]
 * Devuelve Map id → { k, d, a, hs, dmg, died, deathTick, traded, tradeKills, fk, fd, kast, survived, mateDeathsAlive }
 */
export function analyzeRound({ deaths, hurts = [], roster, live = 0 }) {
  const out = new Map();
  for (const p of roster) out.set(p.id, { id: p.id, team: p.team, k: 0, d: 0, a: 0, hs: 0, dmg: 0, died: false, deathTick: null, deathT: null, traded: false, tradeKills: 0, fk: 0, fd: 0, mateDeathsAlive: 0 });
  const first = deaths[0];
  if (first && first.aT !== first.vT) { const k = out.get(first.a), v = out.get(first.v); if (k) k.fk = 1; if (v) v.fd = 1; }
  for (const e of deaths) {
    const v = out.get(e.v), a = out.get(e.a), enemy = e.aT !== e.vT;
    if (v && !v.died) { v.died = true; v.d = 1; v.deathTick = e.tick; v.deathT = (e.tick - live) / TICKRATE; v.traded = isTraded(e, deaths); }
    if (a && enemy && e.a !== e.v) {
      a.k++; if (e.hs) a.hs++;
      if (deaths.some(d => d.tick < e.tick && e.tick - d.tick <= TRADE_TICKS && d.a === e.v && d.vT === a.team && d.v !== e.a)) a.tradeKills++;
    }
    const s = out.get(e.s); if (s && enemy && e.s !== e.a) s.a++;
  }
  // Daño (ADR): solo a rivales y con tope de 100 por víctima y ronda (el evento puede traer daño por encima de la vida restante)
  const dealt = new Map();
  for (const h of hurts) {
    const a = out.get(h.a); if (!a || h.aT === h.vT) continue;
    const key = h.a + '>' + h.v, prev = dealt.get(key) || 0, add = Math.max(0, Math.min(h.dmg, 100 - prev));
    dealt.set(key, prev + add); a.dmg += add;
  }
  for (const p of out.values()) {
    p.survived = !p.died;
    p.kast = p.k > 0 || p.a > 0 || p.survived || p.traded;
    p.mateDeathsAlive = deaths.filter(e => e.vT === p.team && e.v !== p.id && (p.deathTick == null || e.tick < p.deathTick)).length;
  }
  return out;
}

/** Clasifica una ronda: pistol (rondas 1 y 13 de MR12), eco, force o full buy según el equipamiento medio del equipo. */
export function classifyBuy(roundNo, teamEquipAvg) {
  if (roundNo === 1 || roundNo === 13) return 'pistol';
  return teamEquipAvg < EQUIP.eco ? 'eco' : teamEquipAvg < EQUIP.full ? 'force' : 'full';
}

/** Compra descoordinada: yo gasto (>= $1500) con >= 3 compañeros en eco (< $1000), o hago eco con >= 3 compañeros en full buy. */
export function coordinationFlag(myEquip, mateEquips) {
  if (mateEquips.filter(v => v < 1000).length >= 3 && myEquip >= 1500) return 'force-solo';
  if (mateEquips.filter(v => v >= EQUIP.full).length >= 3 && myEquip < 1000) return 'eco-solo';
  return null;
}

/** Suma estadísticas de rondas (salida de analyzeRound) para un jugador → métricas agregadas. */
export function aggregate(totals) {
  const t = totals, r = t.rounds || 0, att = t.fk + t.fd;
  return {
    rounds: r, kd: t.d ? t.k / t.d : t.k, adr: r ? t.dmg / r : 0, hs: t.k ? t.hs / t.k : 0, kast: r ? t.kastR / r : 0,
    entry: att ? t.fk / att : null, trade: t.d ? t.tradedD / t.d : null, surv: r ? t.surv / r : 0,
  };
}
export const emptyTotals = () => ({ rounds: 0, k: 0, d: 0, a: 0, hs: 0, dmg: 0, kastR: 0, fk: 0, fd: 0, tradedD: 0, surv: 0 });
export function addRound(totals, p) {
  totals.rounds++; totals.k += p.k; totals.d += p.d; totals.a += p.a; totals.hs += p.hs; totals.dmg += p.dmg;
  totals.kastR += p.kast ? 1 : 0; totals.fk += p.fk; totals.fd += p.fd; totals.tradedD += p.traded ? 1 : 0; totals.surv += p.survived ? 1 : 0;
  return totals;
}
export function mergeTotals(a, b) { for (const k of Object.keys(a)) a[k] += b[k] || 0; return a; }
