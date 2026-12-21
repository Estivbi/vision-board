/**
 * Constantes compartidas entre la vista del editor y el motor de exportación.
 * Centralizar marca de agua, handle, año objetivo y escala tipográfica aquí garantiza
 * fidelidad 1:1 entre el lienzo y el archivo exportado, sin dominios ajenos.
 */

export const HANDLE_INSTAGRAM = '@caroldev3';
export const URL_INSTAGRAM = 'https://instagram.com/caroldev3';
export const DOMINIO_MARCA_AGUA =
  import.meta.env.PUBLIC_WATERMARK_DOMAIN || `stibios · ${HANDLE_INSTAGRAM}`;
export const RUTA_CORTA_MARCA_AGUA = import.meta.env.PUBLIC_WATERMARK_PATH || '';
export const URL_LISTA_ESPERA_PRO = import.meta.env.PUBLIC_PRO_WAITLIST_URL || '';
export const MOSTRAR_PRO_PREVIEW = import.meta.env.PUBLIC_SHOW_PRO_PREVIEW === 'true';

/**
 * Calcula el año objetivo del vision board según la fecha actual:
 * entre octubre y diciembre apunta al año siguiente (temporada de año nuevo);
 * entre enero y septiembre apunta al año en curso.
 */
export function obtenerAnioObjetivo(fecha: Date = new Date()): number {
  const mes = fecha.getMonth(); // 0 = enero, 9 = octubre
  return mes >= 9 ? fecha.getFullYear() + 1 : fecha.getFullYear();
}

/**
 * Límite conservador de píxeles totales para un `<canvas>` en Safari iOS (~16,7 MP).
 * Superarlo puede devolver un canvas vacío en dispositivos móviles.
 */
export const MAX_PIXELES_CANVAS_MOVIL = 16_777_216;

export const TAMANO_FUENTE_TEXTO = {
  titulo: 68,
  cita: 52,
  etiqueta: 34,
} as const;
