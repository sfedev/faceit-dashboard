/* ================= Road to Level (simulador de objetivos) ================= */
// Umbrales de ELO por nivel de FACEIT (nivel 10 = 2001+)
const LEVEL_MIN=[[1,100],[2,501],[3,751],[4,901],[5,1051],[6,1201],[7,1351],[8,1531],[9,1751],[10,2001]];
const levelOf=elo=>LEVEL_MIN.reduce((l,[n,min])=>elo>=min?n:l,1);
// ⚠ Referencias ORIENTATIVAS por nivel (estimaciones propias, NO datos oficiales de FACEIT). Edita estos valores si tienes otros mejores.
// kd, adr, hs% , entry% (éxito de entry), flash% (éxito de flash), surv% (rondas en las que sobrevives)
const BENCH_ANCHORS=[[1640,{kd:1.10,adr:78,hs:46,entry:52,flash:48,surv:31}],[1875,{kd:1.18,adr:82,hs:47,entry:54,flash:51,surv:32}],[2100,{kd:1.28,adr:87,hs:48,entry:56,flash:54,surv:34}]];
function benchAt(elo){
  const A=BENCH_ANCHORS; let i=0; while(i<A.length-2&&elo>A[i+1][0]) i++;
  const [e0,b0]=A[i],[e1,b1]=A[i+1], k=(elo-e0)/(e1-e0), out={};
  Object.keys(b0).forEach(m=>out[m]=b0[m]+(b1[m]-b0[m])*clamp(k,-.5,1.5));
  return out;
}
const ROAD={goal:'10',custom:2200,wr:'all',gain:25};
/** Referencia REAL del lobby: métricas agregadas de los otros 9 jugadores de tus demos (en %, salvo kd y adr). null si no hay demos con lobby. */
function lobbyRef(){
  const lb=D.demos&&D.demos.lobbyBenchmarks; if(!lb||!lb.others||!lb.others.rounds) return null;
  const pc=v=>v==null?null:v*100, cv=o=>({kd:o.kd,adr:o.adr,hs:pc(o.hs),kast:pc(o.kast),entry:pc(o.entry),trade:pc(o.trade),surv:pc(o.surv)});
  return {demos:lb.demos,others:cv(lb.others),me:cv(lb.me)};
}
/** Referencia del objetivo: anclajes por nivel calibrados con el lobby real. peso = min(1, demos/10): con pocas demos manda el anclaje.
 *  bench = ancla(objetivo) × (1 − w + w × lobby / ancla(ELO actual)) → conserva la progresión entre niveles pero la escala a tu realidad. */
function calibratedBench(elo,goalElo,lb){
  const A=benchAt(goalElo); if(!lb) return {bench:A,w:0};
  const cur=benchAt(elo), w=Math.min(1,lb.demos/10), out={...A};
  ['kd','adr','hs','entry','surv'].forEach(k=>{ const v=lb.others[k]; if(v!=null&&cur[k]) out[k]=A[k]*(1-w+w*v/cur[k]); });
  return {bench:out,w};
}
function mcRuns(p,netWins,seed){
  const r=mulberry(seed), res=[]; if(p<=.5) return null;
  for(let i=0;i<2000;i++){ let net=0,n=0; while(net<netWins&&n<2500){net+=r()<p?1:-1;n++} res.push(n>=2500?Infinity:n); }
  res.sort((a,b)=>a-b); return {p10:res[200],med:res[1000],p90:res[1800]};
}
/** Tú vs el lobby real (mismas demos, misma metodología → comparación limpia) */
function lobbyPanel(lb){
  if(!lb) return '';
  const rows=[['kd','K/D',2,''],['adr','ADR (demo)',1,''],['hs','HS %',0,'%'],['kast','KAST %',0,'%'],['entry','Entry success',0,'%'],['trade','Trade % (tus muertes)',0,'%'],['surv','Supervivencia',0,'%']];
  const tr=rows.map(([k,n,p,u])=>{ const y=lb.me[k],o=lb.others[k]; if(y==null||o==null) return '';
    const d=y-o, good=d>=0, mx=Math.max(y,o)*1.15||1;
    return '<div class="bm"><div class="bm-h"><span class="n">'+n+'</span><span class="mono"><b style="color:'+(good?'var(--cy)':'var(--am)')+'">'+f(y,p)+u+'</b> <span class="mu">vs lobby '+f(o,p)+u+'</span> <span style="color:'+(good?'#22c55e':'var(--rd)')+'">'+(d>=0?'+':'')+f(d,p)+u+'</span></span></div>'+
      '<div class="bar bm-b"><i style="width:'+y/mx*100+'%;background:'+(good?'var(--cy)':'var(--am)')+'"></i><span class="ref" style="left:'+o/mx*100+'%" title="Lobby '+f(o,p)+u+'"></span></div></div>'; }).join('');
  return '<div class="glass rv" style="margin-top:16px"><div class="card-h"><h2>Tú vs lobby real · tus demos</h2><span class="tag"><b>'+lb.demos+'</b> demo'+(lb.demos===1?'':'s')+' · 9 jugadores/demo</span></div><div class="bms">'+tr+'</div>'+
    '<div class="legend" style="margin-bottom:0">Misma demo, misma metodología para todos (barra = tú · marca = media de los otros 9). Nombres anonimizados. El ADR se calcula con tope de 100 por víctima y ronda y puede diferir ~5–10% del ADR que muestra FACEIT. Con una sola demo la muestra es pequeña.</div></div>';
}
function renderRoad(){
  const elo=D.elo, goalElo=ROAD.goal==='9'?1751:ROAD.goal==='10'?2001:Math.max(0,Math.round(+ROAD.custom||0)), gain=clamp(+ROAD.gain||25,5,60);
  const last20=M.slice(-20), last50=M.slice(-50), wrSrc={all:M,20:last20,50:last50}[ROAD.wr]||M;
  const wr=avg(wrSrc.map(m=>m.win)), gap=goalElo-elo, netWins=Math.ceil(gap/gain), goalLvl=levelOf(goalElo);
  const lb=lobbyRef(), cb=calibratedBench(elo,goalElo,lb), bench=cb.bench;
  const ctl=(items,key)=>items.map(([v,l])=>'<button class="btn" data-rk="'+key+'" data-v="'+v+'" style="'+(String(ROAD[key])===String(v)?'border-color:var(--or);background:rgba(255,85,0,.14)':'')+'">'+l+'</button>').join('');
  const fmtN=n=>n===Infinity||n==null?'∞':Math.round(n);
  // --- Proyección ---
  let proj;
  if(gap<=0) proj='<div class="rd0"><b class="cy">¡Objetivo alcanzado!</b><div class="mu">Ya estás en '+elo+' ELO (nivel '+levelOf(elo)+').</div></div>';
  else {
    const scen=[['Tu WR global',avg(M.map(m=>m.win))],['Últimas 20',avg(last20.map(m=>m.win))],['Últimas 50',avg(last50.map(m=>m.win))],['Global +5 pp',Math.min(.95,avg(M.map(m=>m.win))+.05)]];
    const main=mcRuns(wr,netWins,7), det=wr>.5?Math.ceil(netWins/(2*wr-1)):Infinity;
    proj='<div class="proj"><div class="pk"><span>ELO a subir</span><b>'+N(gap,0,'')+'</b><small>'+elo+' → '+goalElo+' · nivel '+goalLvl+'</small></div>'+
      '<div class="pk"><span>Victorias netas</span><b>'+N(netWins)+'</b><small>a ±'+gain+' ELO por partida</small></div>'+
      '<div class="pk hot"><span>Partidas estimadas</span><b>'+(det===Infinity?'∞':N(det))+'</b><small>con '+f(wr*100,0)+'% WR ('+({all:'global',20:'últimas 20',50:'últimas 50'}[ROAD.wr])+')</small></div></div>'+
      (main?'<div class="mc"><span class="eyebrow">Simulación (2.000 trayectorias)</span>'+
        '<div class="mcn"><span>Optimista (P10) <b>'+fmtN(main.p10)+'</b></span><span>Mediana <b class="or">'+fmtN(main.med)+'</b></span><span>Pesimista (P90) <b>'+fmtN(main.p90)+'</b></span></div></div>'
        :'<div class="tp hi"><span class="tg">WR</span><p>Con un win rate de '+f(wr*100,0)+'% (≤50%) el ELO no sube de media: necesitas mejorar tu porcentaje de victorias antes de que el objetivo sea alcanzable.</p></div>')+
      '<table class="sc"><thead><tr><th>Escenario</th><th>WR</th><th>Partidas (det.)</th><th>Mediana sim.</th></tr></thead><tbody>'+scen.map(([l,p])=>{const d=p>.5?Math.ceil(netWins/(2*p-1)):Infinity,m=mcRuns(p,netWins,11);return '<tr><td>'+l+'</td><td>'+f(p*100,0)+'%</td><td>'+fmtN(d)+'</td><td>'+(m?fmtN(m.med):'∞')+'</td></tr>'}).join('')+'</tbody></table>';
  }
  // --- Benchmarks ---
  const rounds=last20.reduce((s,m)=>s+m.rounds,0)||1, nm=last20.length||1, avgR=rounds/nm, avgK=avg(last20.map(m=>m.k)), avgD=avg(last20.map(m=>m.d));
  const you={kd:avg(last20.map(m=>m.kd)),adr:avg(last20.map(m=>m.adr)),hs:avg(last20.map(m=>m.hs)),entry:L['Entry Success Rate']*100,flash:L['Flash Success Rate']*100,surv:(1-last20.reduce((s,m)=>s+m.d,0)/rounds)*100};
  const glob={kd:avg(M.map(m=>m.kd)),adr:avg(M.map(m=>m.adr)),hs:avg(M.map(m=>m.hs)),entry:you.entry,flash:you.flash,surv:(1-M.reduce((s,m)=>s+m.d,0)/(M.reduce((s,m)=>s+m.rounds,0)||1))*100};
  const per=n=>L['Total '+n]/Math.max(1,+L['Matches']);
  const meta=[
    {k:'kd',n:'K/D',p:2,u:'',note:'últ. 20',dx:d=>{const ek=d*avgD,fd=avgD-avgK/(you.kd+d);return 'Subir tu K/D de <b>'+f(you.kd)+'</b> a <b>'+f(bench.kd)+'</b> equivale a <b>+'+f(ek,1)+' kills</b> por partida (1 extra cada ~'+f(avgR/Math.max(ek,.1),0)+' rondas) o morir <b>'+f(fd,1)+' veces menos</b> con las mismas kills.'}},
    {k:'adr',n:'ADR',p:1,u:'',note:'últ. 20',dx:d=>{const dm=d*avgR;return 'Subir tu ADR de <b>'+f(you.adr,1)+'</b> a <b>'+f(bench.adr,0)+'+</b> requiere <b>+'+f(dm,0)+' de daño por partida</b>: 1 kill extra cada ~'+f(100/d,0)+' rondas, o <b>+'+f(d,1)+' de daño de utilidad por ronda</b> (hoy haces '+f(L['Utility Damage per Round'],1)+').'}},
    {k:'hs',n:'HS %',p:0,u:'%',note:'últ. 20',dx:d=>'Subir tu HS% de <b>'+f(you.hs,0)+'%</b> a <b>'+f(bench.hs,0)+'%</b> son <b>+'+f(d/100*avgK,1)+' headshots</b> más por partida con tus '+f(avgK,0)+' kills: apunta a la altura de la cabeza y evita rociar.'},
    {k:'entry',n:'Entry success',p:0,u:'%',note:'global',dx:d=>'Subir tu éxito de entry de <b>'+f(you.entry,0)+'%</b> a <b>'+f(bench.entry,0)+'%</b> son <b>+'+f(d/100*per('Entry Count'),1)+' aperturas ganadas</b> por partida ('+f(per('Entry Count'),1)+' intentos): entra con flash y trade cerca.'},
    {k:'flash',n:'Flash success',p:0,u:'%',note:'global',dx:d=>'Subir tu éxito de flash de <b>'+f(you.flash,0)+'%</b> a <b>'+f(bench.flash,0)+'%</b> son <b>+'+f(d/100*per('Flash Count'),1)+' flashes efectivos</b> por partida (lanzas '+f(per('Flash Count'),1)+'): practica pop-flashes y lineups.'},
    {k:'surv',n:'Supervivencia',p:0,u:'%',note:'últ. 20',dx:d=>'Subir tu supervivencia de <b>'+f(you.surv,0)+'%</b> a <b>'+f(bench.surv,0)+'%</b> es <b>sobrevivir +'+f(d/100*avgR,1)+' rondas</b> más por partida: evita peeks sin información y juega el tiempo.'}
  ];
  const rows=meta.map(m=>{ const y=you[m.k],t=bench[m.k],g=glob[m.k],gapv=t-y,rel=gapv/t, mx=Math.max(t,y,g)*1.18, ok=gapv<=0||rel<.015;
    return {m,y,t,g,gapv,rel,mx,ok}; }).sort((a,b)=>b.rel-a.rel);
  const prio=new Set(rows.filter(r=>!r.ok).slice(0,3).map(r=>r.m.k));
  const bars=rows.map(r=>'<div class="bm"><div class="bm-h"><span class="n">'+r.m.n+(prio.has(r.m.k)?' <i class="pr">PRIORIDAD</i>':'')+'</span><span class="mono"><b style="color:'+(r.ok?'var(--cy)':'var(--am)')+'">'+f(r.y,r.m.p)+r.m.u+'</b> <span class="mu">/ obj. '+f(r.t,r.m.p)+r.m.u+'</span></span></div>'+
    '<div class="bar bm-b"><i style="width:'+r.y/r.mx*100+'%;background:'+(r.ok?'var(--cy)':'var(--am)')+'"></i><span class="gl" style="left:'+r.g/r.mx*100+'%" title="Global '+f(r.g,r.m.p)+r.m.u+'"></span><span class="ref" style="left:'+r.t/r.mx*100+'%" title="Objetivo nivel '+goalLvl+'"></span></div>'+
    '<div class="bm-d">'+(r.ok?'<span class="cy">✔ Ya igualas o superas la referencia del nivel '+goalLvl+'.</span>':r.m.dx(r.gapv))+'<em> ('+r.m.note+')</em></div></div>').join('');
  // --- Mapas: farmear / vetar (WR + K/D globales) ---
  const byMap={}; M.forEach(m=>(byMap[m.map]??=[]).push(m));
  // Puntuación = límite inferior de Wilson (z=1.28) del WR ×100 + 0.8×(ADR del mapa − ADR global): no premia mapas con pocas partidas
  const adrAll=avg(M.map(x=>x.adr));
  const ms=Object.entries(byMap).filter(([k,v])=>v.length>=8).map(([k,v])=>{ const w=v.filter(x=>x.win).length; return {k,n:v.length,wr:w/v.length,wl:wilsonLower(w,v.length),kd:avg(v.map(x=>x.kd)),adr:avg(v.map(x=>x.adr))}; }).map(x=>({...x,score:x.wl*100+(x.adr-adrAll)*.8})).sort((a,b)=>b.score-a.score);
  const mapCard=(x,kind)=>x?'<div class="mrec '+kind+'" style="--mc:'+((MAPS[x.k]||{}).c||'#8a93a3')+'"><span class="mk">'+(kind==='farm'?'FARMEAR':'VETAR')+'</span><b>'+cap(x.k)+'</b><span class="mono mu">'+f(x.wr*100,0)+'% WR <span class="mu2">(IC ≥'+f(x.wl*100,0)+'%)</span> · ADR '+f(x.adr,0)+' · K/D '+f(x.kd)+' · '+x.n+' partidas'+(x.n<12?' <i class="am">muestra pequeña</i>':'')+'</span></div>':'';
  const farm=ms.slice(0,2), ban=ms.slice(-2).reverse();
  const mapsHtml=ms.length>=3?'<div class="mrecs">'+farm.map(x=>mapCard(x,'farm')).join('')+ban.map(x=>mapCard(x,'ban')).join('')+'</div><div class="legend">Puntuación = límite inferior de Wilson del WR (z=1,28) ×100 + 0,8×(ADR del mapa − ADR global). Solo mapas con ≥8 partidas ('+ms.length+' mapas).</div>':'<div class="mu">Aún no hay mapas con ≥8 partidas.</div>';

  $('#road').innerHTML=
   '<div class="grid g2"><div class="glass rv"><div class="card-h"><h2>Objetivo &amp; proyección</h2><span class="tag">ELO actual <b>'+elo+'</b> · nivel '+D.level+'</span></div>'+
   '<div class="hm-ctl">'+ctl([['9','Nivel 9 (1751)'],['10','Nivel 10 (2001)'],['custom','Personalizado']],'goal')+(ROAD.goal==='custom'?'<input class="num-in" id="rcustom" type="number" min="0" max="4000" step="10" value="'+ROAD.custom+'" aria-label="ELO objetivo">':'')+'</div>'+
   '<div class="hm-ctl"><span class="eyebrow" style="align-self:center">WR base</span>'+ctl([['all','Global'],['20','Últimas 20'],['50','Últimas 50']],'wr')+'<span class="eyebrow" style="align-self:center;margin-left:8px">ELO/partida</span><input class="num-in" id="rgain" type="number" min="5" max="60" value="'+ROAD.gain+'" aria-label="ELO por partida"></div>'+proj+
   '<div class="legend">Asume ±'+gain+' ELO fijos por partida (en FACEIT varía según el rival). La simulación es un paseo aleatorio con tu WR: no predice rachas.</div></div>'+
   '<div class="glass rv"><div class="card-h"><h2>Mapa: farmear vs vetar</h2></div>'+mapsHtml+
   '<div class="card-h" style="margin-top:20px"><h2>Referencia nivel '+goalLvl+'</h2></div><div class="legend" style="margin:0">'+(lb?'Anclajes por nivel (estimaciones propias, no oficiales) <b>calibrados con '+lb.demos+' demo'+(lb.demos===1?'':'s')+' reales</b> del lobby (peso '+f(cb.w*100,0)+'%; a 10 demos manda el lobby). Flash success usa solo el anclaje.':'⚠ Los valores objetivo son <b>estimaciones orientativas</b> por nivel (no datos oficiales de FACEIT), en <span class="mono">BENCH_ANCHORS</span>. Analiza demos para calibrarlos con tu lobby real.')+'</div></div></div>'+
   '<div class="glass rv" style="margin-top:16px"><div class="card-h"><h2>Tus métricas vs objetivo nivel '+goalLvl+'</h2><span class="legend" style="margin:0">barra = tú (últ. 20) · <span class="gl-k"></span> global · <span class="ref-k"></span> objetivo</span></div><div class="bms">'+bars+'</div></div>';
  $('#road').innerHTML+=lobbyPanel(lb);
  reveal($('#road')); numbers($('#road'));
  $('#road').querySelectorAll('[data-rk]').forEach(b=>b.onclick=()=>{ROAD[b.dataset.rk]=b.dataset.v;renderRoad()});
  const rc=$('#rcustom'); if(rc) rc.onchange=()=>{ROAD.custom=rc.value;renderRoad()};
  const rg=$('#rgain'); rg.onchange=()=>{ROAD.gain=rg.value;renderRoad()};
}

