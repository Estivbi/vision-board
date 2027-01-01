import { calcularZonaSegura } from '../exportacion/zonaSegura';
import type { FormatoExportacion, OpcionesZonaSegura, Pieza, Plantilla, Rectangulo } from './tipos';

export const MAX_PIEZAS_AUTO_COMPOSICION = 24;

const PATRON_ROTACION_POLAROID = [-1, 0.84, 0.64, -0.76, 0.48, -0.56] as const;

function intersectan(a: Rectangulo, b: Rectangulo): boolean {
  return a.x < b.x + b.ancho && a.x + a.ancho > b.x && a.y < b.y + b.alto && a.y + a.alto > b.y;
}

function areaInterseccion(a: Rectangulo, b: Rectangulo): number {
  const solapeX = Math.max(0, Math.min(a.x + a.ancho, b.x + b.ancho) - Math.max(a.x, b.x));
  const solapeY = Math.max(0, Math.min(a.y + a.alto, b.y + b.alto) - Math.max(a.y, b.y));
  return solapeX * solapeY;
}

/**
 * Calcula el rectángulo envolvente (axis-aligned bounding box) de una caja
 * rotada `grados` alrededor de su centro geométrico.
 */
export function calcularBoundingBoxRotado(caja: Rectangulo, grados: number): Rectangulo {
  if (grados === 0) return caja;
  const rad = (Math.abs(grados) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const anchoRotado = caja.ancho * cos + caja.alto * sin;
  const altoRotado = caja.ancho * sin + caja.alto * cos;
  const cx = caja.x + caja.ancho / 2;
  const cy = caja.y + caja.alto / 2;

  return {
    x: cx - anchoRotado / 2,
    y: cy - altoRotado / 2,
    ancho: anchoRotado,
    alto: altoRotado,
  };
}

/**
 * Encoge uniformemente una caja alrededor de su centro para que, al rotarla
 * `grados`, su bounding box permanezca íntegramente dentro de la celda original.
 */
function ajustarCajaParaRotacion(celda: Rectangulo, grados: number): Rectangulo {
  if (grados === 0) return celda;
  const bbox = calcularBoundingBoxRotado(celda, grados);
  const escala = Math.min(celda.ancho / bbox.ancho, celda.alto / bbox.alto, 1);
  const nuevoAncho = Math.max(1, Math.floor(celda.ancho * escala));
  const nuevoAlto = Math.max(1, Math.floor(celda.alto * escala));
  const dx = Math.floor((celda.ancho - nuevoAncho) / 2);
  const dy = Math.floor((celda.alto - nuevoAlto) / 2);

  return {
    x: celda.x + dx,
    y: celda.y + dy,
    ancho: nuevoAncho,
    alto: nuevoAlto,
  };
}

function calcularColumnas(cantidad: number, formato: FormatoExportacion): number {
  if (cantidad <= 1) return 1;
  if (formato.orientacion === 'vertical') {
    // 2 piezas en vertical se ven mucho mejor apiladas (1×2) que en dos tiras estrechas (2×1).
    if (cantidad === 2) return 1;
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
  if (esEditorial && enFila === 3) {
    const patrones = [
      [0.38, 0.3, 0.32],
      [0.3, 0.38, 0.32],
      [0.32, 0.3, 0.38],
    ] as const;
    return patrones[indiceFila % patrones.length]!;
  }
  return Array.from({ length: enFila }, () => 1 / enFila);
}

/**
 * Intercala fotos y tarjetas de texto de forma equilibrada cuando conviven ambos tipos,
 * evitando el efecto plano de «todas las fotos arriba y todos los textos abajo».
 */
function intercalarImagenesYTextos(
  indicesLibres: readonly number[],
  piezas: readonly Pieza[],
): number[] {
  const titulos: number[] = [];
  const imagenes: number[] = [];
  const textosYOtros: number[] = [];

  for (const idx of indicesLibres) {
    const pieza = piezas[idx]!;
    if (pieza.tipo === 'texto' && pieza.variante === 'titulo') {
      titulos.push(idx);
    } else if (pieza.tipo === 'imagen') {
      imagenes.push(idx);
    } else {
      textosYOtros.push(idx);
    }
  }

  if (imagenes.length === 0 || textosYOtros.length === 0) {
    return [...titulos, ...imagenes, ...textosYOtros];
  }

  const totalResto = imagenes.length + textosYOtros.length;
  const resultado: number[] = [...titulos];
  let iImg = 0;
  let iTxt = 0;

  for (let pos = 0; pos < totalResto; pos++) {
    const restantesImg = imagenes.length - iImg;
    const restantesTxt = textosYOtros.length - iTxt;
    if (restantesImg === 0) {
      resultado.push(textosYOtros[iTxt++]!);
    } else if (restantesTxt === 0) {
      resultado.push(imagenes[iImg++]!);
    } else {
      const progresoImg = iImg / imagenes.length;
      const progresoTxt = iTxt / textosYOtros.length;
      if (progresoImg <= progresoTxt) {
        resultado.push(imagenes[iImg++]!);
      } else {
        resultado.push(textosYOtros[iTxt++]!);
      }
    }
  }

  return resultado;
}

function construirRejilla(
  columnas: number,
  filas: number,
  maxCeldas: number,
  areaUtil: Rectangulo,
  plantilla: Plantilla,
): Rectangulo[] {
  const gap = Math.max(
    1,
    Math.round(Math.min(areaUtil.ancho, areaUtil.alto) * plantilla.separacionRelativa),
  );
  const altoDisponible = areaUtil.alto - gap * (filas - 1);
  const altoFilaBase = Math.max(1, Math.floor(altoDisponible / filas));
  const esEditorial = plantilla.modo === 'editorial';

  const celdas: Rectangulo[] = [];
  let cursorY = areaUtil.y;

  for (let fila = 0; fila < filas && celdas.length < maxCeldas; fila++) {
    const restantes = maxCeldas - celdas.length;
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

      celdas.push({
        x: cursorX,
        y: cursorY,
        ancho: anchoCelda,
        alto: altoFila,
      });

      cursorX += anchoCelda + gap;
    }

    cursorY += altoFila + gap;
  }

  return celdas;
}

/**
 * Encuentra suficientes celdas libres dentro de `areaUtil` sin solapar ningún
 * rectángulo bloqueado. Si la rejilla base no deja bastantes huecos libres,
 * subdivide la rejilla progresivamente hasta encontrar sitio.
 */
function calcularCeldasSinSolape(
  cantidadLibres: number,
  bloqueadas: readonly Rectangulo[],
  areaUtil: Rectangulo,
  formato: FormatoExportacion,
  plantilla: Plantilla,
): Rectangulo[] {
  const colsBase = calcularColumnas(cantidadLibres, formato);
  const filasBase = Math.ceil(cantidadLibres / colsBase);

  if (bloqueadas.length === 0) {
    return construirRejilla(colsBase, filasBase, cantidadLibres, areaUtil, plantilla);
  }

  for (let extra = 0; extra <= 6; extra++) {
    const cols = colsBase + Math.floor(extra / 2);
    const filas = filasBase + Math.ceil(extra / 2);
    const candidatas = construirRejilla(cols, filas, cols * filas, areaUtil, plantilla);
    const disponibles = candidatas.filter(
      (celda) => !bloqueadas.some((bloqueada) => intersectan(celda, bloqueada)),
    );
    if (disponibles.length >= cantidadLibres) {
      return disponibles.slice(0, cantidadLibres);
    }
  }

  // Respaldo extremo: si las bloqueadas cubren casi todo el lienzo, devuelve las
  // celdas de la rejilla base para no perder piezas.
  return construirRejilla(colsBase, filasBase, cantidadLibres, areaUtil, plantilla);
}

/**
 * Reorganiza las piezas no bloqueadas dentro de la zona segura del formato
 * según el modo de la plantilla (rejilla, editorial o polaroid).
 *
 * Invariantes:
 * - Función pura y determinista: no muta la entrada y devuelve el mismo layout
 *   ante los mismos parámetros.
 * - Las piezas con `bloqueada: true` mantienen exactamente sus coordenadas y se
 *   respetan como obstáculos para evitar solapes con las piezas libres.
 * - Todas las piezas compuestas (incluido su bounding box rotado en modo polaroid)
 *   permanecen íntegramente dentro de `areaUtil`, respetando la zona del reloj.
 */
export function componerAutomaticamente(
  piezas: readonly Pieza[],
  formato: FormatoExportacion,
  plantilla: Plantilla,
  opciones: OpcionesZonaSegura = {},
): Pieza[] {
  if (piezas.length === 0) return [];
  if (piezas.length > MAX_PIEZAS_AUTO_COMPOSICION) {
    throw new Error(
      `La composición automática admite un máximo de ${MAX_PIEZAS_AUTO_COMPOSICION} piezas.`,
    );
  }

  const indicesLibres: number[] = [];
  const obstaculosBloqueados: Rectangulo[] = [];

  for (let i = 0; i < piezas.length; i++) {
    const pieza = piezas[i]!;
    if (pieza.bloqueada) {
      obstaculosBloqueados.push(calcularBoundingBoxRotado(pieza, pieza.rotacion));
    } else {
      indicesLibres.push(i);
    }
  }

  if (indicesLibres.length === 0) {
    return piezas.map((pieza) => ({ ...pieza }));
  }

  const { areaUtil } = calcularZonaSegura(formato, opciones);
  const celdas = calcularCeldasSinSolape(
    indicesLibres.length,
    obstaculosBloqueados,
    areaUtil,
    formato,
    plantilla,
  );

  const indicesOrdenados = intercalarImagenesYTextos(indicesLibres, piezas);
  const resultado: Pieza[] = piezas.map((pieza) => ({ ...pieza }));

  for (let posicion = 0; posicion < indicesOrdenados.length; posicion++) {
    const indiceOriginal = indicesOrdenados[posicion]!;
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

    const cajaAjustada = ajustarCajaParaRotacion(celda, rotacion);

    resultado[indiceOriginal] = {
      ...pieza,
      x: cajaAjustada.x,
      y: cajaAjustada.y,
      ancho: cajaAjustada.ancho,
      alto: cajaAjustada.alto,
      rotacion,
    };
  }

  return resultado;
}

export interface TamanoDeseado {
  readonly ancho: number;
  readonly alto: number;
}

export interface ResultadoHuecoLibre extends Rectangulo {
  readonly rotacion: number;
}

/**
 * Calcula un tamaño con jerarquía editorial según el número de piezas ya
 * presentes y la plantilla, evitando que todas las fotos entren idénticas.
 */
function variarTamanoCreativo(
  tamanoDeseado: TamanoDeseado,
  indicePieza: number,
  areaUtil: Rectangulo,
  plantilla: Plantilla,
): TamanoDeseado {
  const ratio = Math.max(
    0.55,
    Math.min(1.55, tamanoDeseado.alto / Math.max(1, tamanoDeseado.ancho)),
  );

  if (plantilla.modo === 'rejilla' && indicePieza === 0) {
    // En Nocturno OLED / rejilla, la primera pieza actúa como cabecera panorámica.
    const ancho = Math.round(areaUtil.ancho * 0.94);
    const alto = Math.min(Math.round(areaUtil.alto * 0.32), Math.round(ancho * 0.56));
    return { ancho, alto };
  }

  // Factores de escala variados para romper la uniformidad (protagonista, acento, equilibrio).
  const factoresAncho =
    plantilla.modo === 'editorial'
      ? [0.54, 0.41, 0.44, 0.51, 0.42, 0.48]
      : plantilla.modo === 'polaroid'
        ? [0.52, 0.45, 0.47, 0.43, 0.49, 0.44]
        : [0.48, 0.46, 0.48, 0.46, 0.45, 0.45];

  const factor = factoresAncho[indicePieza % factoresAncho.length] ?? 0.46;
  const ancho = Math.max(96, Math.min(areaUtil.ancho, Math.round(areaUtil.ancho * factor)));
  const altoMax = Math.round(areaUtil.alto * (indicePieza === 0 ? 0.48 : 0.38));
  const alto = Math.max(96, Math.min(altoMax, Math.round(ancho * ratio)));

  return { ancho, alto };
}

/**
 * Busca el mejor hueco libre dentro de `areaUtil` para colocar una pieza nueva
 * con composición creativa (balance visual entre cuadrantes, ritmo de tamaños
 * y rotación acotada en modo polaroid) sin solapar piezas existentes.
 */
export function encontrarHuecoLibre(
  piezasExistentes: readonly Pieza[],
  tamanoDeseado: TamanoDeseado,
  formato: FormatoExportacion,
  plantilla: Plantilla,
  opciones: OpcionesZonaSegura = {},
): ResultadoHuecoLibre {
  const { areaUtil } = calcularZonaSegura(formato, opciones);
  const indicePieza = piezasExistentes.length;
  const gap = Math.max(
    8,
    Math.round(Math.min(areaUtil.ancho, areaUtil.alto) * plantilla.separacionRelativa),
  );

  const rotacion =
    plantilla.modo === 'polaroid' && plantilla.rotacionMaximaGrados > 0
      ? Number(
          (
            (PATRON_ROTACION_POLAROID[indicePieza % PATRON_ROTACION_POLAROID.length] ?? 0) *
            plantilla.rotacionMaximaGrados
          ).toFixed(1),
        )
      : 0;

  const tamanoConRitmo = variarTamanoCreativo(tamanoDeseado, indicePieza, areaUtil, plantilla);

  // Expandimos cada obstáculo con la separación de la plantilla para dejar aire visual.
  const obstaculos = piezasExistentes.map((pieza) => {
    const bbox = calcularBoundingBoxRotado(pieza, pieza.rotacion);
    return {
      x: bbox.x - gap,
      y: bbox.y - gap,
      ancho: bbox.ancho + gap * 2,
      alto: bbox.alto + gap * 2,
    };
  });

  // Punto ancla creativo en diagonal/Z para que cada nueva pieza equilibre el lienzo
  // en lugar de apilarse siempre arriba a la izquierda.
  const anclasCreativas: readonly (readonly [number, number])[] =
    plantilla.modo === 'rejilla'
      ? [
          [0.5, 0.14],
          [0.24, 0.5],
          [0.76, 0.5],
          [0.26, 0.82],
          [0.74, 0.82],
          [0.5, 0.66],
        ]
      : [
          [0.26, 0.18],
          [0.76, 0.28],
          [0.28, 0.72],
          [0.74, 0.78],
          [0.52, 0.48],
          [0.78, 0.52],
        ];
  const [anclaRelX, anclaRelY] = anclasCreativas[indicePieza % anclasCreativas.length] ?? [
    0.5, 0.5,
  ];
  const objetivoX = areaUtil.x + areaUtil.ancho * anclaRelX;
  const objetivoY = areaUtil.y + areaUtil.alto * anclaRelY;

  const escalas = [1, 0.85, 0.7] as const;
  const pasosX = 12;
  const pasosY = 18;

  let mejorFallback: { caja: Rectangulo; solape: number; distancia: number } | null = null;

  for (const escala of escalas) {
    const ancho = Math.max(48, Math.min(areaUtil.ancho, Math.round(tamanoConRitmo.ancho * escala)));
    const alto = Math.max(48, Math.min(areaUtil.alto, Math.round(tamanoConRitmo.alto * escala)));
    const maxX = areaUtil.x + areaUtil.ancho - ancho;
    const maxY = areaUtil.y + areaUtil.alto - alto;

    const coordsX =
      maxX <= areaUtil.x
        ? [areaUtil.x]
        : Array.from({ length: pasosX + 1 }, (_, i) =>
            Math.round(areaUtil.x + ((maxX - areaUtil.x) * i) / pasosX),
          );
    const coordsY =
      maxY <= areaUtil.y
        ? [areaUtil.y]
        : Array.from({ length: pasosY + 1 }, (_, i) =>
            Math.round(areaUtil.y + ((maxY - areaUtil.y) * i) / pasosY),
          );

    let mejorLibre: { caja: Rectangulo; distancia: number } | null = null;

    for (const y of coordsY) {
      for (const x of coordsX) {
        const candidataBruta: Rectangulo = { x, y, ancho, alto };
        const candidata = ajustarCajaParaRotacion(candidataBruta, rotacion);
        const bboxCandidata = calcularBoundingBoxRotado(candidata, rotacion);

        let solapeTotal = 0;
        for (const obstaculo of obstaculos) {
          solapeTotal += areaInterseccion(bboxCandidata, obstaculo);
        }

        const cx = candidata.x + candidata.ancho / 2;
        const cy = candidata.y + candidata.alto / 2;
        const distancia = Math.hypot(cx - objetivoX, cy - objetivoY);

        if (solapeTotal === 0) {
          if (!mejorLibre || distancia < mejorLibre.distancia) {
            mejorLibre = { caja: candidata, distancia };
          }
        } else if (
          escala === 1 &&
          (!mejorFallback ||
            solapeTotal < mejorFallback.solape ||
            (solapeTotal === mejorFallback.solape && distancia < mejorFallback.distancia))
        ) {
          mejorFallback = { caja: candidata, solape: solapeTotal, distancia };
        }
      }
    }

    if (mejorLibre) {
      const anchoSeguro = Math.min(areaUtil.ancho, Math.max(48, Math.round(mejorLibre.caja.ancho)));
      const altoSeguro = Math.min(areaUtil.alto, Math.max(48, Math.round(mejorLibre.caja.alto)));
      const xSeguro = Math.max(
        areaUtil.x,
        Math.min(areaUtil.x + areaUtil.ancho - anchoSeguro, Math.round(mejorLibre.caja.x)),
      );
      const ySeguro = Math.max(
        areaUtil.y,
        Math.min(areaUtil.y + areaUtil.alto - altoSeguro, Math.round(mejorLibre.caja.y)),
      );
      return { x: xSeguro, y: ySeguro, ancho: anchoSeguro, alto: altoSeguro, rotacion };
    }
  }

  const respaldoBruto = mejorFallback?.caja ?? {
    x: areaUtil.x,
    y: areaUtil.y,
    ancho: Math.min(areaUtil.ancho, Math.round(tamanoConRitmo.ancho)),
    alto: Math.min(areaUtil.alto, Math.round(tamanoConRitmo.alto)),
  };
  const anchoSeguro = Math.min(areaUtil.ancho, Math.max(48, Math.round(respaldoBruto.ancho)));
  const altoSeguro = Math.min(areaUtil.alto, Math.max(48, Math.round(respaldoBruto.alto)));
  const xSeguro = Math.max(
    areaUtil.x,
    Math.min(areaUtil.x + areaUtil.ancho - anchoSeguro, Math.round(respaldoBruto.x)),
  );
  const ySeguro = Math.max(
    areaUtil.y,
    Math.min(areaUtil.y + areaUtil.alto - altoSeguro, Math.round(respaldoBruto.y)),
  );
  return { x: xSeguro, y: ySeguro, ancho: anchoSeguro, alto: altoSeguro, rotacion };
}
