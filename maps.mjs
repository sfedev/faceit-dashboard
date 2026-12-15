// Parámetros de overview de cada mapa (coordenadas mundo -> radar normalizado 0..1024).
//   px = (x - x0) / scale        py = (y0 - y) / scale
// Compartido por parse-demos.mjs (normaliza al parsear) y build.mjs (colores para el dashboard).
// x0/y0/scale: si existe data/maps-official.json (lo genera extract-radars.mjs desde resource/overviews/*.txt
// del CS2 instalado) esos valores OFICIALES sustituyen a los de abajo, que quedan solo como respaldo.
export const MAPS = {
  mirage:   { c: '#d4a24c', x: -3230, y: 1713, s: 5.0 },
  inferno:  { c: '#e0623a', x: -2087, y: 3870, s: 4.9 },
  nuke:     { c: '#5fb0c9', x: -3453, y: 2887, s: 7.0 },
  ancient:  { c: '#5aa86b', x: -2953, y: 2164, s: 5.0 },
  anubis:   { c: '#c9a35a', x: -2796, y: 3328, s: 5.22 },
  dust2:    { c: '#d9b26a', x: -2476, y: 3239, s: 4.4 },
  vertigo:  { c: '#6d8cff', x: -3168, y: 1762, s: 4.0 },
  overpass: { c: '#4db6a0', x: -4831, y: 1781, s: 5.2 },
  cache:    { c: '#c06c84', x: -2000, y: 3250, s: 5.5 },
  train:    { c: '#9aa0a6', x: -2308, y: 2078, s: 4.082 }
};

import fs from 'fs';
try {
  const o = JSON.parse(fs.readFileSync(new URL('./data/maps-official.json', import.meta.url), 'utf8'));
  for (const [k, v] of Object.entries(o)) if (MAPS[k] && v && v.x != null) Object.assign(MAPS[k], { x: v.x, y: v.y, s: v.s, ctSpawn: v.ctSpawn, tSpawn: v.tSpawn, bombA: v.bombA, bombB: v.bombB });
} catch { /* sin datos oficiales: se usan los de respaldo */ }

export const toRadar = (map, x, y) => {
  const c = MAPS[String(map).replace(/^de_/, '')];
  if (!c || x === null || x === undefined || y === null || y === undefined) return [null, null];
  return [Math.round((x - c.x) / c.s), Math.round((c.y - y) / c.s)];
};
