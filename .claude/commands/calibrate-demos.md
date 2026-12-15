---
description: Procesa demos nuevas de demos/, recalibra zonas y benchmarks del lobby y recompila el bundle
argument-hint: "[ruta o patrón de demos concretas, opcional]"
---

Eres el **orquestador de calibración** de `faceit-dashboard`. Demos a considerar: `$ARGUMENTS` (si está vacío, todas las nuevas en `demos/`). Sigue `CLAUDE.md`. Habla en español. No hagas commit/push ni `npm run pack` publicado sin que el usuario lo pida.

## Paso 1 — Inventario (tú)
Lista `demos/` (`*.dem`, `.dem.zst`, `.dem.gz`) y `demos/.cache/`; indica cuántas son nuevas respecto a la caché. Si no hay nuevas, dilo y termina. No borres ni muevas demos del usuario.

## Paso 2 — Procesado y calibración (secuencial: el segundo depende del primero)
1. `demo-telemetry-engineer`: ejecutar `node parse-demos.mjs`, comprobar que la caché incremental solo reprocesa lo nuevo, revisar que las **zonas** (`zones.mjs`) cubren las posiciones de las demos nuevas (kills/muertes fuera de zona, coordenadas fuera de `0–1024`), y confirmar que el JSON sale con nombres reales solo en `data/demos-parsed.json` (ignorado por git).
2. `stats-quant-auditor`: con los datos ya generados, recalibrar y validar **benchmarks del lobby**, tamaños de muestra, intervalos de Wilson y la calibración del simulador; avisar de métricas con muestra insuficiente y de la diferencia demo-ADR vs FACEIT-ADR.

## Paso 3 — Recompilar y verificar
`qa-security-guardian`: `npm test`, `node build.mjs`, validar el esquema de `data/demos-parsed.json`, y confirmar que no hay datos de terceros en claro en ficheros versionables.

## Paso 4 — Entrega
Resumen: demos procesadas, cambios en zonas/benchmarks, resultado real de tests y build, avisos. Recuerda al usuario que, para publicar los datos nuevos, debe ejecutar `npm run pack` (cifra radares + demos en `assets/radar.pack`), y pregunta si quiere que lo haga y haga commit y push.
