# zHqdes · FACEIT CS2 Dashboard

Dashboard estático (un solo `dashboard.html`) con tus estadísticas de FACEIT y análisis de demos.

- **Web pública (GitHub Pages):** se reconstruye sola cada 3 h con la API de FACEIT (secreto `FACEIT_API_KEY`).
- **Demos:** viven solo en tu PC (`demos/`, ignoradas por git). `npm run manage` abre el gestor local
  (http://localhost:5178) para subir, analizar, borrar y publicar. A GitHub solo se sube `data/demos-parsed.json`.
- **Radares oficiales de CS2:** `assets/radar/` es material de Valve y no se sube; la web pública usa el esquema vectorial,
  tu copia local (`npm run build`) usa los radares reales (`npm run radars` los extrae de tu CS2).

Comandos: `npm run fetch` · `npm run demos` · `npm run build` · `npm run update` · `npm run manage` · `npm run serve`
