import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

/**
 * Servidor estático mínimo en primer plano para los tests E2E de Playwright.
 * Astro 7 `astro preview` demoniza el proceso y `vite preview` aplica fallback SPA;
 * este servidor sirve `dist/` con resolución de rutas limpias (`/crear` -> `/crear/index.html`).
 */

const DIST_DIR = path.resolve('dist');
const PORT = Number(process.env.PORT ?? 4322);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

async function resolverRuta(urlPath) {
  const limpio = decodeURIComponent(urlPath.split('?')[0] || '/');
  const relativo = limpio.replace(/^\/+/, '');
  const candidato = path.resolve(DIST_DIR, relativo);
  if (!candidato.startsWith(DIST_DIR)) return null;

  for (const opcion of [candidato, path.join(candidato, 'index.html')]) {
    try {
      const info = await stat(opcion);
      if (info.isFile()) return opcion;
    } catch {
      // Probamos la siguiente opción.
    }
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const archivo = await resolverRuta(req.url || '/');
  if (!archivo) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  const ext = path.extname(archivo).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' });
  createReadStream(archivo).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Servidor estático E2E escuchando en http://127.0.0.1:${PORT}`);
});
