/**
 * Configuración central del sitio para metadatos SEO, sitemap, Schema.org y legales.
 *
 * Centralizar dominio y contacto aquí evita repetir el placeholder en múltiples páginas
 * y permite cambiar el dominio definitivo vía `PUBLIC_SITE_URL` antes del lanzamiento.
 */

const urlCruda = import.meta.env.PUBLIC_SITE_URL ?? 'https://visionboard.app';

export const SITE_URL = urlCruda.replace(/\/+$/, '');
export const NOMBRE_SITIO = 'Vision board';
export const TITULAR_PROYECTO = 'Stibios (proyecto personal de Carol)';
export const EMAIL_CONTACTO = import.meta.env.PUBLIC_CONTACT_EMAIL ?? 'hola@visionboard.app';

/** Construye una URL absoluta a partir de una ruta relativa del sitio. */
export function urlAbsoluta(ruta: string): string {
  const normalizada = ruta.startsWith('/') ? ruta : `/${ruta}`;
  return `${SITE_URL}${normalizada}`;
}
