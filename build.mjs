// Genera dashboard.html (autocontenido, sin dependencias) a partir de:
//   data/raw.json            (FACEIT API v4)           -> obligatorio
//   data/demos-parsed.json   (salida de parse-demos)   -> opcional
//   maps.mjs                 (calibración de radares y colores)
//   src/                     (template.html + styles.css + módulos JS; se inyectan inline)
import fs from 'fs';
import path from 'path';
import { MAPS } from './maps.mjs';
import { ZONES } from './zones.mjs';
import { buildInsights } from './lib/insights.mjs';

const d = JSON.parse(fs.readFileSync('data/raw.json', 'utf8'));
const num = v => +v;

const data = {
  nick: d.player.nickname,
  elo: d.player.games.cs2.faceit_elo,
  level: d.player.games.cs2.skill_level,
  life: d.stats.lifetime,
  matches: d.matches.map(x => ({
    map: x.Map.replace('de_', ''), win: num(x.Result), k: num(x.Kills), d: num(x.Deaths), a: num(x.Assists),
    adr: num(x.ADR), hs: num(x['Headshots %']), kd: num(x['K/D Ratio']), t: x['Match Finished At'],
    mk: num(x['Triple Kills']) + 2 * num(x['Quadro Kills']) + 3 * num(x['Penta Kills']),
    // `Score` de FACEIT no va en orden mío/rival: se reconstruye desde Final Score (mis rondas)
    score: num(x['Final Score']) + ' / ' + (num(x.Rounds) - num(x['Final Score'])), rounds: num(x.Rounds)
  })).sort((a, b) => a.t - b.t),
  insights: buildInsights(d),   // sinergia, mitades y mapas (de terceros solo sale el nick)
  demos: null,
  maps: MAPS,
  zones: ZONES,
  radars: {},
  radarMeta: null,
  generated: new Date().toISOString()
};

if (fs.existsSync('data/demos-parsed.json')) {
  data.demos = JSON.parse(fs.readFileSync('data/demos-parsed.json', 'utf8'));
  console.log(`Demos: ${data.demos.demos.length} incluidas`);
} else console.log('Demos: sin data/demos-parsed.json (se mostrará el estado vacío)');

// Radares oficiales (extract-radars.mjs): se incrustan en base64; si falta alguno, el dashboard usa el esquema vectorial
const radarDir = 'assets/radar';
if (fs.existsSync(radarDir)) {
  for (const f of fs.readdirSync(radarDir)) {
    const m = f.match(/^(?:de_)?(\w+)\.png$/i);
    if (!m) continue;
    const buf = fs.readFileSync(path.join(radarDir, f));
    if (buf.readUInt32BE(0) !== 0x89504e47) { console.warn('  ! ' + f + ' no es un PNG válido, se ignora'); continue; }
    data.radars[m[1].toLowerCase()] = 'data:image/png;base64,' + buf.toString('base64');
  }
}
if (fs.existsSync('data/maps-official.json')) { const g = JSON.parse(fs.readFileSync('data/maps-official.json', 'utf8'))._game || {}; data.radarMeta = { patch: g.patchVersion, build: g.clientVersion, date: g.versionDate }; }
console.log('Radares oficiales incrustados: ' + (Object.keys(data.radars).join(', ') || 'ninguno (se usa el esquema vectorial)'));

// '<' escapado para que un valor del JSON nunca pueda cerrar el <script>
const json = JSON.stringify(data).replace(/</g, '\\u003c');
// Ensamblado: src/template.html + src/styles.css + módulos JS (en este orden) → un único dashboard.html autocontenido
const JS_ORDER = ['core', 'data', 'ui', 'charts', 'demos', 'replay2d', 'simulator', 'ingame', 'app'];
const read = f => fs.readFileSync(path.join('src', f), 'utf8');
export function assemble(tpl, css, jsParts, json) {
  for (const m of ['/*__CSS__*/', '/*__JS__*/']) if (!tpl.includes(m)) throw new Error('src/template.html no contiene el marcador ' + m);
  const js = jsParts.join('\n');
  if (!js.includes('/*__DATA__*/null')) throw new Error('src/data.js no contiene el marcador /*__DATA__*/null');
  // Se usan funciones de reemplazo para que un "$&" en los datos o el código no se interprete como patrón
  return tpl.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js.replace('/*__DATA__*/null', () => json));
}
const html = assemble(read('template.html'), read('styles.css'), JS_ORDER.map(n => read(n + '.js')), json);
fs.writeFileSync('dashboard.html', html);
console.log(`dashboard.html generado (${(fs.statSync('dashboard.html').size / 1024).toFixed(0)} KB, ${data.matches.length} partidas)`);
