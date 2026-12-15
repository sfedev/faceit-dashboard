// Empaqueta/desempaqueta CIFRADOS con PAGE_PASSWORD los archivos que no deben estar en claro en el repositorio público:
// los radares oficiales (material de Valve) y data/demos-parsed.json (nombres de otros jugadores).
//   node radar-pack.mjs pack     assets/radar/*.png + data/demos-parsed.json  ->  assets/radar.pack   (AES-256-GCM; es lo único que se sube a git)
//   node radar-pack.mjs unpack   assets/radar.pack  ->  los archivos originales (lo usa el workflow antes de compilar)
// Si cambias la contraseña o analizas demos nuevas, vuelve a ejecutar "pack" y haz commit del nuevo radar.pack.
import fs from 'fs';
import path from 'path';
import { encrypt, decrypt } from './lib/crypto.mjs';

const DIR = 'assets/radar', PACK = 'assets/radar.pack', DATA = 'data/demos-parsed.json';
const env = fs.existsSync('.env') ? (fs.readFileSync('.env', 'utf8').match(/^PAGE_PASSWORD=(.+)$/m) || [])[1] : '';
const pw = (process.env.PAGE_PASSWORD || env || '').trim();
if (pw.length < 8) { console.error('Falta PAGE_PASSWORD (.env o variable de entorno).'); process.exit(1); }

const mode = process.argv[2];
if (mode === 'pack') {
  const list = fs.readdirSync(DIR).filter(f => /\.png$/i.test(f)).map(f => DIR + '/' + f);
  if (fs.existsSync(DATA)) list.push(DATA);
  const files = Object.fromEntries(list.map(f => [f, fs.readFileSync(f).toString('base64')]));
  const { iv, ct } = encrypt(Buffer.from(JSON.stringify(files)), pw);
  fs.writeFileSync(PACK, Buffer.concat([iv, ct]));
  console.log(`${Object.keys(files).length} archivos cifrados en ${PACK} (${(fs.statSync(PACK).size / 1024).toFixed(0)} KB)`);
} else if (mode === 'unpack') {
  if (!fs.existsSync(PACK)) { console.log('Sin radar.pack: se usará la cuadrícula genérica.'); process.exit(0); }
  const b = fs.readFileSync(PACK);
  let files; try { files = JSON.parse(decrypt({ iv: b.subarray(0, 12), ct: b.subarray(12) }, pw).toString()); }
  catch { console.error('No se pudo descifrar radar.pack (¿contraseña distinta a la usada al empaquetar?). Ejecuta "node radar-pack.mjs pack" en local.'); process.exit(0); }
  for (const [f, v] of Object.entries(files)) { const dest = f.startsWith('assets/radar/') || f === DATA ? f : null; if (!dest) continue; fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, Buffer.from(v, 'base64')); }
  console.log(Object.keys(files).length + ' archivos descifrados');
} else { console.error('Uso: node radar-pack.mjs pack|unpack'); process.exit(1); }
