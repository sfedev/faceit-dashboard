const D = /*__DATA__*/null;
/* ================= Config ================= */
const POOL = ['mirage','inferno','nuke','ancient','anubis','dust2','vertigo'];
const MAPS = D.maps; // colores y calibración: ver maps.mjs
const M = D.matches.slice().sort((a,b)=>a.t-b.t);
const L = D.life;
let FILTER = 'all';

function sub(){ return FILTER==='all' ? M : M.slice(-FILTER); }
function compare(){
  if (FILTER==='all') return {cur:M.slice(-20), prev:M.slice(0,-20), lab:'últ. 20 vs resto'};
  return {cur:sub(), prev:M.slice(-2*FILTER,-FILTER), lab:'vs '+FILTER+' previas'};
}

