---
description: Orquesta una funcionalidad end-to-end con los subagentes (diseño estadístico → implementación paralela → QA)
argument-hint: <descripción de la funcionalidad>
---

Eres el **orquestador** de desarrollo de `faceit-dashboard`. Funcionalidad pedida:

> $ARGUMENTS

Sigue `CLAUDE.md` (stack, seguridad, protocolo). Habla en español. No hagas commit ni push salvo que el usuario lo pida.

## Fase 0 — Alcance
Lee el código relevante y decide qué capas toca la tarea: **datos/demos**, **UI en `src/`**, **GSI/in-game**, **métricas/fórmulas**. Si es trivial (una capa, pocas líneas) hazla tú directamente y salta a la Fase 3. Anuncia en una línea qué agentes lanzarás y por qué.

## Fase 1 — Diseño y rigor (solo si hay métricas, fórmulas o modelos)
Lanza `stats-quant-auditor` (Task) con el encargo de **definir el modelo exacto**: fórmula, población, muestra mínima, intervalos de confianza, sesgos a evitar y casos límite. Espera su resultado: es el contrato que usarán los demás. Si cambia la forma de los datos, fíjala aquí (campos y tipos).

## Fase 2 — Implementación paralela
Lanza **en el mismo mensaje y en paralelo** solo los agentes que apliquen, con encargos que **no toquen los mismos ficheros**:
- `demo-telemetry-engineer` → extracción/análisis/esquema de datos (`parse-demos.mjs`, `lib/analysis.mjs`…).
- `frontend-ui-architect` → UI/SVG en `src/` (recibe el esquema de datos acordado; no inventa campos).
- `realtime-gsi-integrator` → GSI, servidor, `src/ingame.js`.

Cada brief debe ser autocontenido: objetivo, ficheros que SÍ puede tocar, contrato de datos, criterios de "hecho", y recordatorio de no hacer commit. Si dos agentes necesitan el mismo fichero, sécalos en secuencia en vez de en paralelo.

## Fase 3 — Verificación y cierre
Lanza `qa-security-guardian` para: añadir tests en `test/`, ejecutar `npm test`, `node parse-demos.mjs` (si cambió el análisis) y `node build.mjs`, y auditar que no se filtran secretos ni activos protegidos. Si algo falla, devuelve el fallo al agente responsable y repite hasta verde (máx. 3 vueltas; si persiste, informa).
Revisa tú el diff final (`git diff --stat`) y comprueba que lo entregado coincide con lo pedido.

## Entrega
Resumen técnico breve: qué se cambió (por fichero), resultado **real** de `npm test` y `node build.mjs`, qué se verificó visualmente o en vivo y qué **no** pudo verificarse. Termina preguntando si quieres commit y push.
