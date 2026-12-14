/**
 * Service Worker ligero para funcionamiento sin conexión del editor (/crear).
 *
 * Estrategia:
 * - Solo intercepta peticiones GET del mismo origen (nunca datos de usuario).
 * - Assets con hash en `/_astro/` e iconos: cache-first con relleno en caché.
 * - Navegación HTML (`/crear`, `/`): network-first con respaldo en caché offline.
 */
const CACHE_NAME = 'vision-board-v2';
const PRECACHE_URLS = [
  '/crear',
  '/manifest.webmanifest',
  '/icons/favicon.svg',
  '/muestra/viaje.jpg',
  '/muestra/hogar.jpg',
  '/muestra/salud.jpg',
  '/muestra/lectura.jpg',
  '/muestra/enfoque.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(
          claves.filter((clave) => clave !== CACHE_NAME).map((clave) => caches.delete(clave)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Assets inmutables de Astro, iconos y pack local de muestras: cache-first.
  if (
    url.pathname.startsWith('/_astro/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/muestra/')
  ) {
    event.respondWith(
      caches.match(request).then(
        (enCache) =>
          enCache ||
          fetch(request).then((respuesta) => {
            if (respuesta.ok) {
              const copia = respuesta.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copia));
            }
            return respuesta;
          }),
      ),
    );
    return;
  }

  // Navegación HTML: network-first con respaldo offline en caché.
  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((respuesta) => {
          if (respuesta.ok && !respuesta.redirected) {
            const copia = respuesta.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copia));
          }
          return respuesta;
        })
        .catch(() => caches.match(request).then((res) => res || caches.match('/crear'))),
    );
  }
});
