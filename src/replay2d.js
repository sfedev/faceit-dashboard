/* ================= Reproductor táctico 2D ================= */
let PL=null;
const fmtT=s=>{s=Math.max(0,s);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')};
function closePlayer(){ if(!PL) return; cancelAnimationFrame(PL.raf); PL=null; const m=$('#modal'); m.classList.remove('open'); m.setAttribute('aria-hidden','true'); m.innerHTML=''; document.body.style.overflow=''; if(PL_OPENER){PL_OPENER.focus();PL_OPENER=null} }
let PL_OPENER=null;
function openPlayer(h,mapName,opener){
  const rp=h.replay; if(!rp||!rp.frames.length) return;
  PL_OPENER=opener||null;
  const map=mapName.replace('de_',''), m=$('#modal'), dur=Math.max(rp.dur,rp.frames[rp.frames.length-1][0],.5);
  const CONE='M0 0 L96 -50 A108 108 0 0 1 96 50 Z';
  // Humos y molotovs activos (radio real ≈144 u / ≈130 u) + icono de la bomba
  const mscale=(MAPS[map]||{}).s||5; let uts='';
  (rp.utils||[]).forEach((u,i)=>{ uts+=u.type==='smoke'
    ?'<circle id="u'+i+'" cx="'+u.x+'" cy="'+u.y+'" r="'+(144/mscale).toFixed(1)+'" fill="url(#gsmk)" stroke="rgba(0,229,255,.55)" stroke-width="2" opacity="0"/>'
    :'<circle id="u'+i+'" cx="'+u.x+'" cy="'+u.y+'" r="'+(130/mscale).toFixed(1)+'" fill="url(#gmol)" filter="url(#glow)" opacity="0"/>'; });
  uts+='<g id="bmb" class="bmb" style="opacity:0"><circle class="rg" r="12"/><rect x="-15" y="-9" width="30" height="18" rx="4" fill="#b91c1c" stroke="#fff" stroke-width="2"/><text y="5" text-anchor="middle" fill="#fff" font-size="12" font-weight="800" font-family="Consolas,monospace">C4</text></g>';
  let pls='';
  rp.players.forEach((p,i)=>{ const col=p.team==='CT'?'#00e5ff':'#ff5500';
    pls+='<g class="pg" id="pl'+i+'"><g class="rot">'+(p.me?'<path d="'+CONE+'" fill="rgba(255,255,255,.16)" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>':'<path d="M0 0 L26 0" stroke="'+col+'" stroke-width="3" stroke-linecap="round" opacity=".8"/>')+'</g>'+
      (p.me?'<circle r="17" fill="none" stroke="#fff" stroke-width="3"/>':'')+'<circle class="body" r="11" fill="'+col+'" stroke="#0b0d10" stroke-width="2.5"/>'+
      '<path class="x" d="M-7 -7L7 7M7 -7L-7 7" stroke="#0b0d10" stroke-width="3" stroke-linecap="round" opacity="0"/>'+
      (p.me?'<text y="-26" text-anchor="middle" fill="#fff" font-size="15" font-weight="800" font-family="Segoe UI,system-ui,sans-serif" stroke="#0b0d10" stroke-width="3" paint-order="stroke">'+p.name+'</text>':'')+'</g>'; });
  const ticks=rp.kills.map(k=>'<i class="'+(rp.players[k.a]&&rp.players[k.a].me?'me':'')+'" style="left:'+(k.t/dur*100)+'%" title="'+fmtT(k.t)+'"></i>').join('');
  m.innerHTML='<div class="mback" data-close></div><div class="mbox" role="dialog" aria-modal="true" aria-label="Reproductor táctico"><div class="mh"><div><span class="ty '+tyc(h.type)+'">'+h.type+'</span> <b class="mt">'+h.detail+'</b>'+
    '<span class="mu"> · '+cap(map)+' · ronda '+h.round+' · '+h.side+(SAMPLE?' · <span class="am">EJEMPLO</span>':'')+'</span></div><button class="btn" data-close aria-label="Cerrar">✕ CERRAR</button></div>'+
    '<div class="mbody"><div class="mmap"><svg id="pls" viewBox="0 0 1024 1024">'+SVG_DEFS+radarInner(map)+uts+'<polyline id="trail" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2.5" stroke-dasharray="2 5" stroke-linecap="round"/><g id="fx"></g>'+pls+'</svg><div class="feed" id="feed"></div></div>'+
    '<div class="ctl"><button class="btn pri" id="pp" aria-label="Play/Pause">❚❚</button><div class="scrub"><input type="range" id="sc" min="0" max="1000" value="0" aria-label="Progreso de la ronda"><div class="ticks">'+ticks+'</div></div>'+
    '<span class="mono mu" id="tm">00:00 / '+fmtT(dur)+'</span><div class="seg-ctl sp" id="spd"><button data-s="1" aria-pressed="true">1x</button><button data-s="2" aria-pressed="false">2x</button><span class="thumb"></span></div></div>'+
    '<div class="legend"><span class="cy">● CT</span> &nbsp;<span class="or">● T</span> &nbsp;<span style="color:#fff">◯ '+rp.players[0].name+'</span> &nbsp; <span class="mu">◌ humo · ◍ molotov · ▣ C4</span> <span class="kbd-hint">&nbsp;· Espacio = play/pausa · ←/→ = ±2 s · Esc = cerrar</span></div></div></div>';
  m.classList.add('open'); m.setAttribute('aria-hidden','false'); document.body.style.overflow='hidden';
  PL={rp,dur,t:0,playing:true,speed:1,last:performance.now(),raf:0,lastT:0,feedKey:'',pl:rp.players.map((_,i)=>$('#pl'+i)),meIdx:0,xy:[]};
  const sc=$('#sc'),pp=$('#pp'),tm=$('#tm'),fx=$('#fx'),trail=$('#trail'),feed=$('#feed');
  const thumb=()=>{const b=$('#spd'),on=b.querySelector('[aria-pressed=true]'),th=b.querySelector('.thumb');th.style.left=on.offsetLeft+'px';th.style.width=on.offsetWidth+'px'};
  const frameAt=t=>{ const F=rp.frames; let lo=0,hi=F.length-1; while(lo<hi){const mid=(lo+hi+1)>>1; if(F[mid][0]<=t) lo=mid; else hi=mid-1} return lo; };
  const lerpA=(a,b,k)=>{let d=((b-a+540)%360)-180;return a+d*k};
  const killT={}; rp.kills.forEach(k=>{ if(k.v>=0) killT[k.v]=k.t; });
  function spawnFx(k){
    if(k.a>=0&&k.ax!=null&&k.vx!=null){ const ln=document.createElementNS('http://www.w3.org/2000/svg','line'); ln.setAttribute('x1',k.ax);ln.setAttribute('y1',k.ay);ln.setAttribute('x2',k.vx);ln.setAttribute('y2',k.vy);ln.setAttribute('class','tr');
      ln.setAttribute('stroke',rp.players[k.a]&&rp.players[k.a].team==='CT'?'#00e5ff':'#ff5500'); ln.addEventListener('animationend',()=>ln.remove()); fx.appendChild(ln); }
    if(k.vx!=null){ const c=document.createElementNS('http://www.w3.org/2000/svg','circle'); c.setAttribute('cx',k.vx);c.setAttribute('cy',k.vy);c.setAttribute('class','fl'); c.addEventListener('animationend',()=>c.remove()); fx.appendChild(c); }
  }
  function render(){
    const t=PL.t, i0=frameAt(t), F=rp.frames, f0=F[i0], f1=F[Math.min(i0+1,F.length-1)], k=f1[0]>f0[0]?clamp((t-f0[0])/(f1[0]-f0[0])):0;
    rp.players.forEach((p,i)=>{
      const a=f0[1][i], b=f1[1][i]||a, g=PL.pl[i]; if(!a){g.style.opacity=0;return} g.style.opacity=1;
      const x=a[0]+(b[0]-a[0])*k, y=a[1]+(b[1]-a[1])*k, yaw=lerpA(a[2],b[2],k);
      const dead=killT[i]!==undefined?t>=killT[i]:a[3]===0; PL.xy[i]=[x,y];
      g.setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+')'); g.querySelector('.rot').setAttribute('transform','rotate('+(-yaw).toFixed(1)+')');
      g.classList.toggle('dead',dead); g.querySelector('.x').style.opacity=dead?1:0;
    });
    (rp.utils||[]).forEach((u,i)=>{ const el=document.getElementById('u'+i); if(!el) return; const a=t-u.t; el.setAttribute('opacity',(a<0||a>u.dur?0:Math.min(1,a/1.2,(u.dur-a)/1.5)).toFixed(2)); });
    { const bg=document.getElementById('bmb'), evs=(rp.bomb||[]).filter(b=>b.t<=t), last=evs[evs.length-1]; let bx=null,by=null,st='';
      if(last){ st=last.type; if(st==='pickup'){const q=PL.xy[last.p]; if(q){bx=q[0];by=q[1]}} else if(st==='defuse'){const pl=evs.filter(b=>b.type==='plant').pop(); if(pl){bx=pl.x;by=pl.y}} else {bx=last.x;by=last.y} }
      if(bg){ if(bx==null||by==null){bg.style.opacity=0} else {bg.style.opacity=1;bg.setAttribute('transform','translate('+(+bx).toFixed(1)+' '+(by-24).toFixed(1)+')');bg.setAttribute('class','bmb '+st)} } }
    const pts=[]; for(let j=0;j<=i0;j++){const q=F[j][1][0]; if(q) pts.push(q[0]+','+q[1])} trail.setAttribute('points',pts.join(' '));
    const feedHtml=rp.kills.filter(q=>q.t<=t&&t-q.t<5).map(q=>{const A=rp.players[q.a],V=rp.players[q.v]; const c=p=>p?(p.team==='CT'?'#00e5ff':'#ff5500'):'#8a93a3';
      return '<div><b style="color:'+c(A)+'">'+(A?A.name:'Mundo')+'</b> <span class="mu">▸ '+wn(q.w)+(q.hs?' ⊙':'')+' ▸</span> <b style="color:'+c(V)+'">'+(V?V.name:'?')+'</b></div>'}).join('');
    if(feedHtml!==PL.feedKey){feed.innerHTML=feedHtml;PL.feedKey=feedHtml}
    sc.value=Math.round(t/dur*1000); tm.textContent=fmtT(t)+' / '+fmtT(dur);
  }
  function loop(now){
    if(!PL) return;
    const dt=(now-PL.last)/1000; PL.last=now;
    if(PL.playing){ const prev=PL.t; PL.t=Math.min(dur,PL.t+dt*PL.speed);
      rp.kills.forEach(q=>{ if(q.t>prev&&q.t<=PL.t) spawnFx(q) });
      if(PL.t>=dur){PL.playing=false;pp.textContent='↻'} }
    render(); PL.raf=requestAnimationFrame(loop);
  }
  const toggle=()=>{ if(!PL.playing){ if(PL.t>=dur-.01){PL.t=0;fx.innerHTML=''} PL.playing=true;pp.textContent='❚❚';PL.last=performance.now() } else {PL.playing=false;pp.textContent='▶'} };
  const seek=t=>{PL.t=clamp(t,0,dur);fx.innerHTML='';if(PL.t<dur&&PL.playing===false&&pp.textContent==='↻')pp.textContent='▶'};
  pp.onclick=toggle;
  sc.oninput=()=>seek(sc.value/1000*dur);
  $('#spd').onclick=e=>{const b=e.target.closest('button'); if(!b) return; PL.speed=+b.dataset.s; $('#spd').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b)); thumb()};
  m.querySelectorAll('[data-close]').forEach(b=>b.onclick=closePlayer);
  PL.toggle=toggle; PL.seek=seek; thumb(); pp.focus();
  PL.raf=requestAnimationFrame(loop);
}
document.addEventListener('keydown',e=>{
  if(!PL) return;
  if(e.key==='Escape') closePlayer();
  else if(e.key===' '&&e.target.id!=='sc'&&e.target.id!=='pp'){e.preventDefault();PL.toggle()}
  else if(e.key==='ArrowRight'&&e.target.id!=='sc'){PL.seek(PL.t+2)}
  else if(e.key==='ArrowLeft'&&e.target.id!=='sc'){PL.seek(PL.t-2)}
});

