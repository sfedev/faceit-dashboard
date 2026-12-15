// Ficha del lobby con la FACEIT Data API v4. La clave se lee del .env SOLO en el servidor: nunca llega al navegador (solo se devuelven métricas agregadas).
import fs from 'fs';

const key = () => (process.env.FACEIT_API_KEY || (fs.existsSync('.env') ? (fs.readFileSync('.env', 'utf8').match(/^FACEIT_API_KEY=(.+)$/m) || [])[1] : '') || '').trim();
const cache = new Map();
async function api(path) {
  const hit = cache.get(path); if (hit && Date.now() - hit.t < 120000) return hit.v;
  const r = await fetch('https://open.faceit.com/data/v4' + path, { headers: { Authorization: 'Bearer ' + key() } });
  if (!r.ok) throw new Error(r.status + ' ' + path.split('?')[0]);
  const v = await r.json(); cache.set(path, { t: Date.now(), v }); return v;
}
const num = v => { const x = parseFloat(String(v ?? '').replace('%', '')); return Number.isNaN(x) ? null : x; };

async function profile(p, map) {
  const id = p.player_id;
  const [info, st] = await Promise.all([api('/players/' + id).catch(() => null), api('/players/' + id + '/stats/cs2').catch(() => null)]);
  const L = (st && st.lifetime) || {}, seg = ((st && st.segments) || []).find(s => s.mode === '5v5' && String(s.label).toLowerCase() === map);
  const S = seg ? seg.stats : {}, cs = info && info.games && info.games.cs2;
  return { nick: p.nickname, elo: cs ? cs.faceit_elo : null, level: cs ? cs.skill_level : null, kd: num(L['Average K/D Ratio']), hs: num(L['Average Headshots %']), wr: num(L['Win Rate %']), matches: num(L.Matches),
    mapWr: num(S['Win Rate %']), mapKd: num(S['Average K/D Ratio']), mapMatches: num(S.Matches), steam: cs ? String(cs.game_player_id) : null };
}

/** Sala FACEIT en curso del jugador (si su último partido no ha terminado) con la ficha de cada jugador */
export async function lobby(playerId, map) {
  if (!key()) return { error: 'Sin FACEIT_API_KEY en .env' };
  const hist = await api('/players/' + playerId + '/history?game=cs2&offset=0&limit=1');
  const m = hist.items && hist.items[0]; if (!m) return { error: 'Sin partidas' };
  const full = await api('/matches/' + m.match_id);
  if (/FINISHED|CANCELLED/i.test(full.status)) return { live: false, error: 'Tu última sala ya terminó: la ficha aparece al entrar en una sala nueva.' };
  const teams = full.teams || {}; let mine = null;
  for (const k of Object.keys(teams)) if ((teams[k].roster || []).some(p => p.player_id === playerId)) mine = k;
  const out = {};
  for (const k of Object.keys(teams)) out[k === mine ? 'mates' : 'rivals'] = await Promise.all((teams[k].roster || []).map(p => profile(p, map)));
  return { live: true, status: full.status, matchId: m.match_id, ...out };
}
