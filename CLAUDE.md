# faceit-dashboard — contexto para agentes

Dashboard personal de analítica FACEIT CS2 (jugador **zHqdes**, EU/ES). Se publica cifrado en GitHub Pages
(`sfedev/faceit-dashboard`, rama `main`). Todo el trato con el usuario es **en español**.

## Stack (inviolable)
- **Node.js 24, ESM `.mjs`**. Sin frameworks.
- **Salida final: un único `dashboard.html` autocontenido** (HTML + CSS + JS vanilla + SVG). **Cero dependencias externas en el frontend** (ni CDN, ni librerías de gráficos).
- `build.mjs` genera `dashboard.html` concatenando `src/` en este orden: `core, data, ui, charts, demos, replay2d, simulator, ingame, app` (+ `template.html` y `styles.css`). Todo el JS comparte un único scope: cuidado con colisiones de nombres.
- Servidor local unificado: `serve.mjs` (dashboard, `/manage`, GSI, SSE, simulador, `/api/lobby`); `manage.mjs` exporta `handle`. Escucha solo en `127.0.0.1` y valida Host/Origin.
- Parser de demos: `parse-demos.mjs` con `@laihoe/demoparser2`, caché incremental (clave = hash de `parse-demos.mjs` + `lib/analysis.mjs` + `maps.mjs`). Apoyo: `zones.mjs`, `maps.mjs`, `vpk.mjs`, `vtex.mjs`, `watch-demos.mjs`, `lib/analysis.mjs`.
- GSI en vivo: `lib/gsi.mjs`, `lib/lobby.mjs`, `setup-gsi.mjs`, `src/ingame.js`.
- Cifrado: `lib/crypto.mjs` (AES-256-GCM + PBKDF2) usado por `encrypt-page.mjs` y `radar-pack.mjs`.
- Módulos de `src/`: `core.js` (lógica pura), `data.js`, `ui.js`, `charts.js`, `demos.js`, `replay2d.js`, `simulator.js` (Road to Level 10, Monte Carlo), `ingame.js` (coach en vivo), `app.js`, `template.html`, `styles.css`.
- Estética: fondo `#0b0d10`, naranja `#ff5500`, cian `#00e5ff`, `tabular-nums`, SVG puro. Responsive probado en 320/375/768/1024.
- Convenciones de dominio: coordenadas de demo → espacio radar `0–1024` (`toRadar`); Wingman = `map.mode === 'scrimcomp2v2'`; GSI `map.round` cuenta rondas jugadas (`roundNo = round + 1`).

## Comandos clave
| Comando | Para qué |
|---|---|
| `npm test` (`node --test`) | 25+ tests en `test/core.test.mjs` |
| `node parse-demos.mjs` | analizar `demos/` → `data/demos-parsed.json` (`ANONYMIZE=1` para Teammate/Enemy) |
| `node build.mjs` | generar `dashboard.html` |
| `npm run setup-gsi` | instalar el cfg de CS2 y guardar `GSI_TOKEN` en `.env` |
| `npm run serve` | servidor local en `http://localhost:5177` (la pestaña IN-GAME solo funciona aquí) |
| `npm run pack` | cifrar radares + `data/demos-parsed.json` en `assets/radar.pack` (tras analizar demos o cambiar contraseña) |
| `npm run watch` | vigilar `demos/` y analizar solas |

## Seguridad y privacidad (nunca romper)
- **Nunca commitear** `.env`, `demos/`, `assets/radar/*.png` (material de Valve), `data/raw.json`, `data/demos-parsed.json` ni `data/gsi-bomb.log` (todo ya en `.gitignore`).
- Nombres reales de terceros: **solo dentro de `assets/radar.pack` cifrado**; jamás en JSON/HTML en claro dentro de git. Los tests lo comprueban.
- `FACEIT_API_KEY`, `PAGE_PASSWORD` y `GSI_TOKEN` viven solo en `.env` y en secretos del repo. Nunca en código, `dashboard.html`, logs ni chat.
- GSI es **pasivo, solo lectura**: nada que escriba en el juego. El servidor rechaza Host/Origin ajenos; los POST del simulador exigen `X-Demo-Manager: 1`.
- **Commit, push y cambios de repo/secretos solo si el usuario lo pide explícitamente.** Reescrituras de historial y `--force`: nunca sin permiso.
- Solo detener procesos que hayas arrancado tú.

## Protocolo de delegación
- Tareas de una sola capa y pequeñas: hazlas directamente.
- Tareas transversales o multicapa: delega en los subagentes de `.claude/agents/` con la herramienta `Task` (Agent), **en paralelo cuando las subtareas sean independientes** (no tocan los mismos ficheros ni dependen de resultados ajenos). Dos escritores nunca sobre el mismo fichero.
- Agentes: `demo-telemetry-engineer` (demos/datos), `frontend-ui-architect` (`src/` UI), `realtime-gsi-integrator` (GSI/in-game), `stats-quant-auditor` (rigor estadístico), `qa-security-guardian` (tests/build/seguridad).
- Orquestadores: `/feature-dev <tarea>`, `/audit-project`, `/calibrate-demos`.
- **Cierre obligatorio de cualquier cambio:** `npm test` y `node build.mjs` en verde, e informe honesto de lo verificado y de lo no verificado.
- Los subagentes sin `Bash` (p. ej. `frontend-ui-architect`) no pueden compilar: el orquestador o `qa-security-guardian` verifica por ellos.
