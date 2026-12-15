import fs from 'fs';
// La clave sale de la variable de entorno (GitHub Actions) o, en local, de .env
const key = (process.env.FACEIT_API_KEY || (fs.existsSync('.env') ? (fs.readFileSync('.env','utf8').match(/FACEIT_API_KEY=(.+)/)||[])[1] : '') || '').trim();
if (!key) { console.error('Falta FACEIT_API_KEY (en .env o como variable de entorno).'); process.exit(1); }
const H = {Authorization:`Bearer ${key}`};
const get = async u => { const r = await fetch('https://open.faceit.com/data/v4'+u,{headers:H}); if(!r.ok) throw new Error(r.status+' '+u); return r.json(); };
const pid='92bfc5f7-cc64-4677-a0ac-9e4c043c90e3';
const player = await get('/players?nickname=zHqdes');
const stats = await get(`/players/${pid}/stats/cs2`);
let items=[];
for(let off=0;off<400;off+=100){
  const h = await get(`/players/${pid}/games/cs2/stats?limit=100&offset=${off}`);
  items.push(...h.items); if(h.items.length<100) break;
}
let hist=[]; try{ hist=(await get(`/players/${pid}/history?game=cs2&limit=100`)).items }catch(e){}
fs.writeFileSync('data/raw.json',JSON.stringify({player,stats,matches:items.map(i=>i.stats),history:hist},null,1));
console.log('matches',items.length,'history',hist.length);
console.log(JSON.stringify(items[0]?.stats));
