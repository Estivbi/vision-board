/**
 * Constantes compartidas entre la vista del editor y el motor de exportación.
 * Centralizar dominio, ruta corta y escala tipográfica aquí garantiza fidelidad
 * 1:1 entre lo que ve el usuario en el lienzo y el archivo exportado.
 */

export const DOMINIO_MARCA_AGUA = 'visionboard.app';
export const RUTA_CORTA_MARCA_AGUA = '/m';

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
