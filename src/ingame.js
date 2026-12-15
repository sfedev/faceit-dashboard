/* ================= IN-GAME · Coach en tiempo real (solo lectura, 100% pasivo) =================
 * Recibe el estado de CS2 por SSE desde el servidor local (npm run serve → /api/gsi-stream). En dashboard.html estático o
 * GitHub Pages no hay servidor: la pestaña queda deshabilitada. Aquí no se envía nada al juego. */

/* ---------- Lógica pura (testeable) ---------- */
/** Dinero que cobra un equipo tras perder según su racha de derrotas consecutivas: 1400 → 1900 → 2400 → 2900 → 3400 */
/** Dinero por perder según la racha. Competitivo: 1400 +500 por rayita (tope 3400). Wingman: 2000 +300 por rayita (2 rayitas = 2600; tope de 4 rayitas = 3200, supuesto: mp_consecutive_loss_max por defecto) */
const lossBonus=(n,mode)=>mode==='scrimcomp2v2'?2000+300*Math.min(Math.max(n-1,0),4):n<=0?1400:Math.min(3400,1400+500*(n-1));
const PRICE={ak47:2700,galil:1800,galilar:1800,mac10:1050,tec9:500,sg556:3000,sg553:3000,m4a1_silencer:2900,m4a1:3100,famas:2050,aug:3300,mp9:1250,mp7:1500,mp5sd:1500,awp:4750,deagle:700,p250:300,fiveseven:500,cz75a:500,usp_silencer:0,glock:0,hkp2000:0,elite:300,ssg08:1700};
const POOL_SIDE={ T:['ak47','galil','sg553','awp','mac10','tec9','deagle','p250','cz75a','mp7'], CT:['m4a1_silencer','m4a1','famas','aug','awp','mp9','mp7','mp5sd','deagle','p250','fiveseven','cz75a'] };
const RIFLES=new Set(['ak47','galil','galilar','sg553','sg556','m4a1_silencer','m4a1','famas','aug','awp','ssg08']);
const WNAME={ak47:'AK-47',galil:'Galil AR',sg553:'SG 553',m4a1_silencer:'M4A1-S',m4a1:'M4A4',famas:'FAMAS',aug:'AUG',awp:'AWP',mac10:'MAC-10',mp9:'MP9',mp7:'MP7',mp5sd:'MP5-SD',tec9:'Tec-9',fiveseven:'Five-SeveN',deagle:'Desert Eagle',p250:'P250',cz75a:'CZ75-Auto',glock:'Glock-18',usp_silencer:'USP-S',hkp2000:'P2000'};
const wpn=w=>WNAME[w]||w;
/** Estado económico recomendado: pistol (rondas 1 y 13), eco / force / full según el dinero y el bando */
/** Rondas de pistolas: 1 y 13 en competitivo (MR12); 1 y 9 en Wingman (MR8, modo scrimcomp2v2) */
const isWingman=m=>m==='scrimcomp2v2';
const isPistolRound=(roundNo,mode)=>roundNo===1||roundNo===(isWingman(mode)?9:13);
function econState(money,roundNo,side,mode){
  if(isPistolRound(roundNo,mode)) return 'pistol';
  const full=side==='CT'?4500:4000;
  return money>=full?'full':money>=2000?'force':'eco';
}
/** Rendimiento real con cada arma desde tus demos: kills, HS y muertes (arma equipada al morir) */
function weaponPerf(demos,side){
  const W={};
  (demos||[]).forEach(d=>{
    (d.kills||[]).forEach(k=>{ if(side&&k.side&&k.side!==side) return; const w=W[k.weapon]||(W[k.weapon]={k:0,hs:0,d:0}); w.k++; if(k.hs) w.hs++; });
    (d.deaths||[]).forEach(e=>{ if(!e.myWeapon||(side&&e.side&&e.side!==side)) return; const w=W[e.myWeapon]||(W[e.myWeapon]={k:0,hs:0,d:0}); w.d++; });
  });
  return W;
}
/** Puntuación con prior (2 kills / 2 muertes) para no fiarse de muestras diminutas: K/D suavizado × (0,5 + HS%) */
const wScore=(w,bonus)=>{ w=w||{k:0,hs:0,d:0}; return (w.k+2*(1+bonus))/(w.d+2)*(.5+(w.k?w.hs/w.k:.4)); };
/** Límites de granadas en CS2: 4 en total; flash hasta 2; humo, HE y molotov/incendiaria hasta 1 de cada una */
const UTIL_MAX=4, UTIL_CAP={flash:2,smoke:1,he:1,molo:1};
/** Plan de compra concreto con tu dinero: arma (según tu rendimiento real), chaleco y SOLO la utilidad que cabe (lo que ya llevas cuenta) */
function planBuy({money,side,roundNo,mode,weapons=[],demos=[],armor:arm=0,helmet=false,defuse=false}){
  const state=econState(money,roundNo,side,mode), perf=weaponPerf(demos,side), items=[], notes=[];
  let left=money; const buy=(name,cost,why)=>{ if(cost<=left){ left-=cost; items.push({name,cost,why}); return true; } return false; };
  const hasRifle=weapons.some(w=>RIFLES.has(w.name));
  const cnt=n=>{ const w=weapons.find(x=>x.name===n); return w?1+(w.reserve||0):0; };
  const own={flash:cnt('flashbang'),smoke:cnt('smokegrenade'),he:cnt('hegrenade'),molo:cnt('molotov')+cnt('incgrenade')};
  const have=own.flash+own.smoke+own.he+own.molo;                       // utilidad que ya llevas (también la que sobró de la ronda anterior)
  let slots=Math.max(0,UTIL_MAX-have); const bought={flash:0,smoke:0,he:0,molo:0};
  const grenade=(k,name,cost)=>{ if(slots<=0||own[k]+bought[k]>=UTIL_CAP[k]) return false; if(!buy(name,cost)) return false; bought[k]++; slots--; return true; };
  const armor=()=>{ if(arm>=70&&helmet) return; if(arm>=70){ buy('Casco',350); return; } if(!buy('Chaleco + casco',1000)) buy('Chaleco',650); };
  const kit=()=>{ if(side==='CT'&&!defuse) buy('Kit de defusa',400); };
  const util=(lim)=>{ [['flash','Flash',200],['smoke','Humo',300],['flash','Flash',200],['molo',side==='CT'?'Incendiaria':'Molotov',side==='CT'?500:400],['he','Granada HE',300]].slice(0,lim||5).forEach(([k,n,c])=>grenade(k,n,c)); };
  const carried={primary:(weapons.find(w=>RIFLES.has(w.name)||w.type==='Rifle'||w.type==='Machine Gun'||w.type==='SniperRifle'||w.type==='Submachine Gun')||{}).name||null,armor:arm,helmet,defuse,...own,utilHave:have,utilMax:UTIL_MAX,slots:Math.max(0,UTIL_MAX-have)};
  const out=eq=>({state:eq?'equipped':state,items,left,notes,perf,carried,equipped:eq,slotsLeft:slots});
  if(state==='eco'&&!hasRifle){ notes.push('Guarda el dinero: así tienes full buy la próxima ronda.'); grenade('flash','Flash',200); return out(false); }
  if(state==='pistol'){ armor(); kit(); util(2); return out(false); }
  if(!hasRifle){
    const reserve=state==='full'?1000:650, cands=POOL_SIDE[side==='CT'?'CT':'T'].filter(w=>PRICE[w]+reserve<=money&&(state!=='full'||(RIFLES.has(w)&&(w!=='awp'||(perf.awp&&perf.awp.k>=5)))));   // full buy: siempre rifle (AWP solo si la usas)
    const pref={galil:.25,famas:.25,ak47:.3,m4a1_silencer:.3,m4a1:.15,awp:-.4};      // prior suave: rifles de equipo por encima del azar
    const best=cands.map(w=>({w,s:wScore(perf[w],pref[w]||0)})).sort((a,b)=>b.s-a.s)[0];
    if(best){ const p=perf[best.w]; buy(wpn(best.w),PRICE[best.w],p&&p.k+p.d?p.k+'K / '+p.d+'M con ella':''); if(p&&p.k+p.d<6) notes.push('Pocos duelos tuyos con '+wpn(best.w)+': recomendación orientativa.'); }
  }
  armor(); kit(); util();
  if(slots<=0&&have>0) notes.push('Utilidad al máximo (4/4).');
  if(!items.length&&!notes.length) notes.push('Equipo completo: no te falta nada.');
  return out(hasRifle);
}
/** Errores recurrentes propios (de tus demos) para recordártelos en este mapa */
function mistakeReminders(demos,map){
  const ds=(demos||[]).filter(d=>!map||String(d.map).replace(/^de_/,'')===map), use=ds.length?ds:(demos||[]), out=[];
  const R=use.flatMap(d=>d.roundsDetail||[]).filter(r=>r.died&&r.err); if(R.length<4) return out;
  const p=k=>R.filter(r=>r.err[k]).length/R.length;
  if(p('unusedUtil')>=.25) out.push(`${Math.round(p('unusedUtil')*100)}% de tus muertes con humo o flash sin gastar: úsalas antes de entrar a un duelo.`);
  if(p('overpeek')>=.15) out.push(`${Math.round(p('overpeek')*100)}% de tus muertes son over-peek sin apoyo: tras una kill, reposiciona o espera al compañero.`);
  if(p('noFire')>=.15) out.push(`${Math.round(p('noFire')*100)}% de tus muertes sin haber disparado: pre-apunta el ángulo y no corras con el cuchillo/arma baja.`);
  return out;
}
/** Lo que llevas encima ahora mismo (armas, chaleco, kit y utilidad con su contador N/4), leído de GSI */
function carriedHtml(c,weapons){
  const guns=(weapons||[]).filter(w=>w.type&&!/Knife|Grenade|C4|Equipment|StackableItem/.test(w.type)).map(w=>wpn(w.name));
  const g=[['Flash',c.flash],['Humo',c.smoke],['HE',c.he],['Molotov',c.molo]].filter(x=>x[1]);
  return '<div class="ig-chips">'+(guns.length?guns.map(x=>'<span class="ig-chip gun">'+esc(x)+'</span>').join(''):'')+
    '<span class="ig-chip">Chaleco '+(c.armor||0)+(c.helmet?' + casco':'')+'</span>'+(c.defuse?'<span class="ig-chip">Kit</span>':'')+'</div>'+
    '<div class="ig-chips ig-util"><span class="ig-uc '+(c.utilHave>=c.utilMax?'full':'')+'">Utilidad <b>'+c.utilHave+'/'+c.utilMax+'</b></span>'+(g.length?g.map(([n,k])=>'<span class="ig-chip">'+n+(k>1?' ×'+k:'')+'</span>').join(''):'<span class="ig-chip mu">ninguna</span>')+'</div>';
}
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- Estado y conexión ---------- */
const IG={snap:null,es:null,seen:false,lobby:null,lobbyAt:0,lobbyMap:null,t0:0,tick:0,local:false};
function initInGame(){
  IG.local=/^https?:$/.test(location.protocol)&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const tab=$('#igtab'); if(!tab) return;
  tab.addEventListener('click',()=>{ if(tab.getAttribute('aria-disabled')==='true') return; setView(!document.body.classList.contains('ig-on')); });
  $('#igsim')&&$('#igsim').addEventListener('click',()=>simulate('force'));
  $('#ingame').addEventListener('click',e=>{ const b=e.target.closest('[data-ig]'); if(!b) return; if(b.dataset.ig==='back') setView(false); else if(b.dataset.ig==='stop') simulate('stop'); else simulate(b.dataset.ig); });
  paintTab(); renderIG();
  if(!IG.local||!window.EventSource) return;              // estático / Pages: sin servidor local, pestaña deshabilitada
  $('#igsim').hidden=false;
  const open=()=>{ IG.es=new EventSource('/api/gsi-stream'); IG.es.onmessage=e=>onSnap(JSON.parse(e.data)); IG.es.onerror=()=>{ onSnap(null); }; };
  open();
  setInterval(()=>{ if(IG.snap&&IG.snap.active&&Date.now()-IG.rx>12000) onSnap({...IG.snap,active:false}); },2000);   // sin pulso → inactiva
}
function simulate(what){
  fetch('/api/gsi/simulate',{method:'POST',headers:{'Content-Type':'application/json','X-Demo-Manager':'1'},body:JSON.stringify(what==='stop'?{action:'stop'}:{scenario:what})}).catch(()=>{});
}
function setView(on){ document.body.classList.toggle('ig-on',on); const t=$('#igtab'); t&&t.setAttribute('aria-pressed',on); if(on) renderIG(); window.scrollTo(0,0); }
function onSnap(s){
  const was=!!(IG.snap&&IG.snap.active); IG.snap=s; IG.rx=Date.now();
  const on=!!(s&&s.active);
  if(on&&!was){ IG.lobby=null; IG.lobbyAt=0; setView(true); }       // al entrar en partida: abre la vista sola (se puede volver al histórico)
  if(!on&&document.body.classList.contains('ig-on')) setView(false);
  paintTab(); if(document.body.classList.contains('ig-on')) renderIG();
  if(on) maybeLobby(s.state);
}
function paintTab(){
  const t=$('#igtab'); if(!t) return; const s=IG.snap, on=!!(s&&s.active);
  t.setAttribute('aria-disabled',on?'false':'true'); t.classList.toggle('off',!on); t.classList.toggle('live',on);
  t.title=on?'Coach en tiempo real':IG.local?'Se activa solo al entrar en una partida de CS2':'Solo con el servidor local: npm run serve';
  t.innerHTML=on?'<span>IN-GAME</span><em><i class="dot"></i>LIVE · '+esc(String(s.state.map||'').toUpperCase())+'</em>':'<span>IN-GAME</span><em>SIN PARTIDA</em>';
}
function maybeLobby(v){
  if(v&&v.mode&&v.mode!=='competitive'){ IG.lobby={live:false,error:'La ficha del lobby solo aplica a partidas de FACEIT (competitivo); '+(isWingman(v.mode)?'Wingman':'este modo')+' no es una sala FACEIT.'}; return; }
  if(!v||!v.map||(Date.now()-IG.lobbyAt<30000&&IG.lobbyMap===v.map&&IG.lobby&&IG.lobby.live)||(Date.now()-IG.lobbyAt<60000&&IG.lobbyMap===v.map)) return;
  IG.lobbyAt=Date.now(); IG.lobbyMap=v.map;
  fetch('/api/lobby?map='+encodeURIComponent(v.map)).then(r=>r.json()).then(j=>{ IG.lobby=j; if(document.body.classList.contains('ig-on')) renderIG(); }).catch(()=>{});
}

/* ---------- Render ---------- */
const PH={freezetime:'FREEZETIME',live:'LIVE',over:'OVER'};
function renderIG(){
  const el=$('#ingame'); if(!el) return; const s=IG.snap, v=s&&s.state;
  if(!s||!s.active||!v){
    el.innerHTML='<div class="glass ig-empty"><div class="eyebrow">in-game · <b>coach en tiempo real</b></div><h2>Sin partida en curso</h2><p>Esta vista se activa sola cuando CS2 entra en <b>warmup</b> o <b>live</b>. Necesita el servidor local (<span class="mono">npm run serve</span>) y la integración instalada (<span class="mono">npm run setup-gsi</span>).</p>'+
      (IG.local?'<div class="ig-sim"><span class="mu">Probar sin abrir CS2:</span><button data-ig="wingman">Wingman</button><button data-ig="force">Forzada</button><button data-ig="eco">Eco</button><button data-ig="full">Full buy</button></div>':'')+'</div>'; return; }
  const me=v.me, side=me&&me.side, rnd=v.roundNo||0, ph=v.round.phase, wm=isWingman(v.mode), rival=side==='CT'?'t':'ct';
  // ---- 1) cabecera: una sola línea ----
  const head='<div class="glass ig-head"><button class="igback" data-ig="back">← Histórico</button>'+
    '<div class="ig-map">'+esc(String(v.map).toUpperCase())+(wm?' <small>WINGMAN</small>':'')+'</div>'+
    '<div class="ig-score"><span class="cy">CT <b>'+v.score.ct+'</b></span><i>:</i><span class="or"><b>'+v.score.t+'</b> T</span></div>'+
    '<div class="ig-kv"><span>RONDA</span><b>'+rnd+'</b></div><div class="ig-kv"><span>FASE</span><b class="ig-ph ph-'+esc(ph)+'">'+esc(PH[ph]||String(v.mapPhase||'').toUpperCase())+'</b></div>'+
    (me?'<div class="ig-kv"><span>K / D / A</span><b>'+me.k+' / '+me.d+' / '+me.a+'</b></div><div class="ig-kv"><span>DINERO</span><b class="gn">$'+(me.money??'—')+'</b></div>':'')+
    (s.sim?'<span class="tag" style="color:var(--am)">SIM</span><button class="igback" data-ig="stop">Detener</button>':'')+'</div>';
  // ---- 2) compra (izquierda) ----
  let buy='<div class="glass ig-buy"><div class="mu">Sin datos de tu jugador (¿espectador?).</div></div>', rivalBox='';
  if(me&&side){
    const money=me.money||0, rl=v.losses[rival], on=ph==='freezetime';
    const P=planBuy({money,side,roundNo:rnd,mode:v.mode,weapons:me.weapons,armor:me.armorN||0,helmet:me.helmet,defuse:me.defuse,demos:(D.demos&&D.demos.demos)||[]});
    const label={equipped:'EQUIPADO',pistol:'PISTOL',eco:'ECO',force:'FORCE BUY',full:'FULL BUY'}[P.state], col={equipped:'#22c55e',pistol:'var(--cy)',eco:'var(--mu)',force:'var(--am)',full:'#22c55e'}[P.state];
    const total=P.items.reduce((a,i)=>a+i.cost,0);
    buy='<div class="glass ig-buy'+(on?' on':'')+'"><div class="ig-bh"><div><div class="eyebrow">compra recomendada'+(on?'':' · fuera de freezetime')+'</div><div class="ig-state" style="color:'+col+'">'+label+'</div></div><div class="ig-money"><span>PRESUPUESTO</span><b>$'+money+'</b></div></div>'+
      '<div class="ig-sec"><div class="eyebrow">llevas</div>'+carriedHtml(P.carried,me.weapons)+'</div>'+
      '<div class="ig-sec"><div class="eyebrow">'+(P.equipped?'te falta':'comprar')+'</div>'+
      (P.items.length?'<ul class="ig-items">'+P.items.map(i=>'<li><b>'+esc(i.name)+'</b><span>$'+i.cost+'</span>'+(i.why?'<small>'+esc(i.why)+'</small>':'')+'</li>').join('')+'</ul><div class="ig-tot"><span>Total <b>$'+total+'</b></span><span>Sobran <b>$'+P.left+'</b></span></div>':'<div class="ig-none">Nada que comprar</div>')+
      (P.notes.length?'<div class="ig-note">'+esc(P.notes[0])+'</div>':'')+'</div></div>';
    const guar=lossBonus(rl,v.mode), nextG=lossBonus(rl+1,v.mode);
    rivalBox='<div class="glass ig-rival"><div class="eyebrow">economía rival ('+rival.toUpperCase()+')</div><div class="ig-rv"><b>$'+guar+'</b><span>mínimo por ronda perdida</span></div><div class="ig-rs">Racha: '+rl+' derrota'+(rl===1?'':'s')+' · si pierden otra: <b>$'+nextG+'</b></div></div>';
  }
  // ---- 3) bomba (derecha) ----
  const planted=v.round.bomb==='planted';
  const bomb='<div class="glass ig-bomb'+(planted?' on':'')+'"><div class="ig-bt"><span class="eyebrow">bomba C4</span><span class="tag">'+(planted?'<b>PLANTADA</b>':v.round.bomb==='exploded'?'explotó':v.round.bomb==='defused'?'defusada':'sin plantar')+'</span></div>'+
    (planted?'<div class="ig-btime" id="igbt">40.0</div><div class="ig-bar"><i id="igbf"></i><span class="mk" style="left:75%"><b>10 s</b> sin kit</span><span class="mk" style="left:87.5%"><b>5 s</b> con kit</span></div><div class="ig-bmsg" id="igbm"></div>':'<div class="ig-wait">—</div><div class="mu" style="text-align:center;font-size:12px">Barra de 40 s al plantar<br>marcas a 10 s (sin kit) y 5 s (con kit)</div>')+'</div>';
  // ---- 4) lobby (compacto) y recordatorio ----
  const L=IG.lobby, rem=mistakeReminders((D.demos&&D.demos.demos)||[],v.map).slice(0,2);
  const col2=(list,title,cls,mode)=>{
    if(!list||!list.length) return '';
    const rows=[...list].sort((a,b)=>(b.kd||0)-(a.kd||0)).map((p,i)=>'<tr><td>'+esc(p.nick)+(mode==='rival'&&i===0?' <span class="tag" style="color:var(--or)">TOP K/D</span>':'')+'</td><td>'+(p.level??'—')+'</td><td>'+(p.kd!=null?f(p.kd,2):'—')+'</td><td>'+(p.mapWr!=null?Math.round(p.mapWr)+'%':'—')+'</td></tr>').join('');
    return '<div class="glass"><div class="card-h"><h2 class="'+cls+'">'+title+'</h2></div><div class="ztb"><table><tr><th>Jugador</th><th>Nv</th><th>K/D</th><th>WR '+esc(v.map)+'</th></tr>'+rows+'</table></div></div>'; };
  const lob=(L&&L.live)?'<div class="ig-lobby">'+col2(L.mates,'Tu equipo','cy','mate')+col2(L.rivals,'Equipo rival','or','rival')+'</div>':'';
  const tips=rem.length?'<div class="glass ig-rem"><div class="eyebrow">recuerda en '+esc(v.map)+'</div>'+rem.map(r=>'<div>• '+esc(r)+'</div>').join('')+'</div>':'';
  el.innerHTML=head+'<div class="ig-main'+(planted?' bombon':'')+'">'+buy+'<div class="ig-side">'+bomb+rivalBox+'</div></div>'+lob+tips;
  // Fin de la bomba = cuenta atrás del propio juego (re-sincronizada en cada pulso) menos un margen de seguridad por el retraso GSI (~0,3 s)
  IG.t0=planted?performance.now()+((v.bombRemaining!=null?v.bombRemaining:40-(v.bombElapsed||0))-0.3)*1000:0;
  clearInterval(IG.tick); if(planted){ IG.tick=setInterval(bombTick,100); bombTick(); }
}
function bombTick(){
  const bt=$('#igbt'); if(!bt){ clearInterval(IG.tick); return; }
  const rem=Math.max(0,(IG.t0-performance.now())/1000), kit=IG.snap&&IG.snap.state&&IG.snap.state.me&&IG.snap.state.me.defuse;
  bt.textContent=rem.toFixed(1); $('#igbf').style.width=(100-rem/40*100)+'%';
  const m=$('#igbm'); m.textContent=rem<=0?'BOOM':rem>10?'Defusa posible sin kit':rem>5?(kit?'Defusa YA: llevas kit':'Solo con kit'):'Demasiado tarde'+(kit?' (ni con kit)':'');
  m.className='ig-bmsg '+(rem>10?'ok':rem>5?'mid':'late'); bt.className='ig-btime '+(rem>10?'ok':rem>5?'mid':'late');
}
