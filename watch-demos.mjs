// Vigila la carpeta demos/ (y la de replays de CS2, si existe) y, cuando aparece un .dem nuevo y termina de escribirse,
// ejecuta parse-demos.mjs y build.mjs.   Uso:  npm run watch
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DEMOS = path.join(ROOT, 'demos');
const STABLE_MS = 3000, POLL_MS = 1000, MAX_WAIT_MS = 10 * 60 * 1000;
fs.mkdirSync(DEMOS, { recursive: true });

// Carpeta de replays de CS2 (Steam). Opcional: se ignora si no existe. También acepta CS2_REPLAYS=ruta.
function replayDirs() {
  const out = new Set();
  if (process.env.CS2_REPLAYS) out.add(process.env.CS2_REPLAYS);
  const rel = path.join('steamapps', 'common', 'Counter-Strike Global Offensive', 'game', 'csgo', 'replays');
  for (const base of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, 'C:\\Program Files (x86)', 'D:\\SteamLibrary', 'E:\\SteamLibrary', 'D:\\Steam']
    .filter(Boolean)) out.add(path.join(base, base.toLowerCase().includes('steam') && !base.toLowerCase().includes('program') ? '' : 'Steam', rel));
  return [...out].filter(p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } });
}

const log = (...a) => console.log(new Date().toLocaleTimeString('es-ES'), ...a);
const run = (script) => new Promise((res) => {
  const p = spawn(process.execPath, [script], { cwd: ROOT, stdio: 'inherit' });
  p.on('close', c => res(c)); p.on('error', () => res(1));
});

/* Cola: nunca dos pipelines a la vez; si llegan demos mientras se procesa, se hace una sola pasada más */
let running = false, again = false;
async function pipeline() {
  if (running) { again = true; return; }
  running = true;
  do {
    again = false;
    log('▶ parse-demos.mjs …');
    if (await run('parse-demos.mjs') !== 0) { log('✖ parse-demos.mjs falló; no se recompila.'); continue; }
    log('▶ build.mjs …');
    log(await run('build.mjs') === 0 ? '✔ dashboard.html actualizado.' : '✖ build.mjs falló.');
  } while (again);
  running = false;
}

/* Espera a que el tamaño del archivo deje de cambiar (la demo se está grabando/copiando) */
const pending = new Set();
async function whenStable(file) {
  const t0 = Date.now(); let last = -1, since = Date.now();
  while (Date.now() - t0 < MAX_WAIT_MS) {
    let size; try { size = fs.statSync(file).size; } catch { return false; }   // desapareció
    if (size !== last) { last = size; since = Date.now(); }
    else if (size > 0 && Date.now() - since >= STABLE_MS) return true;
    await new Promise(r => setTimeout(r, POLL_MS));
  }
  return false;
}

async function handle(file, fromReplays) {
  if (!/\.dem$/i.test(file) || pending.has(file)) return;
  pending.add(file);
  try {
    log('📥 Demo detectada:', path.basename(file), '— esperando a que termine de escribirse…');
    if (!await whenStable(file)) return log('⚠ Se descarta (desapareció o no se estabilizó):', path.basename(file));
    let target = file;
    if (fromReplays) {                                         // copia (no mueve) a demos/ para que el parser la vea
      target = path.join(DEMOS, path.basename(file));
      if (!fs.existsSync(target)) { fs.copyFileSync(file, target); log('📋 Copiada a demos/'); } else log('ℹ Ya estaba en demos/');
    }
    await pipeline();
  } finally { pending.delete(file); }
}

function watchDir(dir, fromReplays) {
  log('👀 Vigilando', dir);
  // Archivos que ya existen al arrancar: los procesa parse-demos (usa caché), no hace falta reaccionar
  fs.watch(dir, (event, name) => { if (name) handle(path.join(dir, name.toString()), fromReplays); });
}

watchDir(DEMOS, false);
for (const d of replayDirs()) watchDir(d, true);
log('Listo. Suelta una .dem en demos/ (o guarda una en CS2) y se analizará sola. Ctrl+C para salir.');
if (process.argv.includes('--once')) pipeline();    // npm run watch -- --once: procesa lo existente al arrancar
