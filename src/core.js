const $ = s => document.querySelector(s);
const avg = a => a.length ? a.reduce((s,x)=>s+x,0)/a.length : 0;
const f = (n,p=2) => (+n).toFixed(p);
const clamp = (v,a=0,b=1) => Math.max(a,Math.min(b,v));
const scale = (v,a,b) => clamp((v-a)/(b-a))*100;
const roll = (arr,n) => arr.map((_,i)=>avg(arr.slice(Math.max(0,i-n+1),i+1)));
const dateS = t => new Date(t).toLocaleDateString('es-ES',{day:'2-digit',month:'short'});
const cap = s => s.charAt(0).toUpperCase()+s.slice(1);
const ease = t => 1-Math.pow(1-t,4);
/** PRNG determinista (mulberry32): simulaciones reproducibles */
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/** Escapa texto dinámico antes de insertarlo en HTML */
const htmlSafe = s => String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/** Proporción con IC de Wilson al 95% bilateral (para mostrar; wilsonLower queda para rankings) */
function wilson95(w,n){ if(!n) return {w,n,p:null,lo:0,hi:1}; const z=1.96,p=w/n,z2=z*z,c=(p+z2/(2*n))/(1+z2/n),h=z*Math.sqrt(p*(1-p)/n+z2/(4*n*n))/(1+z2/n); return {w,n,p,lo:Math.max(0,c-h),hi:Math.min(1,c+h)}; }
/** Kaplan–Meier sobre pares [segundos, murió 0|1]; rmst = supervivencia media restringida al horizonte */
function kmSurvival(pairs,horizon){
  const times=[...new Set(pairs.filter(p=>p[1]&&p[0]<=horizon).map(p=>p[0]))].sort((a,b)=>a-b), steps=[];
  let S=1,last=0,area=0,events=0;
  times.forEach(t=>{ const risk=pairs.filter(p=>p[0]>=t).length, d=pairs.filter(p=>p[1]&&p[0]===t).length; area+=S*(t-last); S*=1-d/risk; last=t; events+=d; steps.push([t,S]); });
  area+=S*(horizon-last);
  const at=x=>steps.reduce((s,q)=>q[0]<=x?q[1]:s,1);
  return {n:pairs.length,events,rmst:area,s10:at(10),s20:at(20),s30:at(30)};
}
/** Límite inferior del intervalo de confianza de Wilson para una proporción (z=1.28 ≈ 90% unilateral): evita sobrevalorar muestras pequeñas */
function wilsonLower(wins,n,z=1.28){ if(!n) return 0; const p=wins/n,z2=z*z; return (p+z2/(2*n)-z*Math.sqrt((p*(1-p)+z2/(4*n))/n))/(1+z2/n); }
