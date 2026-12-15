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

