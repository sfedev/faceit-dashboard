/* ================= Hero ================= */
function lvlColor(l){ return l>=10?'#ff3b3b':l>=8?'#ff5500':l>=4?'#eab308':l>=2?'#4ade80':'#cfd3da'; }
function renderHero(){
  const col=lvlColor(D.level), R=42; let segs='';
  for(let i=0;i<10;i++){ const a0=-90+i*36+3, a1=a0+30, r=a=>[48+R*Math.cos(a*Math.PI/180),48+R*Math.sin(a*Math.PI/180)];
    const [x0,y0]=r(a0),[x1,y1]=r(a1);
    segs+='<path class="seg" d="M'+x0+' '+y0+' A'+R+' '+R+' 0 0 1 '+x1+' '+y1+'" stroke="'+(i<D.level?col:'rgba(255,255,255,.1)')+'"/>'; }
  const last10=M.slice(-10); let st=0; const lastRes=M[M.length-1].win; for(let i=M.length-1;i>=0&&M[i].win===lastRes;i--) st++;
  $('#hero').innerHTML =
   '<div class="lvl"><svg viewBox="0 0 96 96">'+segs+'</svg><div class="n" style="color:'+col+'">'+D.level+'</div></div>'+
   '<div><div class="eyebrow">FACEIT <b>CS2</b> · EU · ES</div><h1 style="margin-top:10px">'+D.nick.slice(0,1)+'<span>'+D.nick.slice(1)+'</span></h1>'+
   '<div class="meta"><span class="tag">NIVEL <b>'+D.level+'</b></span><span class="tag">PARTIDAS <b>'+M.length+'</b></span><span class="tag">MEJOR RACHA <b>'+L['Longest Win Streak']+'</b></span></div>'+
   '<div class="streak"><span class="eyebrow">Racha actual · <b class="'+(lastRes?'cy':'rd')+'">'+st+(lastRes?'W':'L')+'</b></span><div class="pills">'+
   last10.map((m,i)=>'<span class="pill '+(m.win?'w':'l')+'" style="animation-delay:'+(i*70+250)+'ms" title="'+m.map+' '+m.k+'/'+m.d+'">'+(m.win?'W':'L')+'</span>').join('')+'</div></div></div>'+
   '<div class="hero-r"><div class="igwrap"><button class="igtab off" id="igtab" aria-disabled="true"><span>IN-GAME</span><em>SIN PARTIDA</em></button><button class="igsim" id="igsim" title="Simular una partida (solo servidor local)" hidden>SIM</button></div><div class="elo"><span class="eyebrow">ELO</span><b>'+N(D.elo)+'</b></div>'+
   '<div class="seg-ctl" id="filter" role="group" aria-label="Filtro de partidas">'+
   [[20,'ÚLTIMAS 20'],[50,'ÚLTIMAS 50'],['all','TODO']].map(([v,l])=>'<button data-f="'+v+'" aria-pressed="'+(FILTER===v)+'">'+l+'</button>').join('')+'<span class="thumb"></span></div></div>';
  $('#filter').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; FILTER=b.dataset.f==='all'?'all':+b.dataset.f; syncFilter(); renderData(); });
  syncFilter(true);
}
function syncFilter(){
  const bar=$('#filter'); if(!bar) return;
  bar.querySelectorAll('button').forEach(b=>{ const on=(b.dataset.f==='all'?'all':+b.dataset.f)===FILTER; b.setAttribute('aria-pressed',on); if(on){ const th=bar.querySelector('.thumb'); th.style.left=b.offsetLeft+'px'; th.style.width=b.offsetWidth+'px'; } });
}

/* ================= KPIs + sparklines ================= */
function spark(vals,color,id){
  const w=200,h=38,mn=Math.min(...vals),mx=Math.max(...vals),pd=(mx-mn)*.1||1,lo=mn-pd,hi=mx+pd;
  const pts=vals.map((v,i)=>[(w*i/Math.max(1,vals.length-1)).toFixed(1),(h-(h*(v-lo)/(hi-lo))).toFixed(1)]);
  const d='M'+pts.map(p=>p.join(',')).join('L');
  return '<svg viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none"><defs><linearGradient id="sg'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+color+'" stop-opacity=".35"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs>'+
   '<path class="area" d="'+d+'L'+w+','+h+'L0,'+h+'Z" fill="url(#sg'+id+')"/><path class="line" pathLength="1" d="'+d+'" stroke="'+color+'" style="stroke-width:1.8" vector-effect="non-scaling-stroke"/></svg>';
}
function renderKPIs(){
  const ms=sub(), {cur,prev,lab}=compare();
  const defs=[
    {k:'Win rate',fn:x=>x.win*100,p:0,suf:'%',col:'#00e5ff',dp:0},
    {k:'K/D',fn:x=>x.kd,p:2,suf:'',col:'#ff5500',dp:2},
    {k:'ADR',fn:x=>x.adr,p:1,suf:'',col:'#eab308',dp:1},
    {k:'Headshot %',fn:x=>x.hs,p:0,suf:'%',col:'#00e5ff',dp:0}
  ];
  $('#kpis').innerHTML=defs.map((d,i)=>{
    const v=avg(ms.map(d.fn)), dv=prev.length?avg(cur.map(d.fn))-avg(prev.map(d.fn)):null;
    const cls=dv===null||Math.abs(dv)<Math.pow(10,-d.dp)/2?'eq':dv>0?'up':'dn', arr=cls==='up'?'▲':cls==='dn'?'▼':'■';
    return '<div class="glass kpi rv"><div class="lab">'+d.k+'</div><div class="val">'+N(v,d.p,d.suf)+'</div>'+
      (dv===null?'':'<div class="delta '+cls+'"><i>'+arr+'</i>'+(cls==='eq'?'±0':(dv>0?'+':'')+f(dv,d.dp))+(d.suf==='%'?' pp':'')+' <em>'+lab+'</em></div>')+
      '</div>';
  }).join('');
  reveal($('#kpis')); numbers($('#kpis'));
}

/* ================= Interactive line charts ================= */
function chart(el,ms,vals,o){
  const W=600,H=215,pl=40,pr=12,pt=14,pb=24,n=vals.length;
  let lo=Math.min(...vals),hi=Math.max(...vals); const pd=(hi-lo)*.18||1; lo-=pd; hi+=pd;
  const X=i=>pl+(W-pl-pr)*(n<2?.5:i/(n-1)), Y=v=>pt+(H-pt-pb)*(1-(v-lo)/(hi-lo));
  const pts=vals.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)), d='M'+pts.join('L');
  let g='';
  for(let i=0;i<=4;i++){ const v=lo+(hi-lo)*i/4,y=Y(v); g+='<line class="grid-l" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y+'" y2="'+y+'"/><text class="axis-t" x="'+(pl-7)+'" y="'+(y+3)+'" text-anchor="end">'+f(v,o.dp)+'</text>'; }
  const ra=avg(vals), ry=Y(ra);
  el.innerHTML='<div class="cwrap"><svg viewBox="0 0 '+W+' '+H+'"><defs><linearGradient id="cg'+o.id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+o.col+'" stop-opacity=".3"/><stop offset="1" stop-color="'+o.col+'" stop-opacity="0"/></linearGradient></defs>'+g+
   '<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+ry+'" y2="'+ry+'" stroke="'+o.col+'" stroke-opacity=".35" stroke-dasharray="3 5"/>'+
   '<path class="area" d="'+d+'L'+X(n-1)+','+(H-pb)+'L'+X(0)+','+(H-pb)+'Z" fill="url(#cg'+o.id+')"/>'+
   '<path class="line" pathLength="1" d="'+d+'" stroke="'+o.col+'"/>'+
   '<text class="axis-t" x="'+pl+'" y="'+(H-6)+'">'+dateS(ms[0].t)+'</text><text class="axis-t" x="'+(W-pr)+'" y="'+(H-6)+'" text-anchor="end">'+dateS(ms[n-1].t)+'</text>'+
   '<g class="xhair"><line class="xl" y1="'+pt+'" y2="'+(H-pb)+'" stroke="rgba(255,255,255,.35)" stroke-dasharray="2 3"/><circle class="xc" r="5" fill="'+o.col+'" stroke="#0b0d10" stroke-width="2"/></g></svg>'+
   '<div class="tip"></div></div>';
  const wrap=el.querySelector('.cwrap'),svg=wrap.querySelector('svg'),xl=svg.querySelector('.xl'),xc=svg.querySelector('.xc'),tip=wrap.querySelector('.tip');
  wrap.addEventListener('pointermove',e=>{
    const r=svg.getBoundingClientRect(), xv=(e.clientX-r.left)/r.width*W;
    const i=clamp(Math.round((xv-pl)/(W-pl-pr)*(n-1)),0,n-1), m=ms[i], x=X(i), y=Y(vals[i]);
    xl.setAttribute('x1',x); xl.setAttribute('x2',x); xc.setAttribute('cx',x); xc.setAttribute('cy',y);
    tip.innerHTML='<div class="t1"><span>'+dateS(m.t).toUpperCase()+'</span><span>'+m.map.toUpperCase()+'</span></div>'+
      '<div class="t2"><span class="res '+(m.win?'w':'l')+'">'+(m.win?'W':'L')+'</span><span>'+m.score+'</span></div>'+
      '<div class="row"><span>K/D/A</span><b>'+m.k+'/'+m.d+'/'+m.a+'</b></div><div class="row"><span>K/D · ADR</span><b>'+f(m.kd)+' · '+f(m.adr,0)+'</b></div>'+
      '<div class="row"><span>'+o.name+'</span><b style="color:'+o.col+'">'+f(vals[i],o.dp)+o.suf+'</b></div>';
    const px=x/W*r.width, tw=tip.offsetWidth; tip.style.transform='translate('+(px>r.width*.6?px-tw-14:px+14)+'px,'+clamp(y/H*r.height-30,0,r.height-90)+'px)';
  });
}
function renderCharts(){
  const ms=sub(), cut=ms.length, kd=roll(M.map(x=>x.kd),10).slice(-cut), adr=roll(M.map(x=>x.adr),10).slice(-cut), wr=roll(M.map(x=>x.win*100),20).slice(-cut);
  $('#charts').innerHTML=['K/D · media 10','ADR · media 10','Win rate · media 20'].map((t,i)=>'<div class="glass rv"><div class="card-h"><h2>'+t+'</h2></div><div id="ch'+i+'"></div></div>').join('');
  chart($('#ch0'),ms,kd,{id:0,col:'#ff5500',dp:2,suf:'',name:'K/D (m10)'});
  chart($('#ch1'),ms,adr,{id:1,col:'#eab308',dp:1,suf:'',name:'ADR (m10)'});
  chart($('#ch2'),ms,wr,{id:2,col:'#00e5ff',dp:0,suf:'%',name:'WR (m20)'});
  reveal($('#charts'));
}

/* ================= Radar de rol ================= */
function roleScores(ms){
  const rounds=ms.reduce((s,m)=>s+m.rounds,0)||1, surv=1-ms.reduce((s,m)=>s+m.d,0)/rounds;
  return [
    {n:'Aim',v:(scale(avg(ms.map(m=>m.hs)),30,65)+scale(avg(ms.map(m=>m.kd)),.7,1.7))/2,s:'HS% '+f(avg(ms.map(m=>m.hs)),0)+' · K/D '+f(avg(ms.map(m=>m.kd)))},
    {n:'Impacto',v:(scale(avg(ms.map(m=>m.adr)),50,110)+scale(+L['Entry Success Rate'],.3,.7))/2,s:'ADR '+f(avg(ms.map(m=>m.adr)),0)+' · entry '+f(L['Entry Success Rate']*100,0)+'%'},
    {n:'Supervivencia',v:scale(surv,.2,.45),s:'sobrevives '+f(surv*100,0)+'% de rondas'},
    {n:'Utilidad',v:(scale(+L['Flash Success Rate'],.2,.6)+scale(+L['Utility Damage per Round'],0,12))/2,s:'flash '+f(L['Flash Success Rate']*100,0)+'% · '+f(L['Utility Damage per Round'],1)+' dmg/ronda'},
    {n:'Clutch',v:(scale(+L['1v1 Win Rate'],.2,.6)+scale(+L['1v2 Win Rate'],.05,.4))/2,s:'1v1 '+f(L['1v1 Win Rate']*100,0)+'% · 1v2 '+f(L['1v2 Win Rate']*100,0)+'%'}
  ];
}
let radarRAF=0;
function renderRadar(){
  const ms=sub(), ax=roleScores(ms), C=190, R=130, n=5;
  $('#rscope').textContent=FILTER==='all'?'todo el historial':'últimas '+FILTER;
  const ang=i=>-Math.PI/2+i*2*Math.PI/n, P=(i,k)=>[C+R*k*Math.cos(ang(i)),C+R*k*Math.sin(ang(i))];
  let rings=''; for(let k=1;k<=5;k++) rings+='<polygon class="rl" points="'+ax.map((_,i)=>P(i,k/5).map(v=>v.toFixed(1)).join(',')).join(' ')+'"/>';
  let spokes='',labels='';
  ax.forEach((a,i)=>{ const [x,y]=P(i,1),[lx,ly]=P(i,1.2), an=Math.abs(lx-C)<8?'middle':lx>C?'start':'end';
    spokes+='<line class="rl" x1="'+C+'" y1="'+C+'" x2="'+x+'" y2="'+y+'"/>';
    labels+='<text class="rlab" x="'+lx+'" y="'+(ly-2)+'" text-anchor="'+an+'">'+a.n+'</text><text class="rval" x="'+lx+'" y="'+(ly+13)+'" text-anchor="'+an+'">'+Math.round(a.v)+'</text>'; });
  const weakest=ax.reduce((a,b)=>b.v<a.v?b:a);
  $('#roles').innerHTML=
   '<div class="glass rv radar"><svg viewBox="-30 -10 440 400"><g>'+rings+spokes+'</g><polygon class="rline" id="rpoly" points=""/><g id="rdots"></g>'+labels+'</svg></div>'+
   '<div class="glass rv"><div class="card-h"><h2>Desglose por eje</h2><span class="tag">0–100 · escala orientativa</span></div><div class="axes">'+
   ax.map((a,i)=>{ const col=a===weakest?'var(--rd)':a.v>=60?'var(--cy)':'var(--am)';
     return '<div class="axis"><span class="n '+(a===weakest?'weak':'')+'">'+a.n+'</span><div class="bar"><i style="width:'+a.v+'%;background:'+col+';animation-delay:'+(i*90+200)+'ms"></i></div><b class="mono" style="color:'+col+'">'+N(a.v)+'</b><span class="s">'+a.s+(a===weakest?' · <b class="weak">eje más débil</b>':'')+'</span></div>'; }).join('')+'</div></div>';
  reveal($('#roles')); numbers($('#roles'));
  cancelAnimationFrame(radarRAF);
  const poly=$('#rpoly'), dots=$('#rdots'), t0=performance.now()+350;
  (function step(now){ const k=ease(clamp((now-t0)/1100)); const pts=ax.map((a,i)=>P(i,a.v/100*k));
    poly.setAttribute('points',pts.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' '));
    dots.innerHTML=pts.map(p=>'<circle class="rdot" r="4" cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'"/>').join('');
    if(k<1) radarRAF=requestAnimationFrame(step); })(performance.now());
}

/* ================= Map pool ================= */
function renderMaps(){
  const ms=sub(), by={}; ms.forEach(m=>(by[m.map]??=[]).push(m));
  const extra=[...new Set(M.map(m=>m.map))].filter(k=>!POOL.includes(k)&&M.filter(m=>m.map===k).length>=3);
  const list=[...POOL,...extra].map(k=>{ const v=by[k]||[]; return {k,v,n:v.length,wr:avg(v.map(m=>m.win)),kd:avg(v.map(m=>m.kd)),adr:avg(v.map(m=>m.adr)),w:v.filter(m=>m.win).length}; })
    .sort((a,b)=>(b.n>0)-(a.n>0)||(b.n>=8?b.wr:-1)-(a.n>=8?a.wr:-1)||b.n-a.n);
  const life={}; ((D.insights&&D.insights.maps&&D.insights.maps.cards)||[]).forEach(c=>life[c.map]=c);
  $('#maps').innerHTML=list.map((r,idx)=>{
    const lc=life[r.k]||life['de_'+r.k];
    const mc=(MAPS[r.k]||{c:'#8a93a3'}).c;
    let st,cls,sc=mc;
    if(!r.n){st='SIN DATOS';cls='low'} else if(r.n<8){st='POCOS DATOS';cls='low'}
    else if(r.wr>=.58){st='FUERTE';cls='strong';sc='#00e5ff'} else if(r.wr<.5){st='A MEJORAR';cls='weak';sc='#ff4d5e'} else {st='ESTABLE';cls='mid';sc='#eab308'}
    const on=Math.round(r.wr*10);
    return '<button class="mapc rv'+(r.n?'':' nodata')+'" style="--mc:'+mc+';--sc:'+sc+';--d:'+(idx*60)+'ms" aria-expanded="false">'+
      '<div class="top"><span class="nm">'+r.k+insFlagSummary(lc)+'</span><span class="st '+cls+'">'+st+'</span></div>'+
      '<div class="wr"><b>'+(r.n?N(r.wr*100,0,'%'):'—')+'</b><span>'+(r.n?r.w+'W – '+(r.n-r.w)+'L':'0 partidas')+'</span></div>'+
      '<div class="segs">'+Array.from({length:10},(_,i)=>'<i class="'+(r.n&&i<on?'on':'')+'" style="--i:'+i+'"></i>').join('')+'</div>'+
      '<div class="stats"><span>K/D <b>'+(r.n?f(r.kd):'—')+'</b></span><span>ADR <b>'+(r.n?f(r.adr,0):'—')+'</b></span><span><b>'+r.n+'</b> part.</span></div>'+
      '<div class="more"><div><div class="pills">'+r.v.slice(-12).reverse().map(m=>'<span class="pill '+(m.win?'w':'l')+'" title="'+m.k+'/'+m.d+' · '+m.score+'">'+(m.win?'W':'L')+'</span>').join('')+'</div>'+insMapDetail(lc)+'</div></div></button>';
  }).join('');
  $('#maps').querySelectorAll('.mapc').forEach(b=>b.addEventListener('click',()=>b.setAttribute('aria-expanded',b.getAttribute('aria-expanded')!=='true')));
  reveal($('#maps')); numbers($('#maps'));
  renderMaps.list=list;
}

/* ================= Utilidad + recomendaciones ================= */
function renderCoach(){
  const ms=sub(), full=M, list=renderMaps.list||[];
  const u=[['Flash success',L['Flash Success Rate']*100,50],['Utilidad con éxito',L['Utility Success Rate']*100,50],['Entry success',L['Entry Success Rate']*100,55],['1v1 win',L['1v1 Win Rate']*100,50],['1v2 win',L['1v2 Win Rate']*100,25],['Headshot %',avg(ms.map(m=>m.hs)),45]];
  const eligible=list.filter(r=>r.n>=10).sort((a,b)=>b.wr-a.wr), best=eligible[0], worst=eligible[eligible.length-1];
  const kd=avg(ms.map(m=>m.kd)), adr=avg(ms.map(m=>m.adr)), cur=compare(), kdC=avg(cur.cur.map(m=>m.kd)), kdP=cur.prev.length?avg(cur.prev.map(m=>m.kd)):kdC;
  const wrC=avg(cur.cur.map(m=>m.win)), wrP=cur.prev.length?avg(cur.prev.map(m=>m.win)):wrC;
  const weakest=roleScores(ms).reduce((a,b)=>b.v<a.v?b:a);
  const t=[];
  if(best&&worst&&best!==worst) t.push(['hi','MAPAS','Tu mejor mapa es <b>'+cap(best.k)+'</b> ('+f(best.wr*100,0)+'% WR). El peor es <b>'+cap(worst.k)+'</b> ('+f(worst.wr*100,0)+'% WR en '+worst.n+' partidas): bánealo siempre que puedas o dedícale práctica específica.']);
  if(kd>1.15&&adr<90) t.push(['hi','IMPACTO','Tu K/D es '+f(kd)+' pero tu ADR es solo '+f(adr,0)+'. Consigues kills pero haces poco daño total: juega más con el equipo, abre espacio y suma daño útil aunque no mates (granadas, trades).']);
  t.push(['hi','UTILIDAD','Haces '+f(L['Utility Damage per Round'],1)+' de daño de utilidad por ronda y cegas '+L['Enemies Flashed per Round']+' enemigos por ronda. Practica lineups de molotov/HE y flashes de apoyo para tus compañeros.']);
  t.push(['md','ENTRY','Entras en '+f(L['Entry Rate']*100,0)+'% de las rondas con '+f(L['Entry Success Rate']*100,0)+'% de éxito. Si tu equipo no te apoya, pide flash antes del entry.']);
  t.push(['md','CLUTCH','1v1 '+f(L['1v1 Win Rate']*100,0)+'% y 1v2 '+f(L['1v2 Win Rate']*100,0)+'%. En 1v1 hay margen: más paciencia, juega el tiempo y la bomba, no busques el duelo directo.']);
  t.push([kdC>kdP&&wrC<=wrP+.02?'md':'lo','TENDENCIA','Tu K/D reciente es '+f(kdC)+' frente a '+f(kdP)+' antes, y el WR '+f(wrC*100,0)+'% vs '+f(wrP*100,0)+'%. '+(kdC>kdP?'Mejoras individualmente, pero no se traduce en victorias: trabaja comunicación y decisiones de ronda.':'Estás a la baja: revisa si juegas muchas partidas seguidas.')]);
  t.push(['lo','FOCO','Según el radar, tu eje más débil es <b>'+weakest.n+'</b> ('+Math.round(weakest.v)+'/100). Es el que más rápido te subirá el rendimiento global.']);
  $('#coach').innerHTML=
   '<div class="glass rv"><div class="card-h"><h2>Utilidad &amp; duelos</h2><span class="tag">marca blanca = referencia</span></div>'+
   u.map(r=>{ const col=r[1]>=r[2]?'var(--cy)':'var(--am)'; return '<div class="ubar"><span class="n">'+r[0]+'</span><div class="bar"><i style="width:'+clamp(r[1]/100)*100+'%;background:'+col+'"></i><span class="ref" style="left:'+r[2]+'%"></span></div><span class="v" style="color:'+col+'">'+N(r[1],0,'%')+'</span></div>'; }).join('')+
   '<div class="legend">Valores de por vida (API de FACEIT), salvo HS% que sigue el filtro. Cian = por encima de la referencia.</div></div>'+
   '<div class="glass rv"><div class="card-h"><h2>Plan de mejora</h2></div><div class="tips">'+
   t.map(x=>'<div class="tp '+x[0]+'"><span class="tg">'+x[1]+'</span><p>'+x[2]+'</p></div>').join('')+'</div></div>';
  reveal($('#coach')); numbers($('#coach'));
}

/* ================= Insights: sinergia, mitades y mapas (todo el historial, sin filtro) ================= */
const insPct = v => v==null?'—':Math.round(v*100)+'%';
function insSigned(v,dp=0){ if(v==null||!isFinite(v)) return '—'; const s=Math.abs(v).toFixed(dp); return (+s===0?'±':v>0?'+':'−')+s; }
const insNum = (v,dp) => v==null?'—':f(v,dp);
/** Proporción P del JSON: 'hide' → —, 'count' → w/n, 'pct' → porcentaje con IC */
function insProp(p,countOnly){
  if(!p||!p.n||p.show==='hide') return '<b class="mu">—</b>';
  if(countOnly||p.show==='count'||p.p==null) return '<b>'+p.w+'/'+p.n+'</b>';
  return '<b title="'+p.w+' de '+p.n+'">'+insPct(p.p)+'</b><small>IC '+Math.round(p.lo*100)+'–'+Math.round(p.hi*100)+'</small>';
}
const INS_VERDICT={'mejor':['up','Mejor'],'peor':['dn','Peor'],'sin-diferencia':['eq','Sin diferencia'],'muestra-insuficiente':['eq','Muestra insuf.']};
function insBadge(v){ const x=INS_VERDICT[v]; return x?'<span class="vd '+x[0]+'">'+x[1]+'</span>':''; }
function insDelta(dw,wr){
  if(!dw||!wr||wr.show!=='pct') return '<span class="mu">—</span>';
  return '<b>'+insSigned(dw.d*100)+' pp</b><span class="sm">IC '+insSigned(dw.lo*100)+' a '+insSigned(dw.hi*100)+'</span>';
}
function insPerson(m){ return '<span class="who"><span class="av" aria-hidden="true">'+htmlSafe(m.initials||m.alias)+'</span><span>'+htmlSafe(m.nick||m.alias)+'</span></span>'; }
/** Fila común de las tablas de sinergia: nombre | partidas | WR | K/D | ADR | Δ WR */
function insRow(name,s,extra){
  const o=extra||{}, showD=s.wr&&s.wr.show==='pct';
  return '<tr class="'+(o.cls||'')+'"><td>'+name+'</td><td>'+s.n+(o.sub?'<span class="sm">'+o.sub+'</span>':'')+'</td><td class="ci">'+insProp(s.wr)+'</td>'+
    '<td>'+insNum(s.kd,2)+(showD&&o.dkd!=null?'<span class="sm">'+insSigned(o.dkd,2)+'</span>':'')+'</td>'+
    '<td>'+insNum(s.adr,0)+(showD&&o.dadr!=null?'<span class="sm">'+insSigned(o.dadr,0)+'</span>':'')+'</td>'+
    '<td>'+(o.ref?'<span class="mu">referencia</span>':insDelta(s.deltaWr,s.wr)+(o.verdict?'<span class="sm">'+insBadge(o.verdict)+'</span>':''))+'</td></tr>';
}
function insTable(first,delta,rows){
  return '<div class="ztb ins-tb"><table><thead><tr><th>'+first+'</th><th>Part.</th><th>Win rate</th><th>K/D</th><th>ADR</th><th>'+delta+'</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}
/** Agrupa compañeros "no separables" (Jaccard ≥ 0.8), respetando el orden original */
function insGroups(mates){
  const by={}; mates.forEach(m=>by[m.alias]=m); const seen=new Set(), out=[];
  const linked=m=>mates.filter(o=>o!==m&&((m.overlap||[]).some(x=>x.alias===o.alias&&x.jaccard>=.8)||(o.overlap||[]).some(x=>x.alias===m.alias&&x.jaccard>=.8)));
  mates.forEach(m=>{ if(seen.has(m.alias)) return; const g=[], q=[m]; seen.add(m.alias);
    while(q.length){ const c=q.shift(); g.push(c); linked(c).forEach(o=>{ if(!seen.has(o.alias)&&by[o.alias]){ seen.add(o.alias); q.push(o); } }); }
    out.push(g); });
  return out;
}
function renderSynergy(){
  const host=$('#insSyn'); if(!host) return; const S=D.insights&&D.insights.synergy;
  const empty=t=>{ host.innerHTML='<div class="glass rv"><div class="mu">'+t+'</div></div>'; };
  if(!S||!S.soloq){ empty('Sin datos de sinergia en esta compilación.'); return; }
  const w=S.window||{}, my=t=>t?new Date(t).toLocaleDateString('es-ES',{month:'short',year:'numeric'}):'';
  $('#insSynScope').innerHTML='todo el historial · <b>'+(w.matches??'—')+'</b> partidas'+(w.from?' · '+my(w.from)+' – '+my(w.to):'')+' · no sigue el filtro';
  const mates=S.mates||[], lineups=S.lineups||[], byAlias={}; mates.forEach(m=>byAlias[m.alias]=m);
  if(!mates.length){ empty('Ningún compañero llega a '+(S.minTogether||3)+' partidas juntos: no hay sinergia que medir.'); return; }
  const compl=S.baseline==='complement', dLab=compl?'Δ WR vs sin él':'Δ WR vs SoloQ';
  const solo=insRow('SoloQ',S.soloq,{cls:'ref',ref:!compl});
  const any=S.withAnyHabitual?insRow('Con algún habitual',S.withAnyHabitual,{cls:'ref'}):'';
  const lineRows=lineups.map(l=>insRow('<span class="ins-lineup">'+(l.members||[]).map(a=>insPerson(byAlias[a]||{alias:a})).join('')+'</span>',l,{verdict:l.verdict})).join('');
  const mateRows=insGroups(mates).map(g=>{
    const rows=g.map(m=>insRow(insPerson(m),m,{cls:g.length>1?'grp':'',sub:m.soloWith!=null?'sin otros: '+m.soloWith:'',dkd:m.deltaKd,dadr:m.deltaAdr,verdict:m.verdict})).join('');
    return (g.length>1?'<tr class="ins-g"><td colspan="6"><b>No separables</b> · casi siempre juegan juntos: sus cifras salen prácticamente de las mismas partidas</td></tr>':'')+rows; }).join('');
  const raw=S.withAnyHabitual&&S.withAnyHabitual.wr&&S.withAnyHabitual.wr.p!=null&&S.soloq.wr.p!=null?S.withAnyHabitual.wr.p-S.soloq.wr.p:null;
  const strat=S.stratified&&S.stratified.d!=null?S.stratified.d:null, lb=S.lobby;
  const notes=[];
  if(raw!=null||strat!=null) notes.push('<b>Tiempo:</b> con habitual − SoloQ = '+insSigned(raw==null?null:raw*100)+' pp en bruto y '+insSigned(strat==null?null:strat*100)+' pp comparando dentro de '+((S.stratified&&S.stratified.blocks)||4)+' bloques temporales.');
  if(lb&&lb.stack&&lb.soloq) notes.push('<b>Lobby:</b> nivel medio rival '+insNum(lb.stack.enemyLvl,1)+' con stack y '+insNum(lb.soloq.enemyLvl,1)+' en SoloQ; compañeros '+insNum(lb.stack.mateLvl,1)+' y '+insNum(lb.soloq.mateLvl,1)+'. Las diferencias no son causales.');
  notes.push('<b>Umbral:</b> habitual = '+(S.minTogether||3)+' o más partidas juntos, definido con estos mismos datos. La API no da grupos: un amigo con 1–2 partidas cuenta como SoloQ. No compares compañeros entre sí.');
  if(compl) notes.push('<b>Referencia:</b> hay pocas partidas SoloQ, así que cada Δ compara contra las partidas sin ese compañero.');
  host.innerHTML='<div class="ins-stack">'+
    (lineRows?'<div class="glass rv"><div class="card-h"><h2>Por alineación</h2><span class="tag">con 3+ partidas</span></div>'+insTable('Alineación',compl?'Δ WR vs ref.':'Δ WR vs SoloQ',solo+any+lineRows)+'</div>':'')+
    '<div class="glass rv"><div class="card-h"><h2>Por compañero</h2><span class="tag"><b>'+mates.length+'</b> habituales</span></div>'+insTable('Compañero',dLab,solo+mateRows)+
    '<ul class="ins-notes">'+notes.map(n=>'<li>'+n+'</li>').join('')+'</ul></div></div>';
  reveal(host);
}
const INS_HALF={'slow-starter':['am','Arranque lento','Rindes mejor en la 2ª mitad que en la 1ª.'],'fade':['rd','Te desinflas','Rindes peor en la 2ª mitad que en la 1ª.'],'neutral':['cy','Sin patrón claro','No hay un efecto de mitad suficientemente claro.'],'insuficiente':['mu','Muestra insuficiente','Faltan partidas para dar un veredicto.']};
function renderHalves(){
  const host=$('#insHalf'); if(!host) return; const H=D.insights&&D.insights.halves;
  if(!H||!H.d||!H.nValid){ host.innerHTML='<div class="glass rv"><div class="mu">Sin datos por mitades en esta compilación.</div></div>'; return; }
  $('#insHalfScope').innerHTML='todo el historial · <b>'+H.nValid+'</b> de '+H.nTotal+' partidas · no sigue el filtro';
  const v=INS_HALF[H.verdict]||INS_HALF.insuficiente, d=H.d, ot=H.ot||{n:0}, ex=H.excluded||{};
  const kv=(a,b)=>'<div class="ins-kv"><span>'+a+'</span><span>'+b+'</span></div>';
  const otTxt=!ot.n?'Sin partidas con prórroga.':ot.lo>.5?'Por encima del 50%.':ot.hi<.5?'Por debajo del 50%.':'Sin evidencia de diferencia frente al 50%.';
  host.innerHTML='<div class="grid g2 ins-half">'+
    '<div class="glass rv"><div class="card-h"><h2>1ª frente a 2ª mitad</h2><span class="vd '+v[0]+'">'+v[1]+'</span></div>'+
    '<div class="ins-big '+v[0]+'">'+(H.verdict==='insuficiente'&&d.n<2?'—':insSigned(d.mean*12,2))+'<small>rondas por cada 12 (2ª − 1ª)</small></div>'+
    '<div class="ins-sub">'+v[2]+(d.lo==null?'':' IC 95%: '+insSigned(d.lo*12,2)+' a '+insSigned(d.hi*12,2)+'.')+'</div>'+
    kv('Rondas ganadas 1ª mitad','<b>'+insPct(H.r1)+'</b><small>neto '+insSigned(H.diff1Per12,2)+' / 12</small>')+
    kv('Rondas ganadas 2ª mitad','<b>'+insPct(H.r2adj)+'</b><small>neto '+insSigned(H.diff2Per12,2)+' / 12</small>')+
    '<div class="legend">2ª mitad ajustada: en tiempo reglamentario se quita la última ronda. La API no dice en qué bando empezaste (factor de confusión).'+((ex.incomplete||0)+(ex.shortHalf||0)?' Excluidas: '+((ex.incomplete||0)+(ex.shortHalf||0))+'.':'')+'</div></div>'+
    '<div class="glass rv"><div class="card-h"><h2>Prórrogas</h2><span class="tag"><b>'+ot.n+'</b> partidas</span></div>'+
    '<div class="ins-big">'+(ot.n?(ot.show==='count'?ot.w+'/'+ot.n:insPct(ot.p)):'—')+'<small>win rate en OT</small></div>'+
    '<div class="ins-sub">'+otTxt+(ot.n&&ot.show!=='count'?' IC 95%: '+insPct(ot.lo)+' a '+insPct(ot.hi)+'.':'')+'</div>'+
    (ot.n?kv('Partidas ganadas','<b>'+ot.w+'/'+ot.n+'</b>')+kv('Rondas de prórroga ganadas','<b>'+ot.roundsWon+'/'+ot.roundsPlayed+'</b>'):'')+'</div></div>';
  reveal(host);
}
const INS_METRICS={clutch1v1:'Clutch 1v1',clutch1v2:'Clutch 1v2',entryRate:'Entry (% rondas)',entrySuccess:'Entry ganado',flashSuccess:'Flash con éxito',sniperShare:'Kills con sniper'};
const INS_EXTRA={wr:'Win rate',hs:'Headshot %',kd:'K/D',adr:'ADR'};
function insFlagSummary(c){
  const fl=(c&&c.flags)||[], up=fl.filter(x=>x.dir==='+').length, dn=fl.filter(x=>x.dir==='-').length;
  return (up?'<i class="mf up" title="Métricas lifetime por encima del resto de mapas">+'+up+'</i>':'')+(dn?'<i class="mf dn" title="Métricas lifetime por debajo del resto de mapas">−'+dn+'</i>':'');
}
function insMapDetail(c){
  if(!c) return '';
  const fl={}; (c.flags||[]).forEach(x=>fl[x.metric]=x);
  const mark=k=>fl[k]?'<i class="mf '+(fl[k].dir==='+'?'up':'dn')+'" title="'+(fl[k].dir==='+'?'Por encima':'Por debajo')+' del resto de mapas">'+(fl[k].dir==='+'?'+':'−')+'</i>':'';
  const row=(lab,val)=>'<div class="ins-kv"><span>'+lab+'</span><span>'+val+'</span></div>';
  const extra=Object.keys(INS_EXTRA).filter(k=>fl[k]).map(k=>row(INS_EXTRA[k]+mark(k),k==='kd'||k==='adr'?'<b>'+insNum(c[k],k==='kd'?2:0)+'</b>':insProp(c[k],c.insufficient))).join('');
  const sp=c.sniperPerRound;
  return '<div class="ins-map"><div class="ins-h">Lifetime 5v5 · '+c.matches+' part.'+(c.insufficient?' · solo conteos':'')+'</div>'+extra+
    Object.keys(INS_METRICS).map(k=>row(INS_METRICS[k]+mark(k),insProp(c[k],c.insufficient))).join('')+
    (sp&&sp.rounds?row('Sniper kills / ronda','<b>'+(c.insufficient||sp.rate==null?sp.k+'/'+sp.rounds:f(sp.rate,2))+'</b>'):'')+'</div>';
}

/* ================= Últimas partidas ================= */
function renderLast(){
  const last=M.slice(-20), rows=last.slice().reverse().slice(0,10);
  $('#last').innerHTML='<div class="glass rv"><div class="pills" style="flex-wrap:wrap;margin-bottom:14px">'+
   last.map((m,i)=>'<span class="pill '+(m.win?'w':'l')+'" style="animation-delay:'+(i*35)+'ms;animation-play-state:running" title="'+m.map+' '+m.k+'/'+m.d+'">'+(m.win?'W':'L')+'</span>').join('')+'</div>'+
   '<table><thead><tr><th>Mapa</th><th>Fecha</th><th>K/D/A</th><th>K/D</th><th>ADR</th><th>HS%</th><th>Marcador</th></tr></thead><tbody>'+
   rows.map(m=>'<tr><td>'+m.map+'</td><td class="mu">'+dateS(m.t)+'</td><td>'+m.k+'/'+m.d+'/'+m.a+'</td><td class="'+(m.kd>=1?'cy':'rd')+'">'+f(m.kd)+'</td><td>'+f(m.adr,0)+'</td><td>'+f(m.hs,0)+'</td><td class="'+(m.win?'cy':'rd')+'">'+m.score+'</td></tr>').join('')+'</tbody></table></div>';
  reveal($('#last'));
}

