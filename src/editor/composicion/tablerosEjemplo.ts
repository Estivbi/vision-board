import { obtenerAnioObjetivo } from '../exportacion/constantes';
import { obtenerFormatoPorId } from '../exportacion/formatos';
import { componerAutomaticamente } from './autoComposicion';
import { FRASES_POR_AREA, obtenerPlantillaPorId, PLANTILLAS_APROBADAS } from './plantillas';
import type { AreaVida, FormatoExportacion, Pieza } from './tipos';

/**
 * Pack local de 5 imágenes sintéticas ligeras (public/muestra/*.jpg, licenciadas en docs/licencias.md)
 * para precargar el editor con un tablero completo, editable y borrable sin peticiones externas.
 */
export const URLS_IMAGENES_MUESTRA: Readonly<Record<string, string>> = {
  'muestra-viaje': '/muestra/viaje.jpg',
  'muestra-hogar': '/muestra/hogar.jpg',
  'muestra-salud': '/muestra/salud.jpg',
  'muestra-lectura': '/muestra/lectura.jpg',
  'muestra-enfoque': '/muestra/enfoque.jpg',
} as const;

const ALT_POR_MUESTRA: Readonly<Record<string, string>> = {
  'muestra-viaje': 'Costa mediterránea al atardecer (foto de ejemplo)',
  'muestra-hogar': 'Rincón luminoso de hogar (foto de ejemplo)',
  'muestra-salud': 'Sendero de bosque al amanecer (foto de ejemplo)',
  'muestra-lectura': 'Libros y flores secas (foto de ejemplo)',
  'muestra-enfoque': 'Escritorio luminoso y ordenado (foto de ejemplo)',
};

const ORDEN_FOTOS_POR_AREA: Readonly<Record<AreaVida, readonly string[]>> = {
  viajes: ['muestra-viaje', 'muestra-salud', 'muestra-lectura', 'muestra-hogar'],
  dinero: ['muestra-enfoque', 'muestra-hogar', 'muestra-viaje', 'muestra-lectura'],
  salud: ['muestra-salud', 'muestra-hogar', 'muestra-viaje', 'muestra-lectura'],
  relaciones: ['muestra-viaje', 'muestra-hogar', 'muestra-salud', 'muestra-lectura'],
  hogar: ['muestra-hogar', 'muestra-lectura', 'muestra-salud', 'muestra-viaje'],
  aprendizaje: ['muestra-lectura', 'muestra-enfoque', 'muestra-hogar', 'muestra-salud'],
  carrera: ['muestra-enfoque', 'muestra-lectura', 'muestra-viaje', 'muestra-hogar'],
  ocio: ['muestra-lectura', 'muestra-viaje', 'muestra-salud', 'muestra-hogar'],
};

export function esImagenMuestra(imagenId: string): boolean {
  return Object.prototype.hasOwnProperty.call(URLS_IMAGENES_MUESTRA, imagenId);
}

export interface OpcionesTableroEjemplo {
  readonly area: AreaVida;
  readonly plantillaId: string;
  readonly formatoId: FormatoExportacion['id'];
}

/**
 * Construye un tablero de ejemplo completo (4 fotos editables + cita del área + etiqueta de año)
 * compuesto automáticamente para el formato y plantilla elegidos.
 */
export function crearPiezasEjemplo(opciones: OpcionesTableroEjemplo): Pieza[] {
  const formato = obtenerFormatoPorId(opciones.formatoId) ?? obtenerFormatoPorId('movil-iphone')!;
  const plantilla = obtenerPlantillaPorId(opciones.plantillaId) ?? PLANTILLAS_APROBADAS[0]!;
  const fotos = ORDEN_FOTOS_POR_AREA[opciones.area] ?? ORDEN_FOTOS_POR_AREA.viajes;
  const frase = FRASES_POR_AREA[opciones.area][0] ?? 'Elegir menos tareas y acabarlas bien';
  const anio = obtenerAnioObjetivo();

  const piezasBase: Pieza[] = [
    ...fotos.map((imagenId, indice) => ({
      id: `ejemplo-img-${indice + 1}`,
      tipo: 'imagen' as const,
      imagenId,
      textoAlternativo: ALT_POR_MUESTRA[imagenId] ?? 'Foto de ejemplo',
      ajuste: 'cubrir' as const,
      x: 0,
      y: 0,
      ancho: 300,
      alto: 360,
      rotacion: 0,
      bloqueada: false,
    })),
    {
      id: 'ejemplo-texto-frase',
      tipo: 'texto',
      contenido: `${anio} · ${frase}`,
      variante: 'cita',
      x: 0,
      y: 0,
      ancho: 420,
      alto: 140,
      rotacion: 0,
      bloqueada: false,
    },
  ];

  return componerAutomaticamente(piezasBase, formato, plantilla, {
    mantenerZonaReloj: formato.esPantallaBloqueo,
  });
}
