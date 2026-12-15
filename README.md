# zHqdes · FACEIT CS2 Dashboard

Dashboard estático (un solo `dashboard.html`) con tus estadísticas de FACEIT y análisis de demos.

- **Web pública (GitHub Pages):** se reconstruye sola cada 3 h con la API de FACEIT (secreto `FACEIT_API_KEY`).
- **Demos:** viven solo en tu PC (`demos/`, ignoradas por git). `npm run manage` abre el gestor local
  (http://localhost:5178) para subir, analizar, borrar y publicar. A GitHub solo se sube `data/demos-parsed.json`.
- **Radares oficiales y datos de demos:** `assets/radar/` (Valve) y `data/demos-parsed.json` (con los nombres reales de los demás jugadores) NO se suben en claro. Se suben cifrados con la contraseña en `assets/radar.pack`: tras analizar demos nuevas o cambiar `PAGE_PASSWORD`, ejecuta `npm run pack`, haz commit de `radar.pack` y push. El workflow lo descifra al compilar y la web va cifrada. `ANONYMIZE=1 node parse-demos.mjs` sustituye los nombres por Teammate/Enemy.

Comandos: `npm run fetch` · `npm run demos` · `npm run build` · `npm run update` · `npm run manage` · `npm run serve` · `npm test` · `npm run watch` (vigila `demos/` y la carpeta de replays de CS2: al aparecer una `.dem` nueva, la analiza y recompila sola).

Código fuente del dashboard en `src/` (`template.html`, `styles.css` y módulos JS); `build.mjs` los inyecta inline y genera un único `dashboard.html`. Lógica de análisis compartida y testeada en `lib/` + `test/`.

**Acceso privado:** la web pública se publica cifrada (AES-256-GCM, `encrypt-page.mjs`) y pide una contraseña. La contraseña está en el secreto `PAGE_PASSWORD` del repositorio y en tu `.env` local. Para cambiarla: `gh secret set PAGE_PASSWORD` y lanza el workflow.
