/* ================= Boot ================= */
function renderData(){ renderKPIs(); renderCharts(); renderRadar(); renderMaps(); renderCoach(); }
renderHero(); renderData(); renderSynergy(); renderHalves(); renderRoad(); renderLast(); renderDemos(); reveal(); numbers($('#hero')); initInGame(); initTabs();
addEventListener('resize',syncFilter);
