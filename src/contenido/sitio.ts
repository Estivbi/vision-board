import { HANDLE_INSTAGRAM, URL_INSTAGRAM } from '../editor/exportacion/constantes';

/**
 * Configuración central del sitio para metadatos SEO, sitemap, Schema.org y legales.
 *
 * Usa el dominio real del proyecto en Vercel como valor por defecto (configurable vía
 * `PUBLIC_SITE_URL` al conectar dominio propio) y el handle/URL únicos de `constantes.ts`.
 */

const urlCruda = import.meta.env.PUBLIC_SITE_URL ?? 'https://vision-board-psi-nine.vercel.app';

export const SITE_URL = urlCruda.replace(/\/+$/, '');
export const NOMBRE_SITIO = 'Vision board';
export const URL_STIBIOS = 'https://stibios.com';
export const TITULAR_PROYECTO = 'Stibios (proyecto personal de Carol)';
export { HANDLE_INSTAGRAM, URL_INSTAGRAM };
export const EMAIL_CONTACTO =
  import.meta.env.PUBLIC_CONTACT_EMAIL ?? 'carolinarodriguezdev@gmail.com';

/** Construye una URL absoluta normalizada sin barra final (salvo raíz `/`). */
export function urlAbsoluta(ruta: string): string {
  const conBarraInicial = ruta.startsWith('/') ? ruta : `/${ruta}`;
  const normalizada =
    conBarraInicial.length > 1 ? conBarraInicial.replace(/\/+$/, '') : conBarraInicial;
  return `${SITE_URL}${normalizada}`;
}
