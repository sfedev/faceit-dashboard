/* ================= Radares vectoriales (esquemas tácticos inline) ================= */
// Esquemas ORIENTATIVOS dibujados a mano (no son los radares oficiales): a=zonas abiertas [x,y,w,h,callout?],
// s=zonas de bomba, rT/rCT=rutas típicas de T y CT hacia el sitio A (las usa el reproductor de ejemplo).
const LAYOUT = {
  mirage:{a:[[130,820,260,140,'T SPAWN'],[380,840,460,90],[740,700,110,150,'RAMP'],[850,540,100,300,'PALACE'],[440,330,120,520,'MID'],[600,400,210,150,'CT'],[560,540,70,60],[130,330,120,500,'APARTMENTS'],[130,300,200,80],[330,230,230,90],[440,230,120,130],[250,520,190,70,'UNDERPASS']],
    s:[{l:'B',x:150,y:150,w:190,h:150},{l:'A',x:690,y:560,w:170,h:150}],rT:[[260,890],[470,890],[790,880],[790,780],[775,640]],rCT:[[705,470],[705,560],[775,635]]},
  inferno:{a:[[110,790,260,140,'T SPAWN'],[160,330,120,470,'BANANA'],[420,430,110,370,'MID'],[520,430,210,90,'ARCH'],[480,200,260,140,'CT'],[360,230,130,90],[590,340,100,260,'LIBRARY'],[370,810,500,90],[820,720,90,190,'A LONG']],
    s:[{l:'B',x:190,y:170,w:170,h:160},{l:'A',x:690,y:590,w:170,h:150}],rT:[[240,860],[500,860],[865,860],[865,740],[780,670]],rCT:[[640,300],[640,470],[660,600],[760,650]]},
  dust2:{a:[[400,850,240,120,'T SPAWN'],[640,860,180,80],[720,330,100,520,'LONG A'],[470,290,100,560,'MID'],[140,440,110,420,'B TUNNELS'],[140,850,260,80],[140,320,110,130],[570,260,130,160,'CATWALK'],[500,110,160,120,'CT'],[640,200,80,100],[330,220,140,90]],
    s:[{l:'B',x:120,y:160,w:210,h:160},{l:'A',x:690,y:160,w:200,h:170}],rT:[[520,910],[760,900],[770,700],[770,450],[790,250]],rCT:[[580,170],[640,230],[700,300],[780,260]]},
  ancient:{a:[[380,860,260,110,'T SPAWN'],[380,860,470,80],[440,300,150,560,'MID'],[560,330,110,130,'DONUT'],[700,330,110,530,'A MAIN'],[190,330,110,520,'B RAMP'],[380,80,260,100,'CT'],[560,170,120,100],[300,230,150,90]],
    s:[{l:'B',x:160,y:170,w:200,h:160},{l:'A',x:660,y:160,w:200,h:160}],rT:[[510,905],[755,900],[755,600],[760,400],[765,250]],rCT:[[510,150],[600,230],[700,250],[765,250]]},
  anubis:{a:[[400,860,240,110,'T SPAWN'],[380,860,480,80],[450,330,130,530,'CANAL'],[720,340,100,520,'A MAIN'],[170,360,110,500,'B MAIN'],[420,70,260,110,'CT'],[560,180,150,100],[290,240,170,90]],
    s:[{l:'B',x:140,y:190,w:200,h:160},{l:'A',x:680,y:170,w:190,h:170}],rT:[[520,915],[770,900],[770,650],[770,420],[775,270]],rCT:[[540,150],[610,240],[700,260],[775,270]]},
  nuke:{a:[[660,820,260,120,'T SPAWN'],[560,560,370,260,'OUTSIDE'],[500,330,120,250,'RAMP'],[220,380,100,300,'MAIN'],[310,80,230,150,'CT'],[380,230,80,60],[510,500,110,80],[320,600,200,80]],
    s:[{l:'A',x:310,y:280,w:200,h:170},{l:'B',x:310,y:500,w:200,h:170}],rT:[[790,880],[760,700],[560,600],[560,440],[420,370]],rCT:[[420,150],[420,250],[420,340]]},
  vertigo:{a:[[140,780,230,140,'T SPAWN'],[370,800,420,90],[430,300,130,500,'MID'],[540,260,130,160],[560,60,250,100,'CT'],[130,540,200,90,'B RAMP'],[330,420,120,80]],
    s:[{l:'B',x:150,y:400,w:200,h:150},{l:'A',x:650,y:150,w:200,h:150}],rT:[[250,850],[500,850],[500,500],[560,400],[700,260]],rCT:[[700,110],[740,200],[740,250]]},
  cache:{a:[[120,810,260,130,'T SPAWN'],[130,330,110,480,'HIGHWAY'],[430,330,120,480,'MID'],[560,120,250,150,'CT'],[350,230,230,70],[550,600,130,120,'SUN ROOM'],[380,820,320,90]],
    s:[{l:'A',x:130,y:180,w:220,h:160},{l:'B',x:680,y:540,w:190,h:180}],rT:[[250,880],[180,700],[180,500],[220,290]],rCT:[[640,200],[500,260],[300,265],[230,260]]}
};
const SVG_DEFS='<defs><filter id="bl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter><filter id="bl2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="13"/></filter>'+
  '<pattern id="gp" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M64 0H0V64" fill="none" stroke="rgba(255,255,255,.045)"/></pattern>'+
  '<radialGradient id="gsmk"><stop offset="0" stop-color="#b9c7d1" stop-opacity=".42"/><stop offset=".75" stop-color="#9fb4c2" stop-opacity=".32"/><stop offset="1" stop-color="#00e5ff" stop-opacity=".12"/></radialGradient>'+
  '<radialGradient id="gmol"><stop offset="0" stop-color="#ffd27a" stop-opacity=".95"/><stop offset=".45" stop-color="#ff6a1f" stop-opacity=".75"/><stop offset="1" stop-color="#ff2d2d" stop-opacity=".15"/></radialGradient>'+
  '<filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'+
  '<radialGradient id="vg" cx="50%" cy="50%" r="70%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>';
function realRadar(map){ return !SAMPLE&&D.radars&&D.radars[map]; }
/* Sin radar oficial (web pública): cuadrícula neutra + contorno de las zonas, alineado con las coordenadas reales */
function noRadar(map){
  let s='<rect width="1024" height="1024" fill="#0a0c10"/><rect width="1024" height="1024" fill="url(#gp)"/><g stroke="rgba(255,255,255,.06)" stroke-width="1">';
  for(let i=128;i<1024;i+=128) s+='<line x1="'+i+'" y1="0" x2="'+i+'" y2="1024"/><line x1="0" y1="'+i+'" x2="1024" y2="'+i+'"/>';
  s+='</g>';
  (zonesOf(map)||[]).forEach(z=>{ z.polys.forEach(p=>{ s+='<polygon points="'+polyPts(p)+'" fill="rgba(255,255,255,.025)" stroke="rgba(255,255,255,.16)" stroke-width="2" stroke-dasharray="8 7" stroke-linejoin="round"/>'; });
    const p=z.polys[0], cx=p.reduce((a,q)=>a+q[0],0)/p.length, cy=p.reduce((a,q)=>a+q[1],0)/p.length;
    s+='<text x="'+cx.toFixed(0)+'" y="'+cy.toFixed(0)+'" text-anchor="middle" fill="#8a93a3" fill-opacity=".55" font-size="19" font-weight="700" font-family="Segoe UI,system-ui,sans-serif">'+z.name+'</text>'; });
  return s+'<text x="512" y="1008" text-anchor="middle" fill="#5d6574" font-size="15" font-family="Consolas,monospace">radar oficial no incluido en esta versión · coordenadas reales</text><rect width="1024" height="1024" fill="url(#vg)"/>';
}
function radarInner(map){
  const img=realRadar(map);
  if(img) return '<rect width="1024" height="1024" fill="#0a0c10"/><rect width="1024" height="1024" fill="url(#gp)"/><image href="'+img+'" width="1024" height="1024" style="filter:brightness(1.35) contrast(1.05)"/><rect width="1024" height="1024" fill="url(#vg)"/>';
  if(!SAMPLE) return noRadar(map);   // datos reales sin radar oficial: el esquema vectorial no coincide con sus coordenadas
  const Lo=LAYOUT[map], mc=(MAPS[map]||{}).c||'#8a93a3';
  let s='<rect width="1024" height="1024" fill="#0a0c10"/><rect width="1024" height="1024" fill="url(#gp)"/>';
  if(!Lo) return s+'<text x="512" y="512" text-anchor="middle" fill="'+mc+'" fill-opacity=".2" font-size="110" font-weight="800">'+map.toUpperCase()+'</text>';
  const rects=(arr,extra='')=>arr.map(r=>'<rect x="'+r[0]+'" y="'+r[1]+'" width="'+r[2]+'" height="'+r[3]+'" rx="8"'+extra+'/>').join('');
  const all=[...Lo.a,...Lo.s.map(z=>[z.x,z.y,z.w,z.h])];
  s+='<g stroke="#262c36" stroke-width="7" stroke-linejoin="round" fill="#262c36">'+rects(all)+'</g><g fill="#161a22">'+rects(all)+'</g>';
  s+='<g fill="none" stroke="rgba(255,255,255,.035)" stroke-width="1">'+rects(Lo.a)+'</g>';
  Lo.s.forEach(z=>{ const col=z.l==='A'?'#ff5500':'#00e5ff';
    s+='<rect x="'+z.x+'" y="'+z.y+'" width="'+z.w+'" height="'+z.h+'" rx="10" fill="'+col+'" fill-opacity=".06" stroke="'+col+'" stroke-width="2.5" stroke-dasharray="10 7" stroke-opacity=".85"/>'+
       '<text x="'+(z.x+z.w/2)+'" y="'+(z.y+z.h/2+26)+'" text-anchor="middle" fill="'+col+'" fill-opacity=".5" font-size="78" font-weight="800" font-family="Segoe UI,system-ui,sans-serif">'+z.l+'</text>'+
       '<text x="'+(z.x+z.w/2)+'" y="'+(z.y+18)+'" text-anchor="middle" fill="'+col+'" fill-opacity=".75" font-size="13" font-weight="700" letter-spacing="2" font-family="Consolas,monospace">'+z.l+' SITE</text>'; });
  Lo.a.filter(r=>r[4]).forEach(r=>{ const sp=r[4]==='CT'||r[4]==='T SPAWN', col=r[4]==='CT'?'#00e5ff':r[4]==='T SPAWN'?'#ff5500':'#5d6574';
    s+='<text x="'+(r[0]+r[2]/2)+'" y="'+(r[1]+r[3]/2+5)+'" text-anchor="middle" fill="'+col+'" fill-opacity="'+(sp?.85:.7)+'" font-size="'+(sp?15:12)+'" font-weight="700" letter-spacing="2" font-family="Consolas,monospace">'+r[4]+'</text>'; });
  return s+'<rect width="1024" height="1024" fill="url(#vg)"/>';
}
const WN={ak47:'AK-47',m4a1_silencer:'M4A1-S',m4a1:'M4A4',awp:'AWP',deagle:'Desert Eagle',usp_silencer:'USP-S',glock:'Glock-18',hegrenade:'Granada HE',inferno:'Molotov',molotov:'Molotov',famas:'FAMAS',galilar:'Galil AR',ssg08:'SSG 08',mp9:'MP9',mac10:'MAC-10',p250:'P250',fiveseven:'Five-SeveN',tec9:'Tec-9',aug:'AUG',sg556:'SG 553',knife:'Cuchillo'};
const tyc=t=>/^\dK$/.test(t)?'k'+t[0]:t;
const wn=w=>WN[w]||String(w||'?').toUpperCase();

/* ================= Demos: datos de ejemplo ================= */
let SAMPLE=false, DEMO_STATE={map:null,mode:'both',side:'all',view:'points',layer:'combat',ugr:'all',zone:null};
function polyPos(route,s){
  const seg=[];let tot=0; for(let i=0;i<route.length-1;i++){const d=Math.hypot(route[i+1][0]-route[i][0],route[i+1][1]-route[i][1]);seg.push(d);tot+=d}
  let a=clamp(s)*tot; for(let i=0;i<seg.length;i++){ if(a<=seg[i]||i===seg.length-1){const k=seg[i]?clamp(a/seg[i]):0; return [route[i][0]+(route[i+1][0]-route[i][0])*k,route[i][1]+(route[i+1][1]-route[i][1])*k]} a-=seg[i]; }
  return route[0];
}
const NAMES_A=['zHqdes','Kairo','m0nster','Nexo','Rubio'], NAMES_B=['v1per','Lunar','Draco','sk0rch','Fenix'];
function sampleReplay(map,type,seed){
  const Lo=LAYOUT[map], r=mulberry(seed), myTeam=type==='CLUTCH'?'CT':'T', en=myTeam==='T'?'CT':'T';
  const route=t=>t==='T'?Lo.rT:Lo.rCT, teamOf=i=>i<5?myTeam:en;
  // Guion de bajas: [tiempo, asesino, víctima, arma, hs]
  let ks;
  if(type==='ACE') ks=[[9,0,5,'ak47',1],[11.2,0,6,'ak47',0],[13.4,0,7,'ak47',1],[16,0,8,'ak47',1],[18.8,0,9,'ak47',0]];
  else if(type==='4K') ks=[[8.5,0,5,'awp',0],[11,0,6,'awp',0],[14.2,0,7,'awp',0],[17.5,0,8,'awp',0]];
  else if(type==='CLUTCH') ks=[[2.6,1,8,'m4a1_silencer',1],[4,2,9,'ak47',0],[5,5,1,'ak47',0],[7,6,2,'ak47',1],[8.6,7,3,'ak47',0],[9.8,5,4,'ak47',0],[14,0,5,'m4a1_silencer',1],[17.4,0,6,'m4a1_silencer',0],[20.5,0,7,'m4a1_silencer',1]];
  else ks=[[10,0,5,'hegrenade',0],[11.5,0,6,'inferno',0]];
  const dur=ks[ks.length-1][0]+3, td={}; ks.forEach(k=>td[k[2]]=k[0]);
  const lat=i=>((i%5)-2)*24, delay=i=>(i%5)*1.3;
  const pos=(i,t0)=>{ const t=Math.min(t0,td[i]??1e9), tm=teamOf(i), rt=route(tm);
    let s; if(tm==='T') s=clamp((t-delay(i))/24); else s=(myTeam==='CT'&&i===0?.8:.72)*clamp((t-delay(i))/9);
    const p=polyPos(rt,s); return [p[0]+lat(i)*.9,p[1]+lat(i)*(tm==='T'?.7:-.8)]; };
  const last=Array(10).fill(90), frames=[];
  for(let t=0;t<=dur+1e-6;t+=.25){ const row=[]; for(let i=0;i<10;i++){
    const p=pos(i,t), q=pos(i,t+.3); if(Math.hypot(q[0]-p[0],q[1]-p[1])>.4) last[i]=Math.atan2(-(q[1]-p[1]),q[0]-p[0])*180/Math.PI;
    row.push([Math.round(p[0]),Math.round(p[1]),Math.round(last[i]),(td[i]!==undefined&&t>=td[i])?0:1]); }
    frames.push([+t.toFixed(2),row]); }
  const kills=ks.map(k=>{const a=pos(k[1],k[0]),v=pos(k[2],k[0]);return{t:k[0],a:k[1],v:k[2],ax:Math.round(a[0]),ay:Math.round(a[1]),vx:Math.round(v[0]),vy:Math.round(v[1]),w:k[3],hs:!!k[4]}});
  const players=Array.from({length:10},(_,i)=>({name:i<5?NAMES_A[i]:NAMES_B[i-5],team:teamOf(i),me:i===0}));
  const sp=polyPos(Lo.rCT,.55), mp=polyPos(Lo.rT,.6), site=Lo.s[0]||{x:512,y:512,w:0,h:0}, rd=v=>Math.round(v);
  const utils=[{type:'smoke',t:2,x:rd(sp[0]),y:rd(sp[1]),dur:20},{type:'molo',t:6,x:rd(mp[0]),y:rd(mp[1]),dur:7}];
  const bomb=[{t:myTeam==='T'?Math.max(1,dur-9):0,type:'plant',x:rd(site.x+site.w/2),y:rd(site.y+site.h/2),p:0}];
  return {tickrate:64,step:16,dur,players,frames,kills,utils,bomb};
}
function sampleDemos(){
  const out=[]; let seed=11;
  ['mirage','inferno'].forEach((map,mi)=>{
    const Lo=LAYOUT[map], r=mulberry(seed+=7), kills=[], deaths=[], weapons={ak47:0,m4a1_silencer:0,awp:0,deagle:0,usp_silencer:0,glock:0}, wk=Object.keys(weapons);
    const pick=rt=>{const p=polyPos(rt,.35+r()*.65);return[p[0]+(r()-.5)*70,p[1]+(r()-.5)*70]};
    const rounds=mi?24:26;
    for(let i=0;i<rounds*.85;i++){ const rt=r()>.5?Lo.rT:Lo.rCT, a=pick(rt), v=pick(rt===Lo.rT?Lo.rCT:Lo.rT), w=wk[Math.floor(r()*wk.length)]; weapons[w]++;
      kills.push({x:Math.round(a[0]),y:Math.round(a[1]),vx:Math.round(v[0]),vy:Math.round(v[1]),weapon:w,hs:r()>.5,round:i+1,side:rt===Lo.rT?'T':'CT'}); }
    for(let i=0;i<rounds*.6;i++){ const rt=r()>.5?Lo.rT:Lo.rCT, p=pick(rt); deaths.push({x:Math.round(p[0]),y:Math.round(p[1]),weapon:wk[Math.floor(r()*wk.length)],round:i+1,side:rt===Lo.rT?'T':'CT'}); }
    const utility=[], rs=()=>1+Math.floor(r()*rounds), sdd=()=>r()>.5?'T':'CT', up=()=>{const rt=r()>.5?Lo.rT:Lo.rCT,p=pick(rt);return{x:Math.round(p[0]),y:Math.round(p[1]),round:rs(),side:rt===Lo.rT?'T':'CT',t:+(8+r()*60).toFixed(1)}};
    for(let i=0;i<9;i++) utility.push({type:'smoke',...up()});
    for(let i=0;i<11;i++){ const b=Math.floor(r()*4), n=b+(r()>.6?1:0); utility.push({type:'flash',...up(),blinded:b,blindSec:+(b*(1.8+r()*1.6)).toFixed(1),touched:n,teamBlinded:r()>.85?1:0}); }
    for(let i=0;i<8;i++){ const d=r()>.4?Math.round(8+r()*60):0; utility.push({type:'molo',...up(),dmg:d,hit:d?1+Math.floor(r()*2):0}); }
    for(let i=0;i<6;i++){ const d=r()>.45?Math.round(10+r()*70):0; utility.push({type:'he',...up(),dmg:d,hit:d?1+Math.floor(r()*2):0}); }
    kills.forEach(k=>{k.opening=r()<.22;k.dist=+(4+r()*34).toFixed(1)});
    deaths.forEach(e=>{e.opening=r()<.2;e.traded=r()<.38;e.dist=+(4+r()*34).toFixed(1);e.myWeapon=['ak47','m4a1_silencer','awp','deagle','glock'][Math.floor(r()*5)];e.err=['overpeek','unusedUtil','noFire'].filter(()=>r()<.18)});
    const roundsDetail=[]; for(let i=1;i<=rounds;i++){ const died=r()<.68, o=r(), dur=+(45+r()*65).toFixed(1);
      roundsDetail.push({round:i,side:i<=rounds/2?'T':'CT',won:r()<.55,kills:Math.floor(r()*3),assists:Math.floor(r()*2),died,survived:!died,deathT:died?+(12+r()*(dur-15)).toFixed(1):null,dur,opening:o<.22?'kill':o<.34?'death':o<.67?'team-kill':'team-death',traded:died&&r()<.4,tradeKills:r()<.3?1:0,mateDeaths:Math.floor(r()*4),utilDmg:0,clutch:0,dmg:Math.round(20+r()*140),
        econ:(()=>{const e=i===1||i===13?'pistol':['eco','force','full','full','full'][Math.floor(r()*5)],eq={pistol:850,eco:900,force:2300,full:4500}[e];return {type:e,equip:eq,teamAvg:eq,mates:[eq,eq,eq,eq],flag:e==='force'&&r()<.3?'force-solo':null}})(),
        err:{overpeek:died&&r()<.2,unusedUtil:died&&r()<.3,noFire:died&&r()<.15}}); }
    const hl=(type,round,side,detail,weaps)=>({type,round,side,detail,weapons:weaps,replay:sampleReplay(map,type,seed+round)});
    out.push({file:'ejemplo_'+map+'.dem',map:'de_'+map,date:new Date().toISOString(),rounds,roundsWon:Math.round(rounds*.55),roundsLost:Math.round(rounds*.45),kills,deaths,weapons,
      clutches:{attempts:5,won:2},multi:{k3:4,k4:2,k5:1},utility,roundsDetail,
      highlights:[hl('ACE',11+mi*3,'T','5 kills en la ronda',['ak47']),hl('CLUTCH',19-mi*2,'CT','1v3 ganado',['m4a1_silencer']),hl('4K',6+mi*5,'T','4 kills en la ronda',['awp']),hl('UTIL',14+mi,'T','96 de daño con utilidad',['hegrenade','inferno'])]});
  });
  return out;
}
/* ================= Zonas (callouts) ================= */
function inPoly(x,y,p){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++) if(((p[i][1]>y)!==(p[j][1]>y))&&(x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])) c=!c; return c; }
function zonesOf(map){ return (D.zones&&D.zones[map])||[]; }
function zoneOf(map,x,y){ for(const z of zonesOf(map)) if(z.polys.some(p=>inPoly(x,y,p))) return z.id; return 'other'; }
function zoneName(map,id){ if(id==='other') return 'Otras zonas'; const z=zonesOf(map).find(q=>q.id===id); return z?z.name:id; }
const polyPts=p=>p.map(q=>q.join(',')).join(' ');
/* Atenúa todo salvo la zona seleccionada (para el heatmap principal) */
function zoneShade(map,id){
  const z=zonesOf(map).find(q=>q.id===id); if(!z) return '';
  return '<path fill-rule="evenodd" fill="rgba(4,6,9,.62)" d="M0 0H1024V1024H0Z'+z.polys.map(p=>'M'+p.map(q=>q.join(' ')).join('L')+'Z').join('')+'"/>'+z.polys.map(p=>'<polygon points="'+polyPts(p)+'" fill="none" stroke="#ff5500" stroke-width="4" stroke-linejoin="round" stroke-dasharray="14 8"/>').join('');
}
function zoneStats(ds,map){
  const st={}, ids=[...zonesOf(map).map(z=>z.id),'other']; ids.forEach(id=>st[id]={id,k:0,d:0,fk:0,fd:0,td:0});
  ds.forEach(d=>{
    d.kills.forEach(k=>{ if(k.x==null) return; const z=st[zoneOf(map,k.x,k.y)]; z.k++; if(k.opening) z.fk++; });
    d.deaths.forEach(e=>{ if(e.x==null) return; const z=st[zoneOf(map,e.x,e.y)]; z.d++; if(e.opening) z.fd++; if(e.traded) z.td++; });
  });
  return Object.values(st).filter(z=>z.k+z.d>0).map(z=>{
    const kd=z.d?z.k/z.d:z.k, trade=z.d?z.td/z.d:null, open=z.fk+z.fd?z.fk/(z.fk+z.fd):null, untr=z.d-z.td;
    const cls=z.k>=3&&kd>=1.3?'good':(untr>=2&&trade<.34&&kd<1.3?'bad':'');
    return {...z,name:zoneName(map,z.id),kd,trade,open,untr,cls};
  }).sort((a,b)=>(b.k+b.d)-(a.k+a.d));
}
function activeDemos(){ if(SAMPLE){ SAMPLE_CACHE??=sampleDemos(); return SAMPLE_CACHE; } return (D.demos&&D.demos.demos)||[]; }
let SAMPLE_CACHE=null;

/* ================= Heatmap táctico ================= */
let HM_PTS=[];
const GR_NAMES={smoke:'Humo',flash:'Flash',molo:'Molotov / incendiaria',he:'Granada HE'};
function utilItems(demos,map){ const {side,ugr,zone}=DEMO_STATE; return demos.flatMap(d=>d.utility||[]).filter(u=>u.x!=null&&(side==='all'||u.side===side)&&(ugr==='all'||u.type===ugr)&&(!zone||zoneOf(map,u.x,u.y)===zone)); }
function heatmap(demos,map){
  const {side,mode,view,layer,zone}=DEMO_STATE;
  let s='<svg viewBox="0 0 1024 1024" preserveAspectRatio="xMidYMid slice">'+SVG_DEFS+radarInner(map)+(zone?zoneShade(map,zone):'');
  if(layer==='util'){
    const sc=(MAPS[map]||{}).s||5, items=utilItems(demos,map);
    HM_PTS=items.map(u=>({...u,u:1}));
    const txt=(x,y,t)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#fff" font-size="17" font-weight="800" font-family="Consolas,monospace" stroke="#000" stroke-width="3.5" paint-order="stroke">'+t+'</text>';
    ['smoke','molo','he','flash'].forEach(tp=>HM_PTS.forEach(u=>{
      if(u.type!==tp) return;
      if(tp==='smoke') s+='<circle cx="'+u.x+'" cy="'+u.y+'" r="'+(144/sc).toFixed(1)+'" fill="url(#gsmk)" stroke="rgba(0,229,255,.55)" stroke-width="2"/>';
      else if(tp==='molo') s+='<circle cx="'+u.x+'" cy="'+u.y+'" r="'+(130/sc).toFixed(1)+'" fill="url(#gmol)" filter="url(#glow)"/><circle cx="'+u.x+'" cy="'+u.y+'" r="3.5" fill="#fff" fill-opacity=".85"/>';
      else if(tp==='he') s+='<circle cx="'+u.x+'" cy="'+u.y+'" r="10" fill="rgba(255,77,94,.18)" stroke="#ff4d5e" stroke-width="3"/><circle cx="'+u.x+'" cy="'+u.y+'" r="3" fill="#ff4d5e"/>'+(u.dmg>0?txt(u.x,u.y-15,u.dmg):'');
      else s+=(u.blinded>0?'<circle cx="'+u.x+'" cy="'+u.y+'" r="9" fill="#eab308" stroke="#000" stroke-opacity=".6" stroke-width="2" filter="url(#glow)"/>'+txt(u.x,u.y-14,u.blinded):'<circle cx="'+u.x+'" cy="'+u.y+'" r="8" fill="none" stroke="#eab308" stroke-opacity=".55" stroke-width="2.5" stroke-dasharray="3 3"/>');
    }));
    s+=HM_PTS.map((u,i)=>'<circle class="hit" data-i="'+i+'" cx="'+u.x+'" cy="'+u.y+'" r="'+Math.max(14,u.type==='smoke'?144/sc:0)+'" fill="transparent"/>').join('');
    return s+'</svg><div class="hm-tip"></div>';
  }
  const ok=e=>e.x!=null&&(side==='all'||e.side===side)&&(!zone||zoneOf(map,e.x,e.y)===zone);
  const K=demos.flatMap(d=>d.kills).filter(ok).map(e=>({...e,t:'k'})), De=demos.flatMap(d=>d.deaths).filter(ok).map(e=>({...e,t:'d'}));
  const show=[...(mode!=='deaths'?K:[]),...(mode!=='kills'?De:[])];
  if(view==='density'){
    const layerD=(arr,col)=>{ const g={}; arr.forEach(e=>{const k=(e.x>>5)+','+(e.y>>5);g[k]=(g[k]||0)+1}); const mx=Math.max(1,...Object.values(g));
      return '<g filter="url(#bl2)" style="mix-blend-mode:screen">'+Object.entries(g).map(([k,c])=>{const [a,b]=k.split(',');return '<rect x="'+(a*32-6)+'" y="'+(b*32-6)+'" width="44" height="44" rx="14" fill="'+col+'" fill-opacity="'+(.14+.8*c/mx).toFixed(2)+'"/>'}).join('')+'</g>'; };
    if(mode!=='deaths') s+=layerD(K,'#00e5ff'); if(mode!=='kills') s+=layerD(De,'#ff4d5e'); HM_PTS=[];
  } else {
    HM_PTS=show;
    const glow=(arr,col)=>'<g filter="url(#bl)" style="mix-blend-mode:screen">'+arr.map(e=>'<circle cx="'+e.x+'" cy="'+e.y+'" r="20" fill="'+col+'" fill-opacity=".34"/>').join('')+'</g>';
    if(mode!=='deaths') s+=glow(K,'#00e5ff'); if(mode!=='kills') s+=glow(De,'#ff4d5e');
    s+=show.map((e,i)=>'<circle class="pt" data-i="'+i+'" cx="'+e.x+'" cy="'+e.y+'" r="'+(e.t==='k'?4:3.6)+'" fill="'+(e.t==='k'?'#aef6ff':'#ffb3ba')+'" stroke="#000" stroke-opacity=".55"/><circle class="hit" data-i="'+i+'" cx="'+e.x+'" cy="'+e.y+'" r="11" fill="transparent"/>').join('');
  }
  return s+'</svg><div class="hm-tip"></div>';
}
function utilTip(p){
  const row=(a,b)=>'<div class="row"><span>'+a+'</span><b>'+b+'</b></div>';
  let body='';
  if(p.type==='flash') body=row('Cegó >1.5 s','<span class="'+(p.blinded?'am':'mu')+'">'+p.blinded+' enemigo'+(p.blinded===1?'':'s')+'</span>')+(p.blinded?row('Tiempo medio',f(p.blindSec/p.blinded,1)+' s'):'')+(p.teamBlinded?row('A compañeros','<span class="rd">'+p.teamBlinded+'</span>'):'');
  else if(p.type==='he'||p.type==='molo') body=row('Daño',p.dmg)+row('Enemigos','<span class="'+(p.hit?'am':'mu')+'">'+p.hit+'</span>');
  else body=row('Radio','≈144 u');
  return '<div class="t1"><span class="am">'+GR_NAMES[p.type].toUpperCase()+'</span><span>RONDA '+p.round+' · '+p.side+'</span></div>'+body+(p.t!=null?row('Lanzada a','+'+f(p.t,0)+' s'):'');
}
function bindHeatmap(root){
  const tip=root.querySelector('.hm-tip'); if(!tip) return;
  root.addEventListener('pointermove',e=>{
    const t=e.target.closest&&e.target.closest('.hit'); if(!t){tip.style.opacity=0;return}
    const p=HM_PTS[+t.dataset.i]; if(!p){return}
    const r=root.getBoundingClientRect(), k=p.t==='k';
    tip.innerHTML=p.u?utilTip(p):'<div class="t1"><span class="'+(k?'cy':'rd')+'">'+(k?'KILL':'MUERTE')+'</span><span>RONDA '+p.round+' · '+p.side+'</span></div><div class="t2"><span class="res '+(k?'w':'l')+'">'+(k?'W':'L')+'</span><span>'+wn(p.weapon)+(p.hs?' · HS':'')+'</span></div><div class="row"><span>Duelo</span><b>'+(k?'ganado':'perdido')+'</b></div>';
    tip.style.opacity=1; const x=e.clientX-r.left, y=e.clientY-r.top; tip.style.transform='translate('+(x>r.width*.6?x-tip.offsetWidth-14:x+14)+'px,'+clamp(y-20,4,r.height-90)+'px)';
  });
  root.addEventListener('pointerleave',()=>tip.style.opacity=0);
}
/* Efectividad de la utilidad (filtrada por bando; el filtro de tipo solo afecta al mapa) */
function utilCard(demos,map){
  const side=DEMO_STATE.side, all=demos.flatMap(d=>d.utility||[]).filter(u=>side==='all'||u.side===side);
  const by=t=>all.filter(u=>u.type===t), fl=by('flash'), mo=by('molo'), he=by('he'), sm=by('smoke');
  const pc=(a,b)=>b?Math.round(a/b*100):0, bl=fl.reduce((s,u)=>s+u.blinded,0), ef=fl.filter(u=>u.blinded>0).length;
  const row=(lab,main,sub,pct,col)=>'<div class="ue"><div class="ue-h"><span>'+lab+'</span><b>'+main+'</b></div>'+(pct===null?'':'<div class="bar"><i style="width:'+pct+'%;background:'+col+'"></i></div>')+'<small>'+sub+'</small></div>';
  const mDmg=mo.length?mo.reduce((s,u)=>s+u.dmg,0)/mo.length:0, hDmg=he.length?he.reduce((s,u)=>s+u.dmg,0)/he.length:0;
  return '<div class="glass rv"><div class="card-h"><h2>Efectividad de utilidad · '+map+'</h2><span class="tag"><b>'+all.length+'</b> lanzadas</span></div><div class="ues">'+
    (all.length?
    row('Flashes que cegaron >1.5 s',fl.length?pc(ef,fl.length)+'%':'—',fl.length?ef+' de '+fl.length+' · '+bl+' enemigos cegados ('+f(fl.length?bl/fl.length:0,1)+' por flash)'+(fl.filter(u=>u.teamBlinded).length?' · <span class="rd">'+fl.filter(u=>u.teamBlinded).length+' a compañeros</span>':''):'Sin flashes',fl.length?pc(ef,fl.length):null,'var(--am)')+
    row('Molotovs con daño',mo.length?pc(mo.filter(u=>u.dmg>0).length,mo.length)+'%':'—',mo.length?'Daño medio por molotov: <b>'+f(mDmg,1)+'</b> · '+mo.length+' lanzados':'Sin molotovs',mo.length?pc(mo.filter(u=>u.dmg>0).length,mo.length):null,'#ff6a1f')+
    row('HE con daño',he.length?pc(he.filter(u=>u.dmg>0).length,he.length)+'%':'—',he.length?'Daño medio por HE: <b>'+f(hDmg,1)+'</b> · '+he.length+' lanzadas':'Sin HE',he.length?pc(he.filter(u=>u.dmg>0).length,he.length):null,'#ff4d5e')+
    row('Humos',sm.length,'Radio dibujado a escala real (≈144 u)',null)
    :'<div class="mu">Sin utilidad registrada para este filtro.</div>')+'</div></div>';
}

/* ================= Análisis táctico: aperturas, trades, vida y zonas ================= */
function tacKpis(demos){
  const R=demos.flatMap(d=>d.roundsDetail||[]); if(!R.length) return null;
  const sum=(a,k)=>a.reduce((s,r)=>s+(r[k]||0),0), pct=(a,b)=>b?a/b:null;
  const op=rs=>{ const fk=rs.filter(r=>r.opening==='kill').length, fd=rs.filter(r=>r.opening==='death').length; return {n:rs.length,fk,fd,att:fk+fd,ok:pct(fk,fk+fd),pr:pct(fk+fd,rs.length)}; };
  const tr=rs=>{ const d=rs.filter(r=>r.died), td=d.filter(r=>r.traded).length, md=sum(rs,'mateDeaths'), tk=sum(rs,'tradeKills'); return {d:d.length,td,p:pct(td,d.length),md,tk,mp:md?Math.min(1,tk/md):null}; };
  // Tiempo hasta la muerte SOLO en rondas donde mueres (las rondas sobrevividas/saves no deben sesgar la media), % de rondas sobrevividas y KAST
  const isKast=r=>r.kast!==undefined?r.kast:(r.kills>0||r.assists>0||!r.died||r.traded);
  const t2d=rs=>{ const a=rs.filter(r=>r.died&&r.deathT!=null); return a.length?{n:a.length,t:avg(a.map(r=>r.deathT)),p:avg(a.map(r=>r.deathT/Math.max(r.dur||1,1)))}:null; };
  const survP=rs=>({n:rs.length,s:rs.filter(r=>!r.died).length,p:pct(rs.filter(r=>!r.died).length,rs.length)});
  const kastP=rs=>({n:rs.length,k:rs.filter(isKast).length,p:pct(rs.filter(isKast).length,rs.length)});
  return {rounds:R.length,all:op(R),T:op(R.filter(r=>r.side==='T')),CT:op(R.filter(r=>r.side==='CT')),
    tr:tr(R),trT:tr(R.filter(r=>r.side==='T')),trCT:tr(R.filter(r=>r.side==='CT')),
    t2d:t2d(R),t2dW:t2d(R.filter(r=>r.won===true)),t2dL:t2d(R.filter(r=>r.won===false)),surv:survP(R),survW:survP(R.filter(r=>r.won===true)),survL:survP(R.filter(r=>r.won===false)),
    kast:kastP(R),kastT:kastP(R.filter(r=>r.side==='T')),kastCT:kastP(R.filter(r=>r.side==='CT'))};
}
const pc0=v=>v==null?'—':Math.round(v*100)+'%';
function zoneMap(ds,map,stats){
  const Z=zonesOf(map), sel=DEMO_STATE.zone, cls={}; stats.forEach(z=>cls[z.id]=z.cls);
  const col=c=>c==='good'?'#22c55e':c==='bad'?'#ff4d5e':'#9aa4b5';
  let s='<svg viewBox="0 0 1024 1024" preserveAspectRatio="xMidYMid slice">'+SVG_DEFS+radarInner(map);
  Z.forEach(z=>{ const c=col(cls[z.id]), on=sel===z.id;
    z.polys.forEach(p=>{ s+='<polygon class="zp" data-z="'+z.id+'" points="'+polyPts(p)+'" fill="'+c+'" fill-opacity="'+(on?.36:.12)+'" stroke="'+(on?'#ff5500':c)+'" stroke-width="'+(on?5:2.5)+'" stroke-opacity="'+(on?1:.65)+'" stroke-linejoin="round"/>'; });
    const p=z.polys[0], cx=p.reduce((a,q)=>a+q[0],0)/p.length, cy=p.reduce((a,q)=>a+q[1],0)/p.length;
    s+='<text x="'+cx.toFixed(0)+'" y="'+cy.toFixed(0)+'" text-anchor="middle" fill="#fff" fill-opacity="'+(on?1:.8)+'" font-size="'+(on?25:21)+'" font-weight="800" font-family="Segoe UI,system-ui,sans-serif" stroke="#05070a" stroke-width="5" paint-order="stroke" pointer-events="none">'+z.name+'</text>'; });
  const inSel=e=>!sel||zoneOf(map,e.x,e.y)===sel;
  ds.forEach(d=>{
    d.kills.forEach(k=>{ if(k.x!=null&&inSel(k)) s+='<circle cx="'+k.x+'" cy="'+k.y+'" r="5.5" fill="#aef6ff" stroke="#000" stroke-opacity=".6" stroke-width="1.5" pointer-events="none"/>'; });
    d.deaths.forEach(e=>{ if(e.x!=null&&inSel(e)) s+='<circle cx="'+e.x+'" cy="'+e.y+'" r="5.5" fill="#ff4d5e" stroke="'+(e.traded?'#22c55e':'#000')+'" stroke-opacity="'+(e.traded?1:.6)+'" stroke-width="'+(e.traded?3:1.5)+'" pointer-events="none"/>'; });
  });
  return s+'</svg>';
}
/* ----- Economía, disciplina táctica y duelos por distancia/arma (sobre todas las demos) ----- */
const BUY_NAMES={pistol:'Pistol',eco:'Eco',force:'Force buy',full:'Full buy'};
function roundIds(demos){ const multi=demos.length>1; return demos.flatMap((d,i)=>(d.roundsDetail||[]).map(r=>({...r,rid:(multi?'D'+(i+1)+'·':'')+'R'+r.round}))); }
function economyHtml(demos){
  const R=roundIds(demos).filter(r=>r.econ); if(!R.length) return '';
  const rows=['pistol','eco','force','full'].map(t=>{ const rs=R.filter(r=>r.econ.type===t); if(!rs.length) return '';
    const k=rs.reduce((s,r)=>s+r.kills,0), d=rs.filter(r=>r.died).length, w=rs.filter(r=>r.won===true).length, adr=avg(rs.map(r=>r.dmg||0));
    return '<tr><td>'+BUY_NAMES[t]+'<span class="sm">equipo ~$'+Math.round(avg(rs.map(r=>r.econ.teamAvg)))+'</span></td><td>'+rs.length+'</td><td class="'+(w/rs.length>=.5?'gn':'rd')+'">'+pc0(w/rs.length)+'<span class="sm">'+w+' de '+rs.length+'</span></td><td>'+(d?f(k/d,2):(k?'∞':'—'))+'<span class="sm">'+k+'–'+d+'</span></td><td>'+f(adr,0)+'</td></tr>'; }).join('');
  const bad=R.filter(r=>r.econ.flag);
  const list=bad.length?bad.map(r=>'<div class="r"><b>'+r.rid+'</b> · '+r.side+' · '+(r.econ.flag==='force-solo'?'Compras $'+r.econ.equip+' de equipo con <b>'+r.econ.mates.filter(v=>v<1000).length+' compañeros en eco</b> (&lt;$1000).':'Haces eco ($'+r.econ.equip+') con <b>'+r.econ.mates.filter(v=>v>=EQUIP_FULL).length+' compañeros en full buy</b>.')+'</div>').join(''):'<div class="g">Sin compras descoordinadas detectadas en estas demos.</div>';
  return '<div class="tac-h"><span class="eyebrow">análisis · <b>economía</b></span><h3>Economía y disciplina táctica</h3><span class="mu mono" style="font-size:12px">valor de equipo al acabar el tiempo de compra</span></div>'+
   '<div class="tgrid eq"><div class="glass rv"><div class="card-h"><h2>Rendimiento por estado económico</h2><span class="tag"><b>'+R.length+'</b> rondas</span></div><div class="ztb"><table><tr><th>Ronda</th><th>N</th><th>Win rate</th><th>K–D</th><th>ADR</th></tr>'+rows+'</table></div>'+
   '<div class="eco-bad"><div class="eb-h"><b>Compras descoordinadas</b><span class="tag"><b>'+bad.length+'</b> detectadas</span></div><div class="tins" style="margin-top:8px">'+list+'</div></div>'+
   '<div class="legend">Pistol = rondas 1 y 13. Eco &lt; $'+EQUIP_ECO+', force $'+EQUIP_ECO+'–$'+EQUIP_FULL+', full buy ≥ $'+EQUIP_FULL+' (equipo medio). Descoordinada: tú ≥ $1500 con ≥ 3 compañeros &lt; $1000, o tú &lt; $1000 con ≥ 3 en full buy.</div></div>'+
   duelsCard(demos)+'</div>';
}
const EQUIP_ECO=1500, EQUIP_FULL=3400;
function disciplineHtml(demos){
  const R=roundIds(demos), D2=R.filter(r=>r.died&&r.err); if(!D2.length) return '';
  const card=(key,title,color,rule)=>{ const hit=D2.filter(r=>r.err[key]); const p=hit.length/D2.length;
    return '<div class="glass rv"><div class="card-h"><h2>'+title+'</h2><span class="tag"><b>'+D2.length+'</b> muertes</span></div><div class="tk-big '+color+'">'+hit.length+'<span style="font-size:18px;color:var(--mu)"> / '+D2.length+'</span></div>'+
     '<div class="tk-sub"><b>'+pc0(p)+'</b> de tus muertes. '+rule+'</div><div class="tk-sub" style="margin-top:10px">'+(hit.length?hit.map(r=>'<span class="tag">'+r.rid+'</span>').join(' '):'Ninguna 🎯')+'</div></div>'; };
  return '<div class="tkpi" style="margin-top:16px">'+
    card('overpeek','Over-peek / Greed','rd','Baja y muerte en ≤ 3,5 s sin ningún compañero vivo a ≤ 650 u para hacer trade.')+
    card('unusedUtil','Muerte con utilidad sin usar','am','Mueres pasados 25 s de ronda con humo o flash todavía en el inventario.')+
    card('noFire','Muerte sin disparar','or','Mueres a tiros sin haber disparado en los 2 s previos (crosshair placement / peek predecible).')+'</div>';
}
/** Una sola caja: arma × distancia con la fila "Todas las armas" y el K/D por distancia (sustituye a la tabla de distancias aparte) */
function duelsCard(demos){
  const K=demos.flatMap(d=>d.kills||[]).filter(k=>k.dist!=null), De=demos.flatMap(d=>d.deaths||[]).filter(e=>e.dist!=null); if(!K.length&&!De.length) return '';
  const bk=m=>m<12?'short':m<=25?'mid':'long';
  const WK=['ak47','m4a1_silencer','m4a1','awp','deagle'], wk=w=>WK.includes(w)?w:'other', WN2={ak47:'AK-47',m4a1_silencer:'M4A1-S',m4a1:'M4A4',awp:'AWP',deagle:'Desert Eagle',other:'Otras'};
  const cnt=(b,w)=>({k:K.filter(k=>(!b||bk(k.dist)===b)&&(!w||wk(k.weapon)===w)).length,d:De.filter(e=>(!b||bk(e.dist)===b)&&(!w||wk(e.myWeapon)===w)).length});
  const cell=c=>c.k+c.d?'<span class="'+(c.k>=c.d?'gn':'rd')+'">'+c.k+'–'+c.d+'</span>':'<span class="mu2">·</span>';
  const row=(name,w,cls)=>{const tot=cnt(null,w); if(!tot.k&&!tot.d) return ''; return '<tr class="'+(cls||'')+'"><td>'+name+'</td>'+['short','mid','long'].map(b=>'<td>'+cell(cnt(b,w))+'</td>').join('')+'<td>'+cell(tot)+'</td></tr>'};
  const body=[...WK,'other'].map(w=>row(WN2[w],w)).join('')+row('Todas las armas',null,'tot');
  const kd=['short','mid','long'].map(b=>{const c=cnt(b);return '<div><span>'+({short:'Corto',mid:'Medio',long:'Largo'}[b])+'</span><b class="'+(c.k>=c.d?'gn':'rd')+'">'+(c.d?f(c.k/c.d,2):(c.k?'∞':'—'))+'</b></div>'}).join('');
  return '<div class="glass rv"><div class="card-h"><h2>Duelos por arma y distancia</h2><span class="tag"><b>'+(K.length+De.length)+'</b> duelos</span></div>'+
   '<div class="kdbar"><span class="eyebrow">K/D según distancia</span>'+kd+'</div>'+
   '<div class="ztb"><table><tr><th>Arma</th><th>Corto &lt;12 m</th><th>Medio 12–25</th><th>Largo &gt;25</th><th>Total</th></tr>'+body+'</table></div>'+
   '<div class="legend">Kills–muertes. Distancia 3D atacante→víctima (1 u = 0,01905 m); en las muertes, el arma que llevabas equipada.</div></div>';
}
function tactic(demos,ds,map){
  const K=tacKpis(demos), stats=zoneStats(ds,map), sel=DEMO_STATE.zone;
  const head='<div class="tac-h"><span class="eyebrow">análisis · <b>táctico</b></span><h3>Aperturas, trades y zonas</h3><span class="mu mono" style="font-size:12px">calculado desde tus demos · trade = baja vengada en ≤ 4 s</span></div>';
  if(!K) return head+'<div class="glass rv"><div class="mu">Estas demos se parsearon antes de añadir el detalle por ronda. Ejecuta <span class="mono">npm run demos</span> y recompila para ver este análisis.</div></div>';
  const bar=(v,col)=>'<div class="bar"><i style="width:'+Math.round((v||0)*100)+'%;background:'+col+'"></i></div>';
  const o=K.all, t=K.tr, Q=K.t2d;
  const opRow=(lab,c,cls)=>'<div class="tk-r"><span class="s '+cls+'">'+lab+'</span>'+bar(c.ok,'var(--or)')+'<span><b>'+pc0(c.ok)+'</b> · '+c.fk+'/'+c.att+' <span class="mu2">(abres '+pc0(c.pr)+')</span></span></div>';
  const trRow=(lab,c,cls)=>'<div class="tk-r"><span class="s '+cls+'">'+lab+'</span>'+bar(c.p,'var(--cy)')+'<span><b>'+pc0(c.p)+'</b> · '+c.td+'/'+c.d+'</span></div>';
  const t2dRow=(lab,c,cls)=>'<div class="tk-r"><span class="s '+cls+'">'+lab+'</span>'+bar(c?c.p:0,'var(--am)')+'<span>'+(c?'<b>'+f(c.t,1)+' s</b> · '+pc0(c.p)+' <span class="mu2">(n='+c.n+')</span>':'—')+'</span></div>';
  const survRow=(lab,c,cls)=>'<div class="tk-r"><span class="s '+cls+'">'+lab+'</span>'+bar(c.p,'#22c55e')+'<span><b>'+pc0(c.p)+'</b> · '+c.s+'/'+c.n+'</span></div>';
  const kastRow=(lab,c,cls)=>'<div class="tk-r"><span class="s '+cls+'">'+lab+'</span>'+bar(c.p,'var(--am)')+'<span><b>'+pc0(c.p)+'</b> · '+c.k+'/'+c.n+'</span></div>';
  const kpis='<div class="tkpi">'+
   '<div class="glass rv"><div class="card-h"><h2>Duelos de apertura</h2><span class="tag"><b>'+o.att+'</b> intentos</span></div><div class="tk-big or">'+pc0(o.ok)+'</div><div class="tk-sub">éxito en la primera baja (<b>'+o.fk+' FK</b> vs <b>'+o.fd+' FD</b>). Participas en la apertura en <b>'+pc0(o.pr)+'</b> de tus '+o.n+' rondas.</div>'+
     '<div class="tk-rows">'+opRow('T',K.T,'or')+opRow('CT',K.CT,'cy')+'</div></div>'+
   '<div class="glass rv"><div class="card-h"><h2>Eficiencia de trade</h2><span class="tag"><b>'+t.d+'</b> muertes</span></div><div class="tk-big cy">'+pc0(t.p)+'</div><div class="tk-sub">de tus muertes son vengadas en ≤ 4 s. <b>'+(t.d-t.td)+'</b> muertes aisladas (sin trade).</div>'+
     '<div class="tk-rows">'+trRow('T',K.trT,'or')+trRow('CT',K.trCT,'cy')+'<div class="tk-r"><span class="s">TRADEAS</span>'+bar(t.mp,'#22c55e')+'<span><b>'+pc0(t.mp)+'</b> · '+t.tk+'/'+t.md+'</span></div></div>'+
     '<div class="tk-sub" style="margin-top:8px">Última fila: % de compañeros caídos (mientras vives) a los que haces trade.</div></div>'+
   '<div class="glass rv"><div class="card-h"><h2>KAST y supervivencia</h2><span class="tag"><b>'+K.rounds+'</b> rondas</span></div><div class="tk-big am">'+pc0(K.kast.p)+'</div><div class="tk-sub"><b>KAST</b>: rondas con kill, asistencia, supervivencia o trade (≤ 4 s). Sobrevives <b>'+pc0(K.surv.p)+'</b> de las rondas ('+K.surv.s+' de '+K.surv.n+').</div>'+
     '<div class="tk-rows">'+kastRow('KAST T',K.kastT,'or')+kastRow('KAST CT',K.kastCT,'cy')+survRow('SURV G',K.survW,'cy')+survRow('SURV P',K.survL,'rd')+
     '<div class="tk-r" style="grid-template-columns:1fr;border-top:1px solid var(--bd);padding-top:10px"><span><b>Tiempo medio hasta la muerte</b> <span class="mu2">(solo rondas en las que mueres)</span></span></div>'+t2dRow('TODAS',Q,'am')+t2dRow('GANADAS',K.t2dW,'cy')+t2dRow('PERDIDAS',K.t2dL,'rd')+'</div></div></div>';
  // zonas
  const th='<tr><th>Zona</th><th>Kills</th><th>Muertes</th><th>K/D</th><th>Apertura<br>FK/FD·éxito</th><th>Muertes<br>con trade</th></tr>';
  const rows=stats.map(z=>'<tr data-z="'+z.id+'" tabindex="0" role="button" aria-pressed="'+(sel===z.id)+'" class="'+z.cls+(sel===z.id?' sel':'')+'"><td>'+z.name+'</td><td class="cy">'+z.k+'</td><td class="rd">'+z.d+'</td><td class="'+(z.cls==='good'?'gn':z.cls==='bad'?'rd':'')+'">'+(z.d?f(z.kd,2):(z.k?'∞':'—'))+'</td><td>'+(z.fk+z.fd?z.fk+'/'+z.fd+' · '+pc0(z.open):'<span class="mu2">—</span>')+'</td><td class="'+(z.trade!=null&&z.trade<.34&&z.untr>=2?'rd':'')+'">'+(z.d?pc0(z.trade)+'<span class="sm">'+z.td+' de '+z.d+'</span>':'<span class="mu2">—</span>')+'</td></tr>').join('');
  // lectura automática
  const ins=[]; const worst=[...stats].filter(z=>z.id!=='other'&&z.untr>=2).sort((a,b)=>b.untr-a.untr)[0], best=[...stats].filter(z=>z.id!=='other'&&z.k>=3&&z.cls==='good').sort((a,b)=>b.kd-a.kd)[0];
  if(worst) ins.push('<div class="r">Mueres sin trade sobre todo en <b>'+worst.name+'</b>: <b>'+worst.untr+' de '+worst.d+'</b> muertes sin vengar. Juega más cerca de un compañero o espera su flash antes de pelear ahí.</div>');
  if(best) ins.push('<div class="g">Tu zona fuerte es <b>'+best.name+'</b>: '+best.k+' kills, '+best.d+' muertes (K/D '+(best.d?f(best.kd,2):'∞')+').</div>');
  if(t.p!=null&&t.p<.34&&t.d>=5) ins.push('<div class="r">Solo el <b>'+pc0(t.p)+'</b> de tus muertes se vengan en 4 s: señal de muertes aisladas. Reduce la distancia con tu equipo al entrar.</div>');
  if(o.att>=5&&o.ok!=null) ins.push('<div>'+(o.ok>=.5?'Ganas la apertura el <b>'+pc0(o.ok)+'</b> de las veces: mantén el rol de entry con apoyo de flash.':'Pierdes la apertura el <b>'+pc0(1-o.ok)+'</b> de las veces: apóyate en flash o en un compañero antes de abrir.')+'</div>');
  if(K.won&&K.lost&&K.won.t>K.lost.t+3) ins.push('<div>Vives <b>'+f(K.won.t-K.lost.t,0)+' s</b> más en las rondas ganadas ('+f(K.won.t,0)+' s vs '+f(K.lost.t,0)+' s): morir pronto se paga caro.</div>');
  const zone='<div class="tgrid"><div class="glass rv"><div class="card-h"><h2>Mapa de zonas · '+map+'</h2>'+(sel?'<button class="btn" data-clrz>✕ '+zoneName(map,sel)+'</button>':'<span class="tag">clic en una zona</span>')+'</div><div class="hm zm">'+zoneMap(ds,map,stats)+'</div>'+
    '<div class="legend"><span class="gn">▮ dominas</span> &nbsp; <span class="rd">▮ mueres sin trade</span> &nbsp; <span class="mu">▮ neutra</span> &nbsp;·&nbsp; <span class="cy">● kill</span> &nbsp; <span class="rd">● muerte</span> &nbsp; <span class="gn">◉ con trade</span></div>'+
    '<div class="mu mono" style="font-size:11px;margin-top:8px">'+(SAMPLE?'<span class="am">Datos de ejemplo:</span> el esquema no es el radar oficial y las zonas no se alinean con él; usa tus demos reales.':'Zonas dibujadas a mano sobre el radar oficial: son aproximadas (editables en <span class="mono">zones.mjs</span>).')+'</div></div>'+
    '<div class="glass rv"><div class="card-h"><h2>Desglose por zona</h2><span class="tag"><b>'+ds.length+'</b> demo'+(ds.length===1?'':'s')+' · '+map+'</span></div>'+
    '<div class="ztb"><table>'+th+rows+'</table></div><div class="tins">'+ins.join('')+'</div></div></div>';
  return head+kpis+zone+postplantHtml(ds,map)+economyHtml(demos)+disciplineHtml(demos);
}

/* ----- Post-plant y retake (suma de las demos del mapa seleccionado) ----- */
function ppSum(list){
  const add=(a,b)=>{ for(const k in b){ const v=b[k]; if(typeof v==='number') a[k]=(a[k]||0)+v; else if(Array.isArray(v)) a[k]=(a[k]||[]).concat(v); else if(v&&typeof v==='object') a[k]=add(a[k]||{},v); } return a; };
  return list.reduce((a,p)=>add(a,{t:p.t,ct:p.ct}),{t:{},ct:{}});
}
/** n < 5: solo w/n · 5–9: porcentaje, IC y "muestra pequeña" · ≥ 10: porcentaje e IC */
function ppProp(w,n){
  w=w||0; n=n||0; if(!n) return '<b class="mu">—</b>';
  if(n<5) return '<b>'+w+'/'+n+'</b>';
  const p=wilson95(w,n);
  return '<b>'+Math.round(p.p*100)+'%</b><small>'+w+'/'+n+' · IC '+Math.round(p.lo*100)+'–'+Math.round(p.hi*100)+(n<10?' · <span class="am">muestra pequeña</span>':'')+'</small>';
}
function postplantHtml(ds,map){
  const have=ds.filter(d=>d.postplant&&d.postplant.t&&d.postplant.ct);
  const head=sub=>'<div class="tac-h"><span class="eyebrow">análisis · <b>bomba</b></span><h3>Post-Plant &amp; Retake</h3><span class="mu mono" style="font-size:12px">'+sub+'</span></div>';
  if(!have.length) return head(map)+'<div class="glass rv"><div class="mu">'+(SAMPLE?'Las demos de ejemplo no incluyen datos de post-plant.':'Estas demos no tienen datos de post-plant. Vuelve a analizarlas y recompila.')+'</div></div>';
  const S=ppSum(have.map(d=>d.postplant)), T=S.t, C=S.ct, me=C.me||{}, fuse=have[0].postplant.fuseS||41, rounds=have.reduce((s,d)=>s+(d.rounds||0),0);
  const kv=(a,b)=>'<div class="ins-kv"><span>'+a+'</span><span>'+b+'</span></div>';
  const states=o=>[['adv','Con ventaja'],['even','Igualados'],['dis','En desventaja']].map(([k,l])=>{ const s=(o&&o[k])||{}; return kv(l,ppProp(s.won,s.n)); }).join('');
  const count=(w,n)=>'<b>'+(w||0)+'/'+(n||0)+'</b>';
  const pairs=T.surv||[], km=kmSurvival(pairs,fuse);
  const surv=!pairs.length?'<div class="ins-sub">No estabas vivo en ningún plant T.</div>':
    km.events>=5?kv('Supervivencia media tras plant','<b>'+f(km.rmst,1)+' s</b><small>de '+f(fuse,0)+' s · '+km.events+' muertes en '+km.n+'</small>')+kv('Vivo a los 10 / 20 / 30 s','<b>'+insPct(km.s10)+' · '+insPct(km.s20)+' · '+insPct(km.s30)+'</b>'):
    '<div class="ins-sub">Menos de 5 muertes: casos tras el plant</div><div class="pp-cases">'+pairs.slice(0,12).map(p=>'<span class="tag">'+f(p[0],0)+' s · '+(p[1]?'<span class="rd">muerte</span>':'vivo')+'</span>').join('')+(pairs.length>12?'<span class="tag">+'+(pairs.length-12)+'</span>':'')+'</div>';
  return head('<b>'+have.length+'</b> demo'+(have.length===1?'':'s')+' · <b>'+rounds+'</b> rondas · '+map)+
   '<div class="tgrid eq">'+
   '<div class="glass rv"><div class="card-h"><h2>T · Post-plant</h2><span class="tag"><b>'+(T.plants||0)+'</b> plants</span></div>'+
    (T.plants?kv('Rondas ganadas',ppProp(T.won,T.plants))+states(T.byState)+kv('Plantadas por ti',count(T.plantedByMe,T.plants))+
      '<div class="pp-sec">Tú · vivo en el plant en '+(T.meAliveAtPlant||0)+'</div>'+surv+
      kv('Muertes antes de un defuse',count(T.deathsPreDefuse,T.meAliveAtPlant))+kv('… de ellas disparando (peek aprox.)',count(T.deathsPreDefuseEngaged,T.deathsPreDefuse))+kv('Muertes con &lt; 5 s de mecha (evitables)',count(T.deathsDeadTime,T.meAliveAtPlant))
     :'<div class="mu">Sin plants como T en estas demos.</div>')+'</div>'+
   '<div class="glass rv"><div class="card-h"><h2>CT · Retake</h2><span class="tag"><b>'+(C.plants||0)+'</b> plants rivales</span></div>'+
    (C.plants?kv('Retakes ganados (2+ vivos)',ppProp(C.retakeWon,C.retakeEligible))+states(C.byState)+kv('Desactivadas sobre todos los plants',ppProp(C.allWon,C.plants))+
      kv('Explosión sin intentar desactivar (save)',count(C.saved,C.plants))+
      kv('Rondas perdidas por falta de kit',count(C.kitLossStrict,C.ctLost))+(C.kitLossProbable?kv('Falta de kit probable (sin verificar)',count(C.kitLossProbable,C.ctLost)):'')+
      kv('Intentos de defuse sin kit',count(C.attemptsNoKit,C.defuseAttempts))+
      '<div class="pp-sec">Tú · vivo en el plant en '+(me.aliveAtPlant||0)+'</div>'+
      kv('Desactivadas por ti','<b>'+(me.defused||0)+'</b>')+kv('Intentos tuyos sin kit','<b>'+(me.attemptedNoKit||0)+'</b>')+kv('Perdidas por ir tú sin kit','<b>'+(me.myKitLoss||0)+'</b>')
     :'<div class="mu">Sin plants rivales como CT en estas demos.</div>')+'</div></div>';
}

/* ================= Sección de demos ================= */
function renderDemos(){
  const demos=activeDemos(), host=$('#demos'), hasReal=D.demos&&D.demos.demos&&D.demos.demos.length;
  $('#demoBadge').innerHTML=SAMPLE?'<span class="badge sample">DATOS DE EJEMPLO</span>':hasReal?'<span class="tag"><b>'+D.demos.demos.length+'</b> demos · '+new Date(D.demos.generated).toLocaleDateString('es-ES')+'</span>':'';
  if(!demos.length){
    host.innerHTML='<div class="glass rv empty"><div><span class="eyebrow">demos/ · <b>vacía</b></span><h3>Aún no hay demos analizadas</h3>'+
     '<p>Sube tus <span class="mono">.dem</span> de FACEIT y este panel mostrará tus 4K, aces, clutches, heatmap de kills/muertes por mapa, kills por arma y un reproductor 2D de cada jugada destacada.</p>'+
     '<ol class="steps"><li>Descarga la demo desde la página de la partida en FACEIT (viene como <span class="mono">.dem.zst</span>).</li><li>Ejecuta <span class="mono">npm run manage</span> en tu PC y arrástrala al gestor (también puedes borrar demos ahí).</li><li>Pulsa <span class="mono">Analizar</span> y, para la web pública, <span class="mono">Publicar</span>.</li></ol>'+
     '<button class="btn pri" id="sampleBtn">▶ VER DATOS DE EJEMPLO</button></div>'+
     '<div class="term"><div class="bar2"><i></i><i></i><i></i></div><pre><span class="c"># 1. copia tus demos</span>\n<span class="p">&gt;</span> copy "C:\\Downloads\\*.dem.zst" demos\\\n\n<span class="c"># 2. parsea y compila</span>\n<span class="p">&gt;</span> npm run demos\n<span class="p">&gt;</span> npm run build\n\n<span class="c"># o todo de una vez (API + demos + build)</span>\n<span class="p">&gt;</span> npm run all</pre></div></div>';
    reveal(host); $('#sampleBtn').onclick=()=>{SAMPLE=true;renderDemos()}; return;
  }
  const maps=[...new Set(demos.map(d=>d.map.replace('de_','')))];
  if(!maps.includes(DEMO_STATE.map)) DEMO_STATE.map=maps[0];
  const map=DEMO_STATE.map, ds=demos.filter(d=>d.map.replace('de_','')===map);
  const tot=k=>demos.reduce((s,d)=>s+k(d),0);
  const HLS=demos.flatMap(d=>d.highlights.map(h=>({...h,mapName:d.map,file:d.file})));
  const W={}; ds.forEach(d=>Object.entries(d.weapons).forEach(([k,v])=>W[k]=(W[k]||0)+v)); const wl=Object.entries(W).sort((a,b)=>b[1]-a[1]).slice(0,8), wm=wl[0]?wl[0][1]:1;
  const ctl=(items,key)=>items.map(([v,l])=>'<button class="btn" data-k="'+key+'" data-v="'+v+'" style="'+(DEMO_STATE[key]===v?'border-color:var(--or);background:rgba(255,85,0,.14)':'')+'">'+l+'</button>').join('');
  host.innerHTML=
   '<div class="dstats">'+[['Demos',demos.length,''],['Rondas',tot(d=>d.rounds),''],['4K / Aces',tot(d=>d.multi.k4)+' / '+tot(d=>d.multi.k5),'am'],['Clutches ganados',tot(d=>d.clutches.won)+'/'+tot(d=>d.clutches.attempts),'cy'],['Kills · Muertes',tot(d=>d.kills.length)+' · '+tot(d=>d.deaths.length),'']]
     .map(([l,v,c])=>'<div class="ds rv"><b class="'+c+'">'+v+'</b><span>'+l+'</span></div>').join('')+'</div>'+
   '<div class="dgrid"><div class="glass rv"><div class="card-h"><h2>Heatmap táctico · '+map+'</h2>'+(DEMO_STATE.zone?'<button class="btn" data-clrz>✕ Zona: '+zoneName(map,DEMO_STATE.zone)+'</button>':'')+(SAMPLE?'<button class="btn" id="hideSample">OCULTAR EJEMPLO</button>':'')+'</div>'+
   '<div class="hm-ctl">'+ctl(maps.map(m=>[m,cap(m)]),'map')+'<span style="flex:1"></span>'+ctl([['combat','⚔ Combate (Kills/Muertes)'],['util','✦ Utilidad (Smokes/Flashes/Molos)']],'layer')+'</div>'+
   (DEMO_STATE.layer==='util'
     ? '<div class="hm-ctl">'+ctl([['all','Todas'],['smoke','Smokes'],['flash','Flashes'],['molo','Molos'],['he','HE']],'ugr')+'<span style="flex:1"></span>'+ctl([['all','T+CT'],['T','T'],['CT','CT']],'side')+'</div>'
     : '<div class="hm-ctl">'+ctl([['both','Kills + Muertes'],['kills','Kills'],['deaths','Muertes']],'mode')+'<span style="flex:1"></span>'+ctl([['points','● Puntos'],['density','▦ Densidad']],'view')+ctl([['all','T+CT'],['T','T'],['CT','CT']],'side')+'</div>')+
   '<div class="hm">'+heatmap(ds,map)+'</div><div class="legend">'+(DEMO_STATE.layer==='util'?'<span style="color:#9fb4c2">● humo</span> &nbsp; <span style="color:#ff6a1f">● molotov</span> &nbsp; <span class="am">● flash (n.º = enemigos cegados &gt;1.5 s)</span> &nbsp; <span class="rd">◎ HE (daño)</span>':'<span class="cy">● kills</span> &nbsp; <span class="rd">● muertes</span>')+' &nbsp;·'+(realRadar(map)?' radar oficial de CS2'+(D.radarMeta&&D.radarMeta.patch?' (parche '+D.radarMeta.patch+')':''):(SAMPLE?' esquema táctico orientativo (no es el radar oficial)':' sin radar oficial (zonas orientativas)'))+(DEMO_STATE.view==='points'||DEMO_STATE.layer==='util'?' · pasa el ratón por un punto':'')+'</div></div>'+
   '<div style="display:grid;gap:16px;align-content:start"><div class="glass rv"><div class="card-h"><h2>Highlights</h2><span class="tag"><b>'+HLS.length+'</b> · clic = reproducir</span></div><div class="hl">'+
   (HLS.length?HLS.map((h,i)=>'<button class="hli" data-h="'+i+'"'+(h.replay?'':' disabled')+'><span class="ty '+tyc(h.type)+'">'+h.type+'</span><div class="d">'+h.detail+'<small>'+cap(h.mapName.replace('de_',''))+' · ronda '+h.round+(h.weapons.length?' · '+h.weapons.map(wn).join(', '):'')+'</small></div><span class="sd '+h.side+'">'+h.side+'</span><span class="play">'+(h.replay?'▶':'—')+'</span></button>').join(''):'<div class="mu">Sin highlights en estas demos.</div>')+'</div></div>'+
   (DEMO_STATE.layer==='util'?utilCard(ds,map):'<div class="glass rv"><div class="card-h"><h2>Kills por arma · '+map+'</h2></div><div class="wps">'+
   wl.map(([k,v])=>'<div class="wp"><span>'+wn(k).toUpperCase()+'</span><div class="bar"><i style="width:'+v/wm*100+'%;background:var(--or)"></i></div><b>'+v+'</b></div>').join('')+'</div></div>')+'</div></div>'+tactic(demos,ds,map);
  reveal(host);
  host.querySelectorAll('.hm-ctl .btn').forEach(b=>b.onclick=()=>{DEMO_STATE[b.dataset.k]=b.dataset.v;if(b.dataset.k==='map')DEMO_STATE.zone=null;renderDemos()});
  const pickZone=id=>{DEMO_STATE.zone=DEMO_STATE.zone===id?null:id;renderDemos()};
  host.querySelectorAll('[data-z]').forEach(el=>{ el.onclick=()=>pickZone(el.dataset.z); el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pickZone(el.dataset.z)}}; });
  host.querySelectorAll('[data-clrz]').forEach(b=>b.onclick=()=>{DEMO_STATE.zone=null;renderDemos()});
  host.querySelectorAll('.hli[data-h]').forEach(b=>b.onclick=()=>{const h=HLS[+b.dataset.h]; openPlayer(h,h.mapName,b)});
  const hs=$('#hideSample'); if(hs) hs.onclick=()=>{SAMPLE=false;renderDemos()};
  bindHeatmap(host.querySelector('.hm'));
}

