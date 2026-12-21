import type { FormatoExportacion, Pieza } from '../composicion/tipos';
import { MAX_PIXELES_CANVAS_MOVIL } from './constantes';
import { calcularZonaSegura } from './zonaSegura';

export interface OpcionesAdaptacion {
  readonly mantenerZonaReloj?: boolean;
  readonly mantenerZonaRelojOrigen?: boolean;
  readonly mantenerZonaRelojDestino?: boolean;
}

export interface TransformacionFormato {
  readonly escala: number;
  readonly origenX: number;
  readonly origenY: number;
  readonly destinoX: number;
  readonly destinoY: number;
}

/**
 * Calcula la transformación uniforme (escala + desplazamiento) que encaja el
 * `areaUtil` de origen dentro del `areaUtil` destino. Permite escalar en bloque
 * coordenadas, tipografía, paddings y marcos con `ctx.scale` sin desbordes.
 */
export function calcularTransformacionFormato(
  formatoOrigen: FormatoExportacion,
  formatoDestino: FormatoExportacion,
  opciones: OpcionesAdaptacion = {},
): TransformacionFormato {
  const relojOrigen =
    opciones.mantenerZonaRelojOrigen ??
    opciones.mantenerZonaReloj ??
    formatoOrigen.esPantallaBloqueo;
  const relojDestino =
    opciones.mantenerZonaRelojDestino ??
    opciones.mantenerZonaReloj ??
    formatoDestino.esPantallaBloqueo;

  if (formatoOrigen.id === formatoDestino.id && relojOrigen === relojDestino) {
    return { escala: 1, origenX: 0, origenY: 0, destinoX: 0, destinoY: 0 };
  }

  const { areaUtil: origen } = calcularZonaSegura(formatoOrigen, {
    mantenerZonaReloj: relojOrigen,
  });
  const { areaUtil: destino } = calcularZonaSegura(formatoDestino, {
    mantenerZonaReloj: relojDestino,
  });

  const escala = Math.min(destino.ancho / origen.ancho, destino.alto / origen.alto);
  const anchoEscalado = origen.ancho * escala;
  const altoEscalado = origen.alto * escala;

  return {
    escala,
    origenX: origen.x,
    origenY: origen.y,
    destinoX: destino.x + (destino.ancho - anchoEscalado) / 2,
    destinoY: destino.y + (destino.alto - altoEscalado) / 2,
  };
}

/**
 * Adapta las coordenadas de un conjunto de piezas del formato en el que se
 * editó el tablero hacia otro formato de exportación (p. ej. de móvil 1170×2532
 * a redes 1080×1350 o escritorio 1920×1080).
 *
 * Invariante: aplica una única escala uniforme (min(sx, sy)) y centra el bloque
 * dentro del `areaUtil` destino para no deformar fotos ni invadir zonas seguras.
 */
export function adaptarPiezasAFormato(
  piezas: readonly Pieza[],
  formatoOrigen: FormatoExportacion,
  formatoDestino: FormatoExportacion,
  opciones: OpcionesAdaptacion = {},
): Pieza[] {
  if (piezas.length === 0) return [];

  const t = calcularTransformacionFormato(formatoOrigen, formatoDestino, opciones);
  if (t.escala === 1 && t.origenX === 0 && t.destinoX === 0) {
    return piezas.map((pieza) => ({ ...pieza }));
  }

  return piezas.map((pieza) => ({
    ...pieza,
    x: Math.round(t.destinoX + (pieza.x - t.origenX) * t.escala),
    y: Math.round(t.destinoY + (pieza.y - t.origenY) * t.escala),
    ancho: Math.max(16, Math.round(pieza.ancho * t.escala)),
    alto: Math.max(16, Math.round(pieza.alto * t.escala)),
  }));
}

/**
 * Calcula un factor de escala <= 1 para garantizar que el `<canvas>` de
 * exportación nunca supere el límite de píxeles de Safari iOS (~16,7 MP).
 */
export function calcularEscalaSeguraCanvas(
  ancho: number,
  alto: number,
  maxPixeles: number = MAX_PIXELES_CANVAS_MOVIL,
): number {
  if (ancho <= 0 || alto <= 0 || maxPixeles <= 0) {
    throw new Error('Las dimensiones del canvas deben ser mayores que cero.');
  }
  const total = ancho * alto;
  if (total <= maxPixeles) return 1;
  return Math.sqrt(maxPixeles / total);
}

export function construirNombreArchivoExportacion(
  formato: FormatoExportacion,
  extension: 'png' | 'jpg',
): string {
  const slugArchivo = formato.id === 'movil-generico' ? 'stories-9x16' : formato.id;
  return `vision-board-${slugArchivo}-${formato.ancho}x${formato.alto}.${extension}`;
}
