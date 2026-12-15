// Instala la Game State Integration de CS2 para el Coach In-Game:  npm run setup-gsi
// Crea gamestate_integration_zhqdes_coach.cfg en la carpeta cfg de CS2 (envía el estado a http://127.0.0.1:5177/api/gsi cada 0,25 s)
// y guarda un token aleatorio en .env (GSI_TOKEN) que el servidor exige. Es solo lectura: el juego envía datos, nunca recibe nada.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const REL = path.join('steamapps', 'common', 'Counter-Strike Global Offensive', 'game', 'csgo', 'cfg');
const DEFAULT = path.join('C:\\Program Files (x86)\\Steam', REL);
const NAME = 'gamestate_integration_zhqdes_coach.cfg', PORT = process.env.GSI_PORT || 5177;

function findCfg() {
  if (process.env.CS2_CFG_DIR && fs.existsSync(process.env.CS2_CFG_DIR)) return process.env.CS2_CFG_DIR;
  if (fs.existsSync(DEFAULT)) return DEFAULT;
  const libs = new Set();                                              // fallback: bibliotecas de Steam en libraryfolders.vdf y unidades habituales
  const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, 'C:\\Program Files (x86)'].filter(Boolean).map(r => path.join(r, 'Steam'));
  for (const r of roots) try { for (const m of fs.readFileSync(path.join(r, 'steamapps', 'libraryfolders.vdf'), 'utf8').matchAll(/"path"\s+"([^"]+)"/g)) libs.add(m[1].replace(/\\\\/g, '\\')); libs.add(r); } catch { /* sin Steam aquí */ }
  for (const d of 'CDEFGH') for (const s of ['SteamLibrary', 'Steam', 'Games\\Steam']) libs.add(`${d}:\\${s}`);
  for (const l of libs) { const p = path.join(l, REL); if (fs.existsSync(p)) return p; }
  return null;
}

const dir = findCfg();
if (!dir) { console.error('No encuentro la carpeta cfg de CS2. Indícala así:  $env:CS2_CFG_DIR="D:\\...\\csgo\\cfg"; npm run setup-gsi'); process.exit(1); }

let envTxt = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '', token = (envTxt.match(/^GSI_TOKEN=(.+)$/m) || [])[1];
if (!token) { token = crypto.randomBytes(16).toString('hex'); envTxt = envTxt.trimEnd() + (envTxt ? '\n' : '') + 'GSI_TOKEN=' + token + '\n'; fs.writeFileSync('.env', envTxt); }

const cfg = `"zHqdes Coach"
{
  "uri"        "http://127.0.0.1:${PORT}/api/gsi"
  "timeout"    "5.0"
  "buffer"     "0.1"
  "throttle"   "0.25"
  "heartbeat"  "10.0"
  "auth"
  {
    "token"    "${token}"
  }
  "data"
  {
    "provider"            "1"
    "map"                 "1"
    "round"               "1"
    "player_id"           "1"
    "player_state"        "1"
    "player_weapons"      "1"
    "player_match_stats"  "1"
    "allplayers_id"       "1"
    "phase_countdowns"    "1"
  }
}
`;
const dest = path.join(dir, NAME);
fs.writeFileSync(dest, cfg);
console.log('GSI instalada: ' + dest + '\nReinicia CS2 (o entra en una partida nueva) y ejecuta  npm run serve  para ver la pestaña IN-GAME.');
