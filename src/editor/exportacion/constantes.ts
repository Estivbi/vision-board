/**
 * Constantes compartidas entre la vista del editor y el motor de exportación.
 * Centralizar dominio y ruta corta aquí evita duplicaciones y permite cambiar
 * el dominio en un único punto al lanzar (Hito 8).
 */

export const DOMINIO_MARCA_AGUA = 'visionboard.app';
export const RUTA_CORTA_MARCA_AGUA = '/m';

/**
 * Límite conservador de píxeles totales para un `<canvas>` en Safari iOS (~16,7 MP).
 * Superarlo puede devolver un canvas vacío en dispositivos móviles.
 */
export const MAX_PIXELES_CANVAS_MOVIL = 16_777_216;
