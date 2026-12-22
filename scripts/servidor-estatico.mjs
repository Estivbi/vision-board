import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

/**
 * Servidor estático mínimo en primer plano para los tests E2E de Playwright.
 * Astro 7 `astro preview` demoniza el proceso y `vite preview` aplica fallback SPA;
 * este servidor sirve `.vercel/output/static` (o `dist/`) con resolución de rutas limpias.
 */

const VERCEL_STATIC_DIR = path.resolve('.vercel/output/static');
const DIST_DIR = existsSync(VERCEL_STATIC_DIR) ? VERCEL_STATIC_DIR : path.resolve('dist');
const DIST_PREFIX = DIST_DIR + path.sep;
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
  let limpio;
  try {
    limpio = decodeURIComponent(urlPath.split('?')[0] || '/');
  } catch {
    return { error: 400 };
  }

  const relativo = limpio.replace(/^\/+/, '');
  const candidato = path.resolve(DIST_DIR, relativo);
  if (candidato !== DIST_DIR && !candidato.startsWith(DIST_PREFIX)) {
    return { error: 403 };
  }

  for (const opcion of [candidato, path.join(candidato, 'index.html')]) {
    try {
      const info = await stat(opcion);
      if (info.isFile()) return { archivo: opcion };
    } catch {
      // Probamos la siguiente opción.
    }
  }
  return { error: 404 };
}

const server = http.createServer(async (req, res) => {
  const resultado = await resolverRuta(req.url || '/');
  if ('error' in resultado) {
    res.writeHead(resultado.error);
    res.end(resultado.error === 400 ? 'Bad Request' : 'Not Found');
    return;
  }
  const ext = path.extname(resultado.archivo).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' });
  createReadStream(resultado.archivo).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Servidor estático E2E escuchando en http://127.0.0.1:${PORT}`);
});
