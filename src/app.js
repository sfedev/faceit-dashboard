/* ================= Boot ================= */
function renderData(){ renderKPIs(); renderCharts(); renderRadar(); renderMaps(); renderCoach(); }
renderHero(); renderData(); renderRoad(); renderLast(); renderDemos(); reveal(); numbers($('#hero')); initInGame(); initTabs();
addEventListener('resize',syncFilter);
