import type { APIRoute } from 'astro';
import { GUIAS } from '../contenido/guias';
import { urlAbsoluta } from '../contenido/sitio';
import { TEMATICAS } from '../contenido/tematicas';

/**
 * Sitemap XML estático generado en build sin dependencias externas.
 * Excluye explícitamente rutas internas (`noindex`) como `/preview-plantillas` y `/m`.
 */
export const GET: APIRoute = () => {
  const rutas = [
    '/',
    '/crear',
    '/guias',
    ...GUIAS.map((g) => `/guias/${g.slug}`),
    ...TEMATICAS.map((t) => `/vision-board/${t.slug}`),
    '/privacidad',
    '/terminos',
  ];

  const items = rutas
    .map((ruta) => `  <url>\n    <loc>${urlAbsoluta(ruta)}</loc>\n  </url>`)
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
