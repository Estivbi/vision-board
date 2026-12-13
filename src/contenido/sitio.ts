import { HANDLE_INSTAGRAM } from '../editor/exportacion/constantes';

/**
 * Configuración central del sitio para metadatos SEO, sitemap, Schema.org y legales.
 *
 * Usa el dominio real del proyecto en Vercel como valor por defecto (configurable vía
 * `PUBLIC_SITE_URL` al conectar dominio propio) y el handle único de `constantes.ts`.
 */

const urlCruda = import.meta.env.PUBLIC_SITE_URL ?? 'https://vision-board-psi-nine.vercel.app';

export const SITE_URL = urlCruda.replace(/\/+$/, '');
export const NOMBRE_SITIO = 'Vision board';
export const TITULAR_PROYECTO = 'Stibios (proyecto personal de Carol)';
export { HANDLE_INSTAGRAM };
export const URL_INSTAGRAM = 'https://instagram.com/caroldev3';
export const EMAIL_CONTACTO = import.meta.env.PUBLIC_CONTACT_EMAIL ?? '';

/** Construye una URL absoluta normalizada sin barra final (salvo raíz `/`). */
export function urlAbsoluta(ruta: string): string {
  const conBarraInicial = ruta.startsWith('/') ? ruta : `/${ruta}`;
  const normalizada =
    conBarraInicial.length > 1 ? conBarraInicial.replace(/\/+$/, '') : conBarraInicial;
  return `${SITE_URL}${normalizada}`;
}
