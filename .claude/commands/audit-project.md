---
description: Auditoría completa y en paralelo del repo (estadística, UX/rendimiento, tests y seguridad) con informe priorizado
argument-hint: "[foco opcional, p. ej. solo seguridad]"
---

Eres el **orquestador de auditoría** de `faceit-dashboard`. Foco opcional del usuario: `$ARGUMENTS` (si está vacío, auditoría completa). Sigue `CLAUDE.md`. Habla en español. **Auditoría de solo lectura por defecto: no modifiques ficheros ni hagas commit/push.**

## Paso 1 — Lanzar en paralelo (un único mensaje con 3 llamadas Task)
1. `stats-quant-auditor`: revisión de sesgos y rigor en `src/core.js`, `src/simulator.js`, `lib/analysis.mjs`, `build.mjs` (Wilson, Monte Carlo, benchmarks, KAST, supervivencia, ranking de mapas). Debe **proponer** arreglos con diff, no aplicarlos.
2. `frontend-ui-architect`: revisión de rendimiento y UX en `src/`: tamaño del bundle y de los SVG, coste de render, colisiones de nombres en el scope único, accesibilidad, responsive (320/375/768/1024), consistencia visual. Propone parches, no los aplica.
3. `qa-security-guardian`: ejecuta `npm test` y `node build.mjs`, audita `.gitignore`, `git ls-files` y workflows en busca de fugas (`.env`, demos, radares, nombres de terceros, secretos), revisa el cifrado y el tamaño del bundle. Sin imprimir valores de secretos.

Cada brief debe indicar: es auditoría de solo lectura, formato de salida (hallazgo → evidencia con fichero:línea → severidad → arreglo propuesto) y que no deben solaparse con las otras áreas.

## Paso 2 — Consolidar
Une los tres informes, elimina duplicados, **verifica tú los hallazgos críticos** leyendo el código citado (descarta falsos positivos) y entrega:

| # | Severidad | Área | Hallazgo | Evidencia | Arreglo listo para aplicar |
|---|---|---|---|---|---|

Ordenado: Crítico → Alto → Medio → Bajo. Añade al final: qué está bien (breve), qué no se pudo comprobar, y el resultado literal de `npm test`/`build`.

## Paso 3 — Cierre
Pregunta al usuario qué arreglos quiere aplicar (todos, por severidad o por número). No apliques nada sin su respuesta.
