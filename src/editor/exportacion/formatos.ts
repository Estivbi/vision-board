import type { FormatoExportacion } from '../composicion/tipos';

/**
 * Catálogo único de formatos de exportación definidos en docs/spec.md.
 * Centralizar dimensiones y plan aquí evita duplicar constantes entre la
 * composición automática, la vista previa y el motor de exportación.
 */
export const FORMATOS_EXPORTACION: readonly FormatoExportacion[] = [
  {
    id: 'movil-iphone',
    nombre: 'Móvil · pantalla de bloqueo (iPhone)',
    ancho: 1170,
    alto: 2532,
    orientacion: 'vertical',
    plan: 'gratis',
    esPantallaBloqueo: true,
    salida: 'imagen',
  },
  {
    id: 'movil-android',
    nombre: 'Móvil · Android habitual',
    ancho: 1080,
    alto: 2400,
    orientacion: 'vertical',
    plan: 'gratis',
    esPantallaBloqueo: true,
    salida: 'imagen',
  },
  {
    id: 'movil-generico',
    nombre: 'Stories / Reel 9:16',
    ancho: 1080,
    alto: 1920,
    orientacion: 'vertical',
    plan: 'gratis',
    esPantallaBloqueo: false,
    salida: 'imagen',
  },
  {
    id: 'redes-vertical',
    nombre: 'Compartir en redes',
    ancho: 1080,
    alto: 1350,
    orientacion: 'vertical',
    plan: 'gratis',
    esPantallaBloqueo: false,
    salida: 'imagen',
  },
  {
    id: 'escritorio',
    nombre: 'Escritorio',
    ancho: 1920,
    alto: 1080,
    orientacion: 'horizontal',
    plan: 'gratis',
    esPantallaBloqueo: false,
    salida: 'imagen',
  },
  {
    id: 'tablet',
    nombre: 'Tablet',
    ancho: 1668,
    alto: 2388,
    orientacion: 'vertical',
    plan: 'pro',
    esPantallaBloqueo: false,
    salida: 'imagen',
  },
  {
    id: 'escritorio-qhd',
    nombre: 'Escritorio alta resolución',
    ancho: 2560,
    alto: 1440,
    orientacion: 'horizontal',
    plan: 'pro',
    esPantallaBloqueo: false,
    salida: 'imagen',
  },
  {
    id: 'poster-a3',
    nombre: 'Póster imprimible A3 (300 ppp)',
    ancho: 3508,
    alto: 4961,
    orientacion: 'vertical',
    plan: 'pro',
    esPantallaBloqueo: false,
    salida: 'pdf',
  },
] as const;

const FORMATOS_POR_ID = new Map<FormatoExportacion['id'], FormatoExportacion>(
  FORMATOS_EXPORTACION.map((formato) => [formato.id, formato]),
);

export function obtenerFormatoPorId(id: FormatoExportacion['id']): FormatoExportacion | undefined {
  return FORMATOS_POR_ID.get(id);
}
