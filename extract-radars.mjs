// Extrae los radares OFICIALES y sus overviews directamente del CS2 instalado (sin descargar nada).
//   node extract-radars.mjs ["C:\ruta\a\Counter-Strike Global Offensive"]
// Salida:
//   assets/radar/de_<mapa>.png      radar 1024x1024 RGBA decodificado de panorama/images/overheadmaps/*.vtex_c
//   data/overviews/de_<mapa>.txt    resource/overviews/*.txt tal cual (pos_x, pos_y, scale, spawns, bombsites)
//   data/maps-official.json         pos_x/pos_y/scale parseados + versión del juego (lo lee maps.mjs)
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { openVpk } from './vpk.mjs';
import { parseVtex } from './vtex.mjs';

const MAPS = ['inferno', 'mirage', 'dust2', 'ancient', 'anubis', 'nuke', 'vertigo', 'train', 'cache', 'overpass'];
const PNG_MAPS = new Set(['inferno', 'mirage', 'dust2', 'ancient', 'anubis', 'nuke', 'vertigo', 'train', 'cache']); // overpass: solo coordenadas

const candidates = [process.argv[2], ...['C:', 'D:', 'E:', 'F:'].flatMap(d => ['Program Files (x86)\\Steam', 'Program Files\\Steam', 'Steam', 'SteamLibrary', 'Games\\SteamLibrary', 'Games\\Steam']
  .map(p => `${d}\\${p}\\steamapps\\common\\Counter-Strike Global Offensive`))].filter(Boolean);
const game = candidates.find(c => fs.existsSync(path.join(c, 'game', 'csgo', 'pak01_dir.vpk')));
if (!game) { console.error('No encuentro CS2. Pasa la ruta de "Counter-Strike Global Offensive" como argumento.'); process.exit(1); }
const vpkPath = path.join(game, 'game', 'csgo', 'pak01_dir.vpk');
console.log('CS2:', game);

let inf = {};
try { for (const l of fs.readFileSync(path.join(game, 'game', 'csgo', 'steam.inf'), 'utf8').split(/\r?\n/)) { const m = l.match(/^(\w+)=(.*)$/); if (m) inf[m[1]] = m[2]; } } catch {}
console.log('Versión:', inf.PatchVersion || '?', '· build', inf.ClientVersion || '?', '·', inf.VersionDate || '', inf.VersionTime || '');

const vpk = openVpk(vpkPath);

function lz4Block(src, start, outSize) {
  const out = Buffer.alloc(outSize); let ip = start, op = 0;
  while (ip < src.length && op < outSize) {
    const tok = src[ip++]; let lit = tok >> 4;
    if (lit === 15) { let s; do { s = src[ip++]; lit += s; } while (s === 255); }
    src.copy(out, op, ip, ip + lit); ip += lit; op += lit;
    if (op >= outSize || ip >= src.length) break;
    const off = src[ip] | (src[ip + 1] << 8); ip += 2;
    let ml = tok & 15; if (ml === 15) { let s; do { s = src[ip++]; ml += s; } while (s === 255); }
    ml += 4;
    for (let i = 0; i < ml && op < outSize; i++, op++) out[op] = out[op - off];
  }
  return { out, written: op };
}

function png(w, h, rgba) {
  const rows = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const o = y * (w * 4 + 1); rows[o] = 1; // filtro Sub
    for (let i = 0; i < w * 4; i++) rows[o + 1 + i] = (rgba[y * w * 4 + i] - (i >= 4 ? rgba[y * w * 4 + i - 4] : 0)) & 255;
  }
  const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'ascii'); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)) >>> 0, 8 + data.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

fs.mkdirSync('assets/radar', { recursive: true });
fs.mkdirSync('data/overviews', { recursive: true });
const official = { _game: { path: game, patchVersion: inf.PatchVersion, clientVersion: inf.ClientVersion, versionDate: inf.VersionDate, versionTime: inf.VersionTime, vpkMtime: fs.statSync(vpkPath).mtime.toISOString(), extracted: new Date().toISOString() } };

for (const m of MAPS) {
  const name = 'de_' + m;
  const txt = vpk.read(`resource/overviews/${name}.txt`).toString('utf8');
  fs.writeFileSync(`data/overviews/${name}.txt`, txt);
  const kv = k => { const r = txt.match(new RegExp(`"${k}"\\s+"([-\\d.]+)"`)); return r ? +r[1] : null; };
  official[m] = { x: kv('pos_x'), y: kv('pos_y'), s: kv('scale'), ctSpawn: [kv('CTSpawn_x'), kv('CTSpawn_y')], tSpawn: [kv('TSpawn_x'), kv('TSpawn_y')], bombA: [kv('bombA_x'), kv('bombA_y')], bombB: [kv('bombB_x'), kv('bombB_y')] };

  if (!PNG_MAPS.has(m)) { console.log(`${name.padEnd(12)} overview ✔ (sin PNG)`); continue; }
  const raw = vpk.read(`panorama/images/overheadmaps/${name}_radar_psd.vtex_c`);
  const t = parseVtex(raw);
  if (t.format !== 28) throw new Error(`${name}: formato VTEX ${t.format} no soportado (esperaba BGRA8888)`);
  const size = t.width * t.height * 4;
  const { out, written } = lz4Block(raw, t.pixelOffset, size);
  if (written !== size) throw new Error(`${name}: LZ4 devolvió ${written}/${size} bytes`);
  for (let i = 0; i < size; i += 4) { const b = out[i]; out[i] = out[i + 2]; out[i + 2] = b; } // BGRA -> RGBA
  const file = `assets/radar/${name}.png`;
  fs.writeFileSync(file, png(t.width, t.height, out));
  console.log(`${name.padEnd(12)} ${t.width}x${t.height}  ${(fs.statSync(file).size / 1024).toFixed(0)} KB  pos_x=${official[m].x} pos_y=${official[m].y} scale=${official[m].s}`);
}
fs.writeFileSync('data/maps-official.json', JSON.stringify(official, null, 1));
console.log('\nGuardado data/maps-official.json');
