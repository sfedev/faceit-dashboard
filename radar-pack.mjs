// Empaqueta/desempaqueta los radares oficiales CIFRADOS con PAGE_PASSWORD, para poder desplegarlos sin alojar los PNG de Valve en claro.
//   node radar-pack.mjs pack     assets/radar/*.png  ->  assets/radar.pack   (cifrado AES-256-GCM; es lo único que se sube a git)
//   node radar-pack.mjs unpack   assets/radar.pack   ->  assets/radar/*.png  (lo usa el workflow antes de compilar)
// Si cambias la contraseña, vuelve a ejecutar "pack" y sube el nuevo radar.pack.
import fs from 'fs';
import path from 'path';
import { encrypt, decrypt } from './lib/crypto.mjs';

const DIR = 'assets/radar', PACK = 'assets/radar.pack';
const env = fs.existsSync('.env') ? (fs.readFileSync('.env', 'utf8').match(/^PAGE_PASSWORD=(.+)$/m) || [])[1] : '';
const pw = (process.env.PAGE_PASSWORD || env || '').trim();
if (pw.length < 8) { console.error('Falta PAGE_PASSWORD (.env o variable de entorno).'); process.exit(1); }

const mode = process.argv[2];
if (mode === 'pack') {
  const files = Object.fromEntries(fs.readdirSync(DIR).filter(f => /\.png$/i.test(f)).map(f => [f, fs.readFileSync(path.join(DIR, f)).toString('base64')]));
  const { iv, ct } = encrypt(Buffer.from(JSON.stringify(files)), pw);
  fs.writeFileSync(PACK, Buffer.concat([iv, ct]));
  console.log(`${Object.keys(files).length} radares cifrados en ${PACK} (${(fs.statSync(PACK).size / 1024).toFixed(0)} KB)`);
} else if (mode === 'unpack') {
  if (!fs.existsSync(PACK)) { console.log('Sin radar.pack: se usará la cuadrícula genérica.'); process.exit(0); }
  const b = fs.readFileSync(PACK);
  let files; try { files = JSON.parse(decrypt({ iv: b.subarray(0, 12), ct: b.subarray(12) }, pw).toString()); }
  catch { console.error('No se pudo descifrar radar.pack (¿contraseña distinta a la usada al empaquetar?). Ejecuta "node radar-pack.mjs pack" en local.'); process.exit(0); }
  fs.mkdirSync(DIR, { recursive: true });
  for (const [f, v] of Object.entries(files)) fs.writeFileSync(path.join(DIR, path.basename(f)), Buffer.from(v, 'base64'));
  console.log(Object.keys(files).length + ' radares descifrados en ' + DIR);
} else { console.error('Uso: node radar-pack.mjs pack|unpack'); process.exit(1); }
