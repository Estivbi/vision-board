import type { PiezaTexto } from './tipos';

/**
 * Calcula un tamaño de fuente y padding adaptados a la caja de cada tarjeta de texto.
 *
 * Evita dos fallos habituales cuando un tablero tiene muchas piezas (ej. 10–14 capas):
 * 1. Palabras partidas a mitad de línea ("Alejan-dro", "VIAJ-ES").
 * 2. Frases recortadas verticalmente por exceder la altura de la tarjeta.
 *
 * Se comparte entre `LienzoKonva.tsx` y `renderExportacion.ts` para que la vista
 * previa en pantalla y la imagen descargada coincidan.
 */

const TAMANO_BASE: Readonly<Record<PiezaTexto['variante'], number>> = {
  titulo: 52,
  cita: 42,
  etiqueta: 30,
};

const FACTOR_ANCHO_CARACTER: Readonly<Record<PiezaTexto['variante'], number>> = {
  titulo: 0.68,
  cita: 0.58,
  etiqueta: 0.66,
};

const TAMANO_MINIMO = 16;
const INTERLINEADO = 1.24;

export interface AjusteTextoCalculado {
  readonly tamanoFuente: number;
  readonly padding: number;
}

function estimarLineas(
  palabras: readonly string[],
  anchoUtil: number,
  tamano: number,
  factorAncho: number,
): number {
  const anchoEspacio = tamano * factorAncho * 0.5;
  let lineas = 1;
  let anchoActual = 0;

  for (const palabra of palabras) {
    const anchoPalabra = palabra.length * tamano * factorAncho;
    if (anchoActual === 0) {
      anchoActual = anchoPalabra;
    } else if (anchoActual + anchoEspacio + anchoPalabra <= anchoUtil) {
      anchoActual += anchoEspacio + anchoPalabra;
    } else {
      lineas += 1;
      anchoActual = anchoPalabra;
    }
  }
  return lineas;
}

export function calcularAjusteTexto(
  contenido: string,
  variante: PiezaTexto['variante'],
  ancho: number,
  alto: number,
): AjusteTextoCalculado {
  const padding = Math.max(12, Math.min(24, Math.round(Math.min(ancho, alto) * 0.08)));
  const anchoUtil = Math.max(40, ancho - padding * 2);
  const altoUtil = Math.max(28, alto - padding * 2);

  const texto = contenido.trim();
  const base = TAMANO_BASE[variante];
  if (texto.length === 0) {
    return { tamanoFuente: base, padding };
  }

  const palabras = texto.split(/\s+/);
  const longitudMaxima = Math.max(...palabras.map((p) => p.length));
  const factor = FACTOR_ANCHO_CARACTER[variante];

  for (let tamano = base; tamano >= TAMANO_MINIMO; tamano -= 2) {
    const cabePalabra = longitudMaxima * tamano * factor <= anchoUtil;
    if (!cabePalabra) continue;

    const lineas = estimarLineas(palabras, anchoUtil, tamano, factor);
    const altoNecesario = lineas * tamano * INTERLINEADO;
    if (altoNecesario <= altoUtil) {
      return { tamanoFuente: tamano, padding };
    }
  }

  return { tamanoFuente: TAMANO_MINIMO, padding };
}
