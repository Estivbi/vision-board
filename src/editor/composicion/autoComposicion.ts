import { calcularZonaSegura } from '../exportacion/zonaSegura';
import type { FormatoExportacion, OpcionesZonaSegura, Pieza, Plantilla, Rectangulo } from './tipos';

const PATRON_ROTACION_POLAROID = [-1, 0.84, 0.64, -0.76, 0.48, -0.56] as const;

function calcularColumnas(cantidad: number, formato: FormatoExportacion): number {
  if (cantidad <= 1) return 1;
  if (formato.orientacion === 'vertical') {
    if (cantidad <= 6) return 2;
    if (cantidad <= 12) return 3;
    return Math.ceil(Math.sqrt(cantidad));
  }
  if (cantidad === 2) return 2;
  if (cantidad <= 6) return 3;
  if (cantidad <= 12) return 4;
  return Math.ceil(Math.sqrt(cantidad));
}

function calcularProporcionesFila(
  enFila: number,
  indiceFila: number,
  esEditorial: boolean,
): readonly number[] {
  if (esEditorial && enFila === 2) {
    return indiceFila % 2 === 0 ? [0.54, 0.46] : [0.46, 0.54];
  }
  return Array.from({ length: enFila }, () => 1 / enFila);
}

function calcularCeldas(
  cantidad: number,
  areaUtil: Rectangulo,
  formato: FormatoExportacion,
  plantilla: Plantilla,
): Rectangulo[] {
  const columnas = calcularColumnas(cantidad, formato);
  const filas = Math.ceil(cantidad / columnas);
  const gap = Math.max(
    4,
    Math.round(Math.min(areaUtil.ancho, areaUtil.alto) * plantilla.separacionRelativa),
  );

  const altoDisponible = areaUtil.alto - gap * (filas - 1);
  const altoFilaBase = Math.max(1, Math.floor(altoDisponible / filas));
  const esEditorial = plantilla.modo === 'editorial';
  const margenPolaroid = plantilla.modo === 'polaroid' ? 0.04 : 0;

  const celdas: Rectangulo[] = [];
  let cursorY = areaUtil.y;

  for (let fila = 0; fila < filas; fila++) {
    const restantes = cantidad - celdas.length;
    const enFila = Math.min(columnas, restantes);
    const altoFila =
      fila === filas - 1
        ? Math.max(1, areaUtil.y + areaUtil.alto - cursorY)
        : Math.max(1, altoFilaBase);

    const proporciones = calcularProporcionesFila(enFila, fila, esEditorial);
    const anchoDisponible = areaUtil.ancho - gap * (enFila - 1);
    let cursorX = areaUtil.x;

    for (let col = 0; col < enFila; col++) {
      const proporcion = proporciones[col] ?? 1 / enFila;
      const anchoCelda =
        col === enFila - 1
          ? Math.max(1, areaUtil.x + areaUtil.ancho - cursorX)
          : Math.max(1, Math.floor(anchoDisponible * proporcion));

      const insetX = Math.floor(anchoCelda * margenPolaroid);
      const insetY = Math.floor(altoFila * margenPolaroid);

      celdas.push({
        x: cursorX + insetX,
        y: cursorY + insetY,
        ancho: Math.max(1, anchoCelda - insetX * 2),
        alto: Math.max(1, altoFila - insetY * 2),
      });

      cursorX += anchoCelda + gap;
    }

    cursorY += altoFila + gap;
  }

  return celdas;
}

/**
 * Reorganiza las piezas no bloqueadas dentro de la zona segura del formato
 * según el modo de la plantilla (rejilla, editorial o polaroid).
 *
 * Invariantes:
 * - Función pura y determinista: no muta la entrada y devuelve el mismo layout
 *   ante los mismos parámetros.
 * - Las piezas con `bloqueada: true` mantienen exactamente sus coordenadas.
 * - En modos `rejilla` y `editorial`, ninguna pieza se solapa ni invade la zona
 *   del reloj ni la banda inferior de marca de agua.
 */
export function componerAutomaticamente(
  piezas: readonly Pieza[],
  formato: FormatoExportacion,
  plantilla: Plantilla,
  opciones: OpcionesZonaSegura = {},
): Pieza[] {
  if (piezas.length === 0) return [];

  const indicesLibres: number[] = [];
  for (let i = 0; i < piezas.length; i++) {
    if (!piezas[i]!.bloqueada) {
      indicesLibres.push(i);
    }
  }

  if (indicesLibres.length === 0) {
    return piezas.map((pieza) => ({ ...pieza }));
  }

  const { areaUtil } = calcularZonaSegura(formato, opciones);
  const celdas = calcularCeldas(indicesLibres.length, areaUtil, formato, plantilla);

  const resultado: Pieza[] = piezas.map((pieza) => ({ ...pieza }));

  for (let posicion = 0; posicion < indicesLibres.length; posicion++) {
    const indiceOriginal = indicesLibres[posicion]!;
    const pieza = piezas[indiceOriginal]!;
    const celda = celdas[posicion]!;

    const factorRotacion =
      plantilla.modo === 'polaroid'
        ? (PATRON_ROTACION_POLAROID[posicion % PATRON_ROTACION_POLAROID.length] ?? 0)
        : 0;
    const rotacion =
      plantilla.rotacionMaximaGrados > 0
        ? Number((factorRotacion * plantilla.rotacionMaximaGrados).toFixed(1))
        : 0;

    resultado[indiceOriginal] = {
      ...pieza,
      x: celda.x,
      y: celda.y,
      ancho: celda.ancho,
      alto: celda.alto,
      rotacion,
    };
  }

  return resultado;
}
