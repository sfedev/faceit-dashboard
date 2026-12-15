// Cifra dashboard.html con una contraseña (AES-256-GCM + PBKDF2) y genera _site/index.html.
// La página resultante pide la contraseña y se descifra en el navegador (WebCrypto): sin servidor y sin dependencias.
// Uso:  PAGE_PASSWORD=...  node encrypt-page.mjs        (en local la lee de .env si no está en el entorno)
import fs from 'fs';
import crypto from 'crypto';

const IT = 600000;
const SALT = crypto.createHash('sha256').update('faceit-dashboard-v1').digest().subarray(0, 16); // fija: permite "recordar" la clave entre builds
const env = fs.existsSync('.env') ? (fs.readFileSync('.env', 'utf8').match(/^PAGE_PASSWORD=(.+)$/m) || [])[1] : '';
const pw = (process.env.PAGE_PASSWORD || env || '').trim();
if (pw.length < 8) { console.error('Falta PAGE_PASSWORD (mínimo 8 caracteres): en .env o como secreto del repositorio.'); process.exit(1); }

const plain = fs.readFileSync('dashboard.html');
const key = crypto.pbkdf2Sync(pw, SALT, IT, 32, 'sha256');
const iv = crypto.randomBytes(12);
const c = crypto.createCipheriv('aes-256-gcm', key, iv);
const ct = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);   // WebCrypto espera ciphertext||tag

const page = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Acceso privado</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0d10;color:#e8eaee;font:15px/1.5 "Segoe UI",system-ui,sans-serif}
form{width:min(380px,92vw);background:#13171e;border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:26px;box-shadow:0 20px 50px -20px #000}
.eb{font:600 11px ui-monospace,Consolas,monospace;letter-spacing:.18em;text-transform:uppercase;color:#8a93a3}.eb b{color:#ff5500}
h1{font-size:22px;margin:6px 0 16px}input[type=password]{width:100%;padding:12px 13px;border-radius:9px;border:1px solid rgba(255,255,255,.14);background:#0b0d10;color:#fff;font:inherit}
input:focus{outline:2px solid #ff5500;outline-offset:1px}label{display:flex;gap:8px;align-items:center;margin:12px 0;color:#8a93a3;font-size:13px}
button{width:100%;padding:12px;border:0;border-radius:9px;background:#ff5500;color:#fff;font:700 13px ui-monospace,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}
button:disabled{opacity:.5}#err{color:#ff4d5e;font-size:13px;min-height:20px;margin-top:10px}
</style></head><body>
<form id="f"><span class="eb">acceso · <b>privado</b></span><h1>zHqdes · FACEIT</h1>
<input id="pw" type="password" placeholder="Contraseña" autocomplete="current-password" autofocus required>
<label><input id="rm" type="checkbox"> Recordar en este navegador</label><button id="go">Entrar</button><div id="err" role="alert"></div></form>
<script>
(()=>{const IT=${IT},SALT=${JSON.stringify(SALT.toString('base64'))},IV=${JSON.stringify(iv.toString('base64'))},CT=${JSON.stringify(ct.toString('base64'))};
const b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),$=s=>document.querySelector(s),LS='fd_key_v1';
async function derive(pw){const m=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:b(SALT),iterations:IT,hash:'SHA-256'},m,{name:'AES-GCM',length:256},true,['encrypt','decrypt'])}
async function open(key){const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b(IV)},key,b(CT));const html=new TextDecoder().decode(pt);document.open();document.write(html);document.close()}
addEventListener('load',async()=>{const k=localStorage.getItem(LS);if(k){try{await open(await crypto.subtle.importKey('raw',b(k),'AES-GCM',false,['decrypt']))}catch{localStorage.removeItem(LS)}}});
$('#f').onsubmit=async e=>{e.preventDefault();const go=$('#go');go.disabled=true;go.textContent='Descifrando…';$('#err').textContent='';
 try{const key=await derive($('#pw').value);if($('#rm').checked)localStorage.setItem(LS,btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('raw',key)))));await open(key)}
 catch{$('#err').textContent='Contraseña incorrecta.';go.disabled=false;go.textContent='Entrar'}};
})();
</script></body></html>`;
fs.mkdirSync('_site', { recursive: true });
fs.writeFileSync('_site/index.html', page);
fs.writeFileSync('_site/.nojekyll', '');
console.log(`_site/index.html cifrado (${(page.length / 1024).toFixed(0)} KB)`);
