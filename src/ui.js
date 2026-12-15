/* ================= Reveal / count-up / spotlight ================= */
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)} }),{threshold:.08}) : null;
function reveal(root=document){
  root.querySelectorAll('.rv:not(.in)').forEach((el,i)=>{ if(!el.style.getPropertyValue('--d')) el.style.setProperty('--d',(i%6)*70+'ms'); io?io.observe(el):el.classList.add('in'); });
}
const nio = 'IntersectionObserver' in window ? new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){count(e.target);nio.unobserve(e.target)} }),{threshold:.2}) : null;
function count(el){
  const v=+el.dataset.v, p=+(el.dataset.p||0), suf=el.dataset.suf||'', dur=1100, t0=performance.now();
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){el.textContent=f(v,p)+suf;return}
  (function step(now){ const k=clamp((now-t0)/dur); el.textContent=f(v*ease(k),p)+suf; if(k<1) requestAnimationFrame(step); })(t0);
}
function numbers(root){ root.querySelectorAll('.num[data-v]').forEach(el=>{ el.textContent=f(0,+(el.dataset.p||0))+(el.dataset.suf||''); nio?nio.observe(el):count(el); }); }
const N = (v,p=0,suf='') => '<span class="num" data-v="'+v+'" data-p="'+p+'" data-suf="'+suf+'">'+f(v,p)+suf+'</span>';
document.addEventListener('pointermove',e=>{
  const c=e.target.closest&&e.target.closest('.glass'); if(!c) return;
  const r=c.getBoundingClientRect(); c.style.setProperty('--mx',(e.clientX-r.left)+'px'); c.style.setProperty('--my',(e.clientY-r.top)+'px');
});


/* ---------- Pestañas de la pantalla principal (una sección a la vez: menos ruido) ----------
 * Los paneles ocultos conservan su ancho (no display:none) para que los gráficos midan bien. */
function initTabs(){
  const nav=$('#tabs'); if(!nav) return; const names=[...nav.querySelectorAll('button')].map(b=>b.dataset.tab);
  const set=(t,push)=>{ if(!names.includes(t)) t=names[0];
    document.querySelectorAll('.tabp').forEach(p=>p.classList.toggle('on',p.dataset.pane===t));
    nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===t));
    try{ sessionStorage.setItem('tab',t); }catch(e){}
    if(push) history.replaceState(null,'','#'+t); reveal(); numbers(document.querySelector('.tabp.on')); };
  nav.addEventListener('click',e=>{ const b=e.target.closest('button'); if(b){ set(b.dataset.tab,true); window.scrollTo({top:0,behavior:'smooth'}); } });
  let saved=''; try{ saved=sessionStorage.getItem('tab')||''; }catch(e){}
  set(location.hash.slice(1)||saved||names[0]);
}
