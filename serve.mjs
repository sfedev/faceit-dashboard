// Servidor local ÚNICO:  npm run serve  →  http://localhost:5177
//   /            dashboard (dashboard.html)
//   /manage      gestor de demos (subir, analizar, borrar, publicar)
//   /api/gsi*    Coach In-Game: receptor GSI de CS2 + canal SSE + simulador
//   /api/lobby   ficha del lobby (FACEIT API, la clave solo vive aquí)
// Solo escucha en 127.0.0.1 y valida Host/Origin.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { Gsi } from './lib/gsi.mjs';
import { lobby } from './lib/lobby.mjs';
import { handle as manage } from './manage.mjs';

const port = +process.argv[2] || 5177;
const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const gsi = new Gsi(); gsi.startHeartbeat();
const env = k => process.env[k] || (fs.existsSync('.env') ? ((fs.readFileSync('.env', 'utf8').match(new RegExp('^' + k + '=(.+)$', 'm')) || [])[1] || '').trim() : '');
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const body = req => new Promise((ok, ko) => { let b = ''; req.on('data', c => { b += c; if (b.length > 1e6) { req.destroy(); ko(new Error('grande')); } }); req.on('end', () => ok(b)); req.on('error', ko); });
const MANAGE_API = /^\/api\/(demos|job|upload|analyze|publish)$/;

export const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '')) { res.writeHead(403); return res.end('host'); }   // anti DNS-rebinding
  try {
    if (req.method === 'POST' && u.pathname === '/api/gsi') {          // lo envía CS2 (sin Origin): se valida el token del .env
      const payload = JSON.parse(await body(req)), tok = env('GSI_TOKEN');
      if (tok && !(payload.auth && payload.auth.token === tok)) { res.writeHead(403); return res.end('token'); }
      gsi.ingest(payload); res.writeHead(200); return res.end('ok');
    }
    if (req.method === 'GET' && u.pathname === '/api/gsi-stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      const send = s => res.write('data: ' + JSON.stringify(s) + '\n\n'); send(gsi.snapshot());
      gsi.on('state', send); req.on('close', () => gsi.off('state', send)); return;
    }
    if (req.method === 'GET' && u.pathname === '/api/gsi/state') return json(res, 200, gsi.snapshot());
    if (req.method === 'POST' && u.pathname === '/api/gsi/simulate') {   // escritura: solo desde esta misma web (cabecera propia + Origin local)
      const o = req.headers.origin;
      if ((o && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o)) || req.headers['x-demo-manager'] !== '1') { res.writeHead(403); return res.end('origin'); }
      const q = JSON.parse((await body(req)) || '{}');
      if (q.action === 'stop') { gsi.stopSim(); gsi.view = null; gsi.last = 0; gsi.emit('state', gsi.snapshot()); return json(res, 200, { ok: true }); }
      return json(res, 200, gsi.simulate(['full', 'force', 'eco', 'wingman'].includes(q.scenario) ? q.scenario : 'force'));
    }
    if (req.method === 'GET' && u.pathname === '/api/lobby') {
      let pid = ''; try { pid = JSON.parse(fs.readFileSync('data/raw.json', 'utf8')).player.player_id; } catch { /* sin datos */ }
      const map = String(u.searchParams.get('map') || '').replace(/[^a-z0-9_]/gi, '').toLowerCase();
      try { return json(res, 200, pid ? await lobby(pid, map) : { error: 'Falta data/raw.json (npm run fetch)' }); } catch (e) { return json(res, 200, { error: e.message }); }
    }
    if (u.pathname === '/manage' || MANAGE_API.test(u.pathname)) return manage(req, res);
    let p = decodeURIComponent(u.pathname); if (p === '/') p = '/dashboard.html';
    const f = path.join(process.cwd(), p);
    if (!f.startsWith(process.cwd()) || p.includes('..') || /(^|[\\/])(\.env|node_modules|demos)([\\/]|$)/.test(p) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  } catch (e) { if (!res.headersSent) json(res, 400, { error: e.message }); else res.end(); }
});
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  server.listen(port, '127.0.0.1', () => console.log('Dashboard en http://localhost:' + port + '   ·   gestor: /manage   ·   coach in-game: GSI en /api/gsi'));
export { gsi };
