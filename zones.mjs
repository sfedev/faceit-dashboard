// Zonas (callouts) por mapa en coordenadas del radar normalizado 0..1024.
// Dibujadas A MANO sobre los radares oficiales de CS2 (assets/radar/de_<mapa>.png), usando como referencia las posiciones
// oficiales de spawns y bombsites de resource/overviews/*.txt. Son aproximaciones: el dashboard las resalta sobre el radar
// para que puedas comprobarlas, y se ajustan aquí. Para revisarlas: node serve.mjs y abre /grid.html?map=<mapa>.
// Orden = prioridad (gana la primera zona que contenga el punto); lo que no cae en ninguna es "Otras zonas".
const R = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export const ZONES = {
  inferno: [
    { id: 'b-site',     name: 'B Site',                polys: [R(418, 70, 225, 230)] },
    { id: 'banana',     name: 'Banana',                polys: [[[395, 660], [395, 505], [470, 420], [560, 340], [640, 300], [640, 350], [560, 430], [510, 500], [500, 660]]] },
    { id: 't-spawn',    name: 'T Spawn / Rampas',      polys: [R(60, 600, 260, 260)] },
    { id: 'apartments', name: 'Apartments',            polys: [R(320, 680, 170, 200)] },
    { id: 'mid',        name: 'Mid / Top Mid',         polys: [R(490, 620, 210, 230)] },
    { id: 'arch',       name: 'Arch / Library / CT',   polys: [R(740, 230, 230, 260)] },
    { id: 'a-appr',     name: 'Acceso A (Graveyard / Boiler)', polys: [R(690, 490, 240, 110)] },
    { id: 'a-site',     name: 'A Site / Pit',          polys: [R(700, 600, 270, 300)] }
  ],
  mirage: [
    { id: 'b-site',   name: 'B Site',                 polys: [R(110, 150, 290, 210)] },
    { id: 'b-appr',   name: 'Acceso a B (oeste)',     polys: [R(160, 380, 200, 130), R(280, 480, 110, 180)] },
    { id: 'ct',       name: 'CT Spawn',               polys: [R(230, 640, 260, 150)] },
    { id: 'a-site',   name: 'A Site',                 polys: [R(470, 680, 190, 170)] },
    { id: 'a-appr',   name: 'Acceso a A (este)',      polys: [R(640, 650, 240, 190)] },
    { id: 'mid',      name: 'Mid',                    polys: [R(380, 300, 180, 350)] },
    { id: 't-lane',   name: 'T Spawn / Carril este',  polys: [R(820, 200, 150, 480)] },
    { id: 'top-lane', name: 'Carril norte',           polys: [R(400, 130, 400, 170)] }
  ],
  dust2: [
    { id: 'a-site',    name: 'A Site',                polys: [R(700, 90, 220, 170)] },
    { id: 'long-a',    name: 'Long A',                polys: [R(820, 260, 150, 430), R(680, 450, 170, 240)] },
    { id: 'ct',        name: 'CT Spawn / Short A',    polys: [R(560, 120, 200, 260)] },
    { id: 'b-site',    name: 'B Site',                polys: [R(60, 20, 260, 280)] },
    { id: 'b-tunnels', name: 'B Tunnels',             polys: [R(100, 420, 250, 320)] },
    { id: 'mid',       name: 'Mid',                   polys: [R(480, 330, 130, 360)] },
    { id: 't-spawn',   name: 'T Spawn',               polys: [R(60, 740, 640, 270)] }
  ],
  ancient: [
    { id: 'a-site', name: 'A Site',            polys: [R(190, 150, 260, 230)] },
    { id: 'donut',  name: 'Donut / Acceso A',  polys: [R(250, 380, 170, 150)] },
    { id: 'ct',     name: 'CT Spawn',          polys: [R(440, 60, 160, 190)] },
    { id: 'mid',    name: 'Mid',               polys: [R(430, 250, 150, 280)] },
    { id: 'temple', name: 'Temple',            polys: [R(540, 500, 180, 120)] },
    { id: 'b-site', name: 'B Site / Main',     polys: [R(640, 230, 250, 300)] },
    { id: 'cave',   name: 'Cave / Ruta oeste', polys: [R(150, 560, 320, 330)] },
    { id: 't',      name: 'T Spawn',           polys: [R(420, 790, 180, 160)] }
  ],
  anubis: [
    { id: 'ne-site', name: 'Sitio NE',          polys: [R(680, 170, 200, 200)] },
    { id: 'ne-main', name: 'Acceso NE / Canal', polys: [R(660, 330, 230, 420)] },
    { id: 'ct',      name: 'CT Spawn',          polys: [R(350, 170, 200, 140)] },
    { id: 'w-site',  name: 'Sitio O',           polys: [R(270, 430, 200, 220)] },
    { id: 'w-main',  name: 'Acceso O',          polys: [R(150, 640, 260, 200)] },
    { id: 'mid',     name: 'Mid',               polys: [R(480, 330, 200, 330)] },
    { id: 't',       name: 'T Spawn',           polys: [R(370, 860, 230, 120)] }
  ],
  nuke: [
    { id: 't',       name: 'T Spawn',            polys: [R(150, 470, 260, 170)] },
    { id: 'sites',   name: 'Sitios A / B',       polys: [R(520, 440, 140, 240)] },
    { id: 'lobby',   name: 'Lobby (norte)',      polys: [R(520, 270, 160, 170)] },
    { id: 'ct',      name: 'CT Spawn',           polys: [R(720, 430, 290, 150)] },
    { id: 'secret',  name: 'Secret / Silo',      polys: [R(680, 620, 130, 150)] },
    { id: 'outside', name: 'Outside',            polys: [R(390, 440, 330, 340)] }
  ]
};

const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (((p[i][1] > y) !== (p[j][1] > y)) && (x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) c = !c; return c; };
export const zoneOf = (map, x, y) => { for (const z of ZONES[map] || []) if (z.polys.some(p => inPoly(x, y, p))) return z.id; return 'other'; };
