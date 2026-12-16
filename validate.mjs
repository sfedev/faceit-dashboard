// Validación previa a publicar (la usa el workflow). Nunca imprime valores de los datos: solo rutas de campo,
// porque los logs de GitHub Actions son visibles y los datos contienen nombres de terceros.
//   node validate.mjs          esquema de data/raw.json (obligatorio) y data/demos-parsed.json (opcional)
//   node validate.mjs bundle   sintaxis del JS embebido en dashboard.html (no lo ejecuta)
import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isText = v => typeof v === 'string' && v !== '';
const isNum = v => (typeof v === 'number' || isText(v)) && Number.isFinite(Number(v));

export function validateRaw(raw) {
  const errors = [], need = (ok, path) => { if (!ok) errors.push(path); };
  if (!isObj(raw)) return ['raw'];
  const cs2 = raw.player?.games?.cs2;
  need(isText(raw.player?.player_id), 'player.player_id');
  need(isText(raw.player?.nickname), 'player.nickname');
  need(Number.isFinite(cs2?.faceit_elo), 'player.games.cs2.faceit_elo');
  need(Number.isFinite(cs2?.skill_level), 'player.games.cs2.skill_level');
  need(isObj(raw.stats?.lifetime), 'stats.lifetime');
  need(Array.isArray(raw.stats?.segments), 'stats.segments');
  need(Array.isArray(raw.history), 'history');
  need(Array.isArray(raw.matches) && raw.matches.length > 0, 'matches (lista no vacía)');
  (Array.isArray(raw.matches) ? raw.matches : []).forEach((m, i) => {
    for (const k of ['Match Id', 'Map']) need(isText(m?.[k]), `matches[${i}].${k}`);
    for (const k of ['Result', 'Kills', 'Deaths', 'Assists', 'ADR', 'Headshots %', 'K/D Ratio', 'Match Finished At', 'Rounds', 'Final Score', 'Triple Kills', 'Quadro Kills', 'Penta Kills'])
      need(isNum(m?.[k]), `matches[${i}].${k}`);
  });
  return errors;
}

export function validateDemos(data) {
  const errors = [], need = (ok, path) => { if (!ok) errors.push(path); };
  if (!isObj(data)) return ['demos-parsed'];
  need(Array.isArray(data.demos), 'demos');
  (Array.isArray(data.demos) ? data.demos : []).forEach((d, i) => {
    for (const k of ['file', 'map']) need(isText(d?.[k]), `demos[${i}].${k}`);
    need(Number.isFinite(d?.rounds), `demos[${i}].rounds`);
    for (const k of ['kills', 'deaths', 'roundsDetail']) need(Array.isArray(d?.[k]), `demos[${i}].${k}`);
    // postplant es opcional: un radar.pack anterior no lo trae
    if (d?.postplant) need(isObj(d.postplant.t) && isObj(d.postplant.ct) && Array.isArray(d.postplant.t.surv), `demos[${i}].postplant`);
  });
  // JSON.stringify convierte NaN/Infinity en null: los contadores y la supervivencia nunca deben serlo
  const scan = (v, path) => {
    if (v === undefined || (typeof v === 'number' && !Number.isFinite(v))) errors.push(path);
    else if (Array.isArray(v)) v.forEach((x, i) => scan(x, `${path}[${i}]`));
    else if (isObj(v)) for (const [k, x] of Object.entries(v)) scan(x, `${path}.${k}`);
  };
  scan(data, 'demos-parsed');
  (Array.isArray(data.demos) ? data.demos : []).forEach((d, i) => {
    for (const side of ['t', 'ct']) for (const [k, v] of Object.entries(d?.postplant?.[side] || {}))
      need(v !== null, `demos[${i}].postplant.${side}.${k}`);
    need((d?.postplant?.t?.surv || []).every(p => Array.isArray(p) && Number.isFinite(p[0]) && (p[1] === 0 || p[1] === 1)), `demos[${i}].postplant.t.surv`);
  });
  return errors;
}

/** Devuelve el número de caracteres del script embebido; lanza SyntaxError si no compila. */
export function checkBundle(html) {
  const a = html.indexOf('<script>'), b = html.lastIndexOf('</script>');
  if (a < 0 || b < a) throw new Error('dashboard.html sin <script>');
  const code = html.slice(a + 8, b);
  new vm.Script(code);
  return code.length;
}

function main(mode) {
  if (mode === 'bundle') {
    try { console.log(`dashboard.html: script válido (${(checkBundle(fs.readFileSync('dashboard.html', 'utf8')) / 1024).toFixed(0)} KB)`); }
    catch (e) { console.error('dashboard.html: script NO válido (' + e.name + ')'); process.exit(1); }   // sin traza: citaría datos
    return;
  }
  let failed = false;
  for (const [file, validate, optional] of [['data/raw.json', validateRaw, false], ['data/demos-parsed.json', validateDemos, true]]) {
    if (!fs.existsSync(file)) { console.log(`${file}: no existe${optional ? ' (opcional)' : ''}`); failed ||= !optional; continue; }
    let errors;
    try { errors = validate(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch { errors = ['JSON ilegible']; }   // el mensaje de JSON.parse citaría datos
    if (errors.length) { failed = true; console.error(`${file}: ${errors.length} errores de esquema: ${errors.slice(0, 15).join(', ')}`); }
    else console.log(`${file}: esquema correcto`);
  }
  if (failed) process.exit(1);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv[2]);
