import type { APIRoute } from 'astro';
import { urlAbsoluta } from '../contenido/sitio';

/**
 * Genera robots.txt en build usando `urlAbsoluta('/sitemap.xml')` para que siempre
 * coincida con `PUBLIC_SITE_URL` al cambiar de dominio.
 * No bloquea `/preview-plantillas` con Disallow para que los rastreadores lean su meta `noindex`.
 */
export const GET: APIRoute = () => {
  const contenido = `User-agent: *\nAllow: /\n\nSitemap: ${urlAbsoluta('/sitemap.xml')}\n`;
  return new Response(contenido, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
