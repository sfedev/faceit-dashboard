// Servidor estático mínimo para previsualizar el proyecto:  node serve.mjs [puerto]
import http from 'http';
import fs from 'fs';
import path from 'path';
const port = +process.argv[2] || 5177;
const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/dashboard.html';
  const f = path.join(process.cwd(), p);
  if (!f.startsWith(process.cwd()) || p.includes('..') || /(^|[\\/])(\.env|node_modules|demos)([\\/]|$)/.test(p) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
}).listen(port, () => console.log('Dashboard en http://localhost:' + port));
