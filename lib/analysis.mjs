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

// ---------- Proporciones e intervalos (IC bilateral al 95% salvo que se pida otro z) ----------
/** Intervalo de Wilson. Con n = 0: p = null, lo = 0, hi = 1. */
export function wilson(w, n, z = 1.96) {
  if (!n) return { w, n, p: null, lo: 0, hi: 1 };
  const p = w / n, z2 = z * z, den = 1 + z2 / n, mid = p + z2 / (2 * n), half = z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return { w, n, p, lo: w <= 0 ? 0 : Math.max(0, (mid - half) / den), hi: w >= n ? 1 : Math.min(1, (mid + half) / den) };
}
/** Proporción lista para la UI: show = 'hide' (n = 0), 'count' (solo "w/n", n < minPct) o 'pct'. */
export function prop(w, n, minPct = 10) {
  return { ...wilson(w, n), show: !n ? 'hide' : n < minPct ? 'count' : 'pct' };
}
/** Diferencia de proporciones p1 - p2 con el método 10 de Newcombe (híbrido de Wilson). null si algún n = 0. */
export function newcombeDiff(w1, n1, w2, n2, z = 1.96) {
  if (!n1 || !n2) return null;
  const a = wilson(w1, n1, z), b = wilson(w2, n2, z), d = a.p - b.p;
  return { d, lo: d - Math.hypot(a.p - a.lo, b.hi - b.p), hi: d + Math.hypot(a.hi - a.p, b.p - b.lo) };
}
/** Cuantil de la normal estándar (algoritmo de Acklam, error relativo ~1e-9). */
function normQuantile(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const tail = q => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  if (p < 0.02425) return tail(Math.sqrt(-2 * Math.log(p)));
  if (p > 1 - 0.02425) return -tail(Math.sqrt(-2 * Math.log(1 - p)));
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
/** z bilateral corregido por Bonferroni para m comparaciones. */
export const zBonferroni = (m, alpha = 0.05) => normQuantile(1 - alpha / (2 * Math.max(1, m)));

// ---------- Post-plant y retake ----------
export const C4_FUSE_S = 40;                       // mecha nominal
export const MEASURED_FUSE_TICKS = 41 * TICKRATE;  // planted -> exploded medido en demo; se usa si la demo no tiene explosiones
export const DEFUSE_S = { kit: 5, noKit: 10 };

const isWorldOrBomb = w => /c4|world/i.test(String(w || ''));
const sideNo = v => (v === 2 || v === 'T' ? 2 : v === 3 || v === 'CT' ? 3 : null);

/**
 * Registro post-plant de UNA ronda con plant (null si no hubo).
 * deaths: muertes normalizadas; defuses: [{tick,id,kit}] (bomb_begindefuse); alive: {T,CT} vivos en el plant; myFireTicks: ticks de mis disparos (sin granadas ni cuchillo);
 * defusingSamples: Map<tick, Set<id con is_defusing>> o null si el prop no está disponible. `round` y `live` son opcionales (detalle).
 */
export function analyzePostPlant({ round = null, live = null, side, me, plant, explodeTick = null, defuse = null, endTick, winner, reason, deaths = [], defuses = [], alive, meAlive, myFireTicks = [], defusingSamples = null, fuseTicks = MEASURED_FUSE_TICKS }) {
  if (!plant) return null;
  const outcome = reason === 'bomb_defused' ? 'defused' : reason === 'bomb_exploded' ? 'exploded' : reason === 'ct_killed' ? 'ct_elim' : reason === 't_killed' ? 't_elim'
    : defuse ? 'defused' : explodeTick != null ? 'exploded' : sideNo(winner) === 2 ? 'ct_elim' : 't_elim';
  const tWon = outcome === 'exploded' || outcome === 'ct_elim';
  const isT = side === 'T', tExp = explodeTick ?? plant.tick + fuseTicks;
  const own = isT ? alive.T : alive.CT, other = isT ? alive.CT : alive.T;
  const rec = { round, side, plantT: live == null ? null : +((plant.tick - live) / TICKRATE).toFixed(1), site: plant.site ?? null, aliveT: alive.T, aliveCT: alive.CT, outcome, meAlive: !!meAlive, kitLoss: null,
    fuseS: +(fuseTicks / TICKRATE).toFixed(1), state: own > other ? 'adv' : own < other ? 'dis' : 'even', won: isT ? tWon : outcome === 'defused',
    plantedByMe: plant.by === me, surv: null, preDefuse: false, preDefuseEngaged: false, deadTime: false, saved: false, attempts: 0, attemptsNoKit: 0, meDefused: false, meAttemptedNoKit: false, myKitLoss: false };
  // Una muerte por la propia explosión no cuenta como "morir antes": la bomba mata en el tick tExp o después
  const byBlast = d => isWorldOrBomb(d.w) && d.tick >= tExp;

  if (isT) {
    if (!meAlive) return rec;
    const dd = deaths.find(d => d.v === me && d.tick >= plant.tick && !byBlast(d));
    const stop = dd ? dd.tick : Math.min(endTick, outcome === 'exploded' ? tExp : endTick);
    rec.surv = [+((stop - plant.tick) / TICKRATE).toFixed(2), dd ? 1 : 0];
    if (dd && dd.aT === 3 && dd.vT === 2 && !isWorldOrBomb(dd.w)) {
      const firstDefuse = Math.min(...defuses.map(x => x.tick), Infinity);
      rec.preDefuse = dd.tick < firstDefuse;
      rec.preDefuseEngaged = rec.preDefuse && myFireTicks.some(t => t <= dd.tick && dd.tick - t <= NOFIRE_WINDOW);
      rec.deadTime = tExp - dd.tick < DEFUSE_S.kit * TICKRATE;
    }
    return rec;
  }

  rec.attempts = defuses.length;
  rec.attemptsNoKit = defuses.filter(x => !x.kit).length;
  rec.meDefused = outcome === 'defused' && !!defuse && defuse.by === me;
  rec.meAttemptedNoKit = defuses.some(x => x.id === me && !x.kit);
  const aliveAt = (id, tick) => !deaths.some(d => d.v === id && d.tick <= tick && !byBlast(d));
  if (outcome === 'exploded') {
    const ctDead = deaths.filter(d => d.vT === 3 && d.tick >= plant.tick && d.tick <= tExp && !byBlast(d)).length;
    rec.saved = !defuses.length && alive.CT - ctDead >= 1;
    for (const x of defuses) {
      const left = tExp - x.tick;   // con >= 10 s habría terminado sin kit: lo interrumpieron
      if (x.kit || left < DEFUSE_S.kit * TICKRATE || left >= DEFUSE_S.noKit * TICKRATE || !aliveAt(x.id, tExp)) continue;
      const window = defusingSamples ? [...defusingSamples].filter(([t]) => t >= x.tick && t <= x.tick + DEFUSE_S.kit * TICKRATE) : [];
      if (window.length && !window.every(([, ids]) => ids.has(x.id))) continue;
      const kind = window.length ? 'strict' : 'probable';
      if (rec.kitLoss !== 'strict') rec.kitLoss = kind;
      if (x.id === me) rec.myKitLoss = true;
    }
  }
  return rec;
}

const byState = () => ({ adv: { n: 0, won: 0 }, even: { n: 0, won: 0 }, dis: { n: 0, won: 0 } });
export const emptyPostplant = () => ({ v: 1, fuseS: null,
  t: { plants: 0, won: 0, plantedByMe: 0, byState: byState(), meAliveAtPlant: 0, surv: [], deathsPreDefuse: 0, deathsPreDefuseEngaged: 0, deathsDeadTime: 0 },
  ct: { plants: 0, allWon: 0, retakeEligible: 0, retakeWon: 0, byState: byState(), saved: 0, ctLost: 0, ctLostExploded: 0, defuseAttempts: 0, attemptsNoKit: 0, kitLossStrict: 0, kitLossProbable: 0,
    me: { aliveAtPlant: 0, defused: 0, attemptedNoKit: 0, myKitLoss: 0 } },
  rounds: [] });

export function addPostplantRound(acc, rec) {
  if (!rec) return acc;
  acc.fuseS = Math.max(acc.fuseS ?? 0, rec.fuseS);
  if (rec.side === 'T') {
    const t = acc.t, s = t.byState[rec.state];
    t.plants++; s.n++;
    if (rec.won) { t.won++; s.won++; }
    if (rec.plantedByMe) t.plantedByMe++;
    if (rec.meAlive) t.meAliveAtPlant++;
    if (rec.surv) t.surv.push([...rec.surv]);
    if (rec.preDefuse) t.deathsPreDefuse++;
    if (rec.preDefuseEngaged) t.deathsPreDefuseEngaged++;
    if (rec.deadTime) t.deathsDeadTime++;
  } else {
    const c = acc.ct;
    c.plants++;
    if (rec.won) c.allWon++; else { c.ctLost++; if (rec.outcome === 'exploded') c.ctLostExploded++; }
    if (rec.aliveCT >= 2) {
      const s = c.byState[rec.state];
      c.retakeEligible++; s.n++;
      if (rec.won) { c.retakeWon++; s.won++; }
    }
    if (rec.saved) c.saved++;
    c.defuseAttempts += rec.attempts; c.attemptsNoKit += rec.attemptsNoKit;
    if (rec.kitLoss === 'strict') c.kitLossStrict++; else if (rec.kitLoss === 'probable') c.kitLossProbable++;
    if (rec.meAlive) c.me.aliveAtPlant++;
    if (rec.meDefused) c.me.defused++;
    if (rec.meAttemptedNoKit) c.me.attemptedNoKit++;
    if (rec.myKitLoss) c.me.myKitLoss++;
  }
  const { round, side, plantT, site, aliveT, aliveCT, outcome, meAlive, kitLoss } = rec;
  acc.rounds.push({ round, side, plantT, site, aliveT, aliveCT, outcome, meAlive, kitLoss });
  return acc;
}

/** Suma b sobre a (muta y devuelve a, como mergeTotals): enteros se suman, listas se concatenan. */
export function mergePostplant(a, b) {
  const sum = (x, y) => {
    for (const k of Object.keys(x)) {
      if (Array.isArray(x[k])) x[k] = x[k].concat(y[k] || []);
      else if (x[k] && typeof x[k] === 'object') sum(x[k], y[k] || {});
      else x[k] += y[k] || 0;
    }
  };
  sum(a.t, b.t); sum(a.ct, b.ct);
  a.rounds = a.rounds.concat(b.rounds);
  a.fuseS = Math.max(a.fuseS ?? 0, b.fuseS ?? 0) || null;
  return a;
}

/** Kaplan–Meier sobre pares [t, died]. rmst = área bajo la curva hasta horizonS. */
export function kmSummary(pairs, horizonS = MEASURED_FUSE_TICKS / TICKRATE) {
  const n = pairs.length;
  if (!n) return { n: 0, events: 0, rmst: null, s10: null, s20: null, s30: null };
  const times = [...new Set(pairs.filter(p => p[1] && p[0] <= horizonS).map(p => p[0]))].sort((a, b) => a - b);
  let s = 1, events = 0, area = 0, prev = 0;
  const steps = [];
  for (const t of times) {
    const atRisk = pairs.filter(p => p[0] >= t).length, d = pairs.filter(p => p[1] && p[0] === t).length;
    area += s * (t - prev); prev = t;
    s *= 1 - d / atRisk; events += d; steps.push([t, s]);
  }
  area += s * (horizonS - prev);
  const at = x => steps.reduce((v, [t, sv]) => (t <= x ? sv : v), 1);
  return { n, events, rmst: area, s10: at(10), s20: at(20), s30: at(30) };
}

/** Añade las proporciones y la supervivencia al acumulado (no lo muta). Con n < 5 solo se enseña "w/n". */
export function summarizePostplant(acc) {
  const c = acc.ct;
  return { ...acc, tWin: prop(acc.t.won, acc.t.plants, 5), retake: prop(c.retakeWon, c.retakeEligible, 5), kitLoss: prop(c.kitLossStrict, c.ctLost, 5),
    surv: kmSummary(acc.t.surv, acc.fuseS ?? undefined) };
}
