// Gestor LOCAL de demos:  npm run manage   →  http://localhost:5178
// Sube demos (.dem / .dem.zst / .dem.gz), las analiza, borra las que ya no quieras y publica el resultado en GitHub Pages.
// Solo escucha en 127.0.0.1 y valida Host/Origin: no es accesible desde Internet ni desde otras webs.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { pathToFileURL } from 'url';

const PORT = +process.argv[2] || 5178;
const DEMOS = path.resolve('demos');
const OUT = path.resolve('data/demos-parsed.json');
const NAME_RE = /^[\w][\w .()\-]{0,150}\.dem(\.zst|\.gz)?$/i;
fs.mkdirSync(DEMOS, { recursive: true });

const job = { running: false, name: '', log: '', code: null };
const run = (cmd, args) => new Promise(res => {
  job.log += `\n$ ${cmd} ${args.join(' ')}\n`;
  const p = spawn(cmd, args, { cwd: process.cwd() });   // sin shell: git y node se resuelven solos y los argumentos con espacios llegan intactos
  p.stdout.on('data', d => job.log += d); p.stderr.on('data', d => job.log += d);
  p.on('error', e => { job.log += 'ERROR: ' + e.message + '\n'; res(1); });
  p.on('close', c => res(c ?? 1));
});
async function start(name, steps) {
  if (job.running) return false;
  Object.assign(job, { running: true, name, log: '', code: null });
  (async () => { let code = 0; for (const [c, a, soft] of steps) { code = await run(c, a); if (code && !soft) break; if (soft) code = 0; } job.code = code; job.running = false; job.log += code ? '\n✖ Terminó con errores.\n' : '\n✔ Hecho.\n'; })();
  return true;
}

function listDemos() {
  let parsed = {};
  try { for (const d of JSON.parse(fs.readFileSync(OUT, 'utf8')).demos) parsed[d.file] = d; } catch {}
  return fs.readdirSync(DEMOS).filter(f => NAME_RE.test(f)).map(f => {
    const st = fs.statSync(path.join(DEMOS, f)), p = parsed[f];
    return { name: f, size: st.size, mtime: st.mtime.toISOString(), parsed: !!p, map: p?.map || null, rounds: p?.rounds || null, score: p ? `${p.roundsWon}-${p.roundsLost}` : null, highlights: p?.highlights?.length ?? null };
  }).sort((a, b) => b.mtime.localeCompare(a.mtime));
}

const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };

export const handle = async (req, res) => {
  const u = new URL(req.url, 'http://x'), host = req.headers.host || '';
  if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host)) { res.writeHead(403); return res.end('host'); }
  if (req.method !== 'GET') { const o = req.headers.origin; if ((o && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o)) || req.headers['x-demo-manager'] !== '1') { res.writeHead(403); return res.end('origin'); } }
  try {
    if (req.method === 'GET' && (u.pathname === '/' || u.pathname === '/manage')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(PAGE); }
    if (req.method === 'GET' && u.pathname === '/api/demos') return json(res, 200, { demos: listDemos(), job: { running: job.running, name: job.name, code: job.code } });
    if (req.method === 'GET' && u.pathname === '/api/job') return json(res, 200, job);
    if (req.method === 'PUT' && u.pathname === '/api/upload') {
      const name = u.searchParams.get('name') || '';
      if (!NAME_RE.test(name)) return json(res, 400, { error: 'Nombre no válido (solo .dem, .dem.zst o .dem.gz).' });
      const dst = path.join(DEMOS, name);
      if (fs.existsSync(dst) && u.searchParams.get('overwrite') !== '1') return json(res, 409, { error: 'Ya existe una demo con ese nombre.' });
      const tmp = dst + '.part', ws = fs.createWriteStream(tmp);
      req.pipe(ws);
      ws.on('finish', () => { fs.renameSync(tmp, dst); json(res, 200, { ok: true }); });
      const fail = () => { ws.destroy(); fs.rmSync(tmp, { force: true }); };
      req.on('aborted', fail); ws.on('error', e => { fail(); if (!res.headersSent) json(res, 500, { error: e.message }); });
      return;
    }
    if (req.method === 'DELETE' && u.pathname === '/api/demos') {
      const name = u.searchParams.get('name') || '';
      if (!NAME_RE.test(name)) return json(res, 400, { error: 'Nombre no válido.' });
      if (job.running) return json(res, 409, { error: 'Hay un análisis en curso.' });
      fs.rmSync(path.join(DEMOS, name), { force: true });
      fs.rmSync(path.join(DEMOS, '.cache', name.replace(/\.(zst|gz)$/i, '')), { force: true });
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && u.pathname === '/api/analyze') {
      const ok = await start('analizar', [['node', ['parse-demos.mjs']], ['node', ['build.mjs']]]);
      return json(res, ok ? 200 : 409, { ok });
    }
    if (req.method === 'POST' && u.pathname === '/api/publish') {
      if (!fs.existsSync('.git')) return json(res, 400, { error: 'Esta carpeta aún no es un repositorio git.' });
      const msg = 'Actualizar demos analizadas (' + new Date().toISOString().slice(0, 10) + ')';
      // Los datos de demos llevan nombres de terceros: solo se suben cifrados dentro de assets/radar.pack
      const pack = 'assets/radar.pack';
      const ok = await start('publicar', [[process.execPath, ['radar-pack.mjs', 'pack']], ['git', ['add', pack]], ['git', ['commit', '-m', msg, '--', pack], true], ['git', ['push']]]);
      return json(res, ok ? 200 : 409, { ok });
    }
    res.writeHead(404); res.end('404');
  } catch (e) { if (!res.headersSent) json(res, 500, { error: e.message }); }
};
// Solo se abre su propio puerto si se ejecuta directamente (npm run manage). Con `npm run serve` va montado en http://localhost:5177/manage
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  http.createServer(handle).listen(PORT, '127.0.0.1', () => console.log(`Gestor de demos en http://localhost:${PORT}  (Ctrl+C para salir)`));

const PAGE = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gestor de demos · zHqdes</title>
<style>
:root{--bg:#0b0d10;--panel:#13171e;--bd:rgba(255,255,255,.09);--tx:#e8eaee;--mu:#8a93a3;--or:#ff5500;--cy:#00e5ff;--am:#eab308;--rd:#ff4d5e;--mono:ui-monospace,"Cascadia Mono",Consolas,monospace}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:14px/1.5 "Segoe UI",system-ui,sans-serif;padding:28px 18px 80px}
.w{max-width:980px;margin:0 auto}h1{margin:0 0 4px;font-size:24px}.eb{font:600 11px var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--mu)}.eb b{color:var(--or)}
.card{background:var(--panel);border:1px solid var(--bd);border-radius:14px;padding:18px;margin-top:16px}
#drop{border:2px dashed rgba(255,255,255,.18);border-radius:12px;padding:34px 16px;text-align:center;color:var(--mu);transition:.15s;cursor:pointer}
#drop.on{border-color:var(--or);background:rgba(255,85,0,.08);color:var(--tx)}#drop b{color:var(--tx)}
button{font:600 12px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--tx);background:rgba(255,255,255,.05);border:1px solid var(--bd);border-radius:8px;padding:9px 14px;cursor:pointer}
button:hover:not(:disabled){border-color:var(--or)}button:disabled{opacity:.4;cursor:default}button.pri{background:var(--or);border-color:var(--or);color:#fff}button.del{color:var(--rd)}
.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}table{width:100%;border-collapse:collapse;font-size:13px}th{font:600 10.5px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--mu);text-align:left;padding:6px 8px}
td{padding:10px 8px;border-top:1px solid var(--bd)}.mono{font-family:var(--mono)}.mu{color:var(--mu)}.ok{color:var(--cy)}.am{color:var(--am)}
.up{margin-top:10px;font:12px var(--mono)}.up .b{height:6px;background:rgba(255,255,255,.07);border-radius:3px;overflow:hidden;margin-top:4px}.up .b i{display:block;height:100%;background:var(--or);width:0}
pre{background:#07090c;border:1px solid var(--bd);border-radius:10px;padding:12px;max-height:300px;overflow:auto;font:12px/1.5 var(--mono);white-space:pre-wrap;margin:12px 0 0}
label{color:var(--mu);font-size:13px;display:flex;gap:6px;align-items:center}
</style></head><body><div class="w">
<span class="eb">gestor local · <b>demos</b></span><h1>Demos de zHqdes</h1>
<div class="mu">Sube tus demos de FACEIT, analízalas y publica el resultado. Las demos nunca salen de tu PC: a GitHub solo se sube el resumen analizado, cifrado.</div>
<div class="card"><div id="drop"><b>Arrastra aquí tus demos</b> o haz clic para elegirlas<br><span class="mono" style="font-size:12px">.dem · .dem.zst · .dem.gz</span></div>
<input id="file" type="file" multiple accept=".dem,.zst,.gz" hidden><div id="ups"></div></div>
<div class="card"><div class="row"><b style="flex:1">Tus demos <span id="cnt" class="mu"></span></b>
<label><input type="checkbox" id="auto" checked> analizar al terminar de subir</label>
<button id="an" class="pri">▶ Analizar todas</button><button id="pub">⇪ Publicar en GitHub Pages</button></div>
<table style="margin-top:12px"><thead><tr><th>Archivo</th><th>Tamaño</th><th>Mapa</th><th>Rondas</th><th>Estado</th><th></th></tr></thead><tbody id="tb"></tbody></table><div id="empty" class="mu" hidden style="padding:14px 8px">Aún no hay demos.</div></div>
<div class="card" id="jobc" hidden><div class="row"><b id="jt">Tarea</b><span id="js" class="mu mono"></span></div><pre id="log"></pre></div>
</div><script>
const H={'X-Demo-Manager':'1'},$=s=>document.querySelector(s),fmt=b=>b>1e9?(b/1e9).toFixed(2)+' GB':(b/1e6).toFixed(1)+' MB';
async function api(m,u){const r=await fetch(u,{method:m,headers:H});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||r.status);return j}
async function load(){const j=await api('GET','/api/demos');$('#cnt').textContent='('+j.demos.length+')';$('#empty').hidden=!!j.demos.length;
 $('#tb').innerHTML=j.demos.map(d=>'<tr><td class="mono">'+d.name.replace(/</g,'&lt;')+'</td><td class="mono">'+fmt(d.size)+'</td><td>'+(d.map?d.map.replace('de_',''):'<span class="mu">—</span>')+'</td><td class="mono">'+(d.rounds?d.rounds+' ('+d.score+')':'—')+'</td><td>'+(d.parsed?'<span class="ok">✔ analizada · '+d.highlights+' highlights</span>':'<span class="am">pendiente</span>')+'</td><td style="text-align:right"><button class="del" data-n="'+encodeURIComponent(d.name)+'">Borrar</button></td></tr>').join('');
 const busy=j.job.running;$('#an').disabled=busy;$('#pub').disabled=busy;document.querySelectorAll('.del').forEach(b=>b.disabled=busy);return j}
$('#tb').onclick=async e=>{const b=e.target.closest('.del');if(!b)return;const n=decodeURIComponent(b.dataset.n);
 if(!confirm('¿Borrar "'+n+'" de tu PC? Se eliminará también del análisis la próxima vez que pulses "Analizar todas".'))return;
 try{await api('DELETE','/api/demos?name='+b.dataset.n);await load();if(confirm('Demo borrada. ¿Re-analizar ahora para quitarla del dashboard?'))analyze()}catch(x){alert(x.message)}};
function upload(f){return new Promise(ok=>{const row=document.createElement('div');row.className='up';row.innerHTML='<div>'+f.name.replace(/</g,'&lt;')+' <span class="mu">0%</span></div><div class="b"><i></i></div>';$('#ups').appendChild(row);
 const x=new XMLHttpRequest();x.open('PUT','/api/upload?name='+encodeURIComponent(f.name));x.setRequestHeader('X-Demo-Manager','1');
 x.upload.onprogress=e=>{const p=Math.round(e.loaded/e.total*100);row.querySelector('span').textContent=p+'%';row.querySelector('i').style.width=p+'%'};
 x.onload=()=>{let m='';try{m=JSON.parse(x.responseText).error||''}catch{}row.querySelector('span').innerHTML=x.status===200?'<span class="ok">✔ subida</span>':'<span style="color:var(--rd)">✖ '+(m||x.status)+'</span>';ok(x.status===200)};
 x.onerror=()=>{row.querySelector('span').textContent='✖ error de red';ok(false)};x.send(f)})}
async function handle(files){let any=false;for(const f of files){if(!/\\.dem(\\.zst|\\.gz)?$/i.test(f.name)){alert(f.name+': formato no válido');continue}any=await upload(f)||any}await load();if(any&&$('#auto').checked)analyze()}
const dz=$('#drop');dz.onclick=()=>$('#file').click();$('#file').onchange=e=>{handle([...e.target.files]);e.target.value=''};
['dragover','dragenter'].forEach(t=>dz.addEventListener(t,e=>{e.preventDefault();dz.classList.add('on')}));['dragleave','drop'].forEach(t=>dz.addEventListener(t,e=>{e.preventDefault();dz.classList.remove('on')}));
dz.addEventListener('drop',e=>handle([...e.dataTransfer.files]));
async function startJob(u){try{await api('POST',u);poll()}catch(x){alert(x.message)}}
const analyze=()=>startJob('/api/analyze');$('#an').onclick=analyze;$('#pub').onclick=()=>{if(confirm('Se cifrarán los datos en assets/radar.pack y se hará commit y push (las demos no se suben). ¿Continuar?'))startJob('/api/publish')};
async function poll(){const j=await api('GET','/api/job');$('#jobc').hidden=false;$('#jt').textContent=j.name?('Tarea: '+j.name):'Tarea';$('#js').textContent=j.running?'en curso…':(j.code===0?'✔ terminada':'✖ con errores');const l=$('#log');const bot=l.scrollTop+l.clientHeight>=l.scrollHeight-20;l.textContent=j.log;if(bot)l.scrollTop=l.scrollHeight;await load();if(j.running)setTimeout(poll,1000)}
load().then(j=>{if(j.job.running||j.job.name)poll()});
</script></body></html>`;
