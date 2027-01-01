import { TAMANO_FUENTE_TEXTO } from '../exportacion/constantes';
import type { PiezaTexto } from './tipos';

/**
 * Calcula un tamaño de fuente y padding adaptados a la caja de cada tarjeta de texto.
 *
 * Comparte la misma constante `TAMANO_FUENTE_TEXTO` (68/52/34), mínimo (14 px) y
 * lógica de ajuste entre `LienzoKonva.tsx` y `renderExportacion.ts` para que la vista
 * previa en pantalla y la imagen descargada coincidan.
 */

const FACTOR_ANCHO_CARACTER: Readonly<Record<PiezaTexto['variante'], number>> = {
  titulo: 0.7,
  cita: 0.58,
  etiqueta: 0.66,
};

export const TAMANO_MINIMO_TEXTO = 14;
const INTERLINEADO = 1.24;

export interface AjusteTextoCalculado {
  readonly tamanoFuente: number;
  readonly padding: number;
}

export type MedidorAnchoTexto = (texto: string, tamanoFuente: number) => number;

let contextoMedicionCache: CanvasRenderingContext2D | null | undefined;

/** Crea un medidor real con Canvas 2D cuando existe DOM; en entornos sin canvas usa heurística. */
export function crearMedidorCanvas(
  variante: PiezaTexto['variante'],
): MedidorAnchoTexto | undefined {
  if (typeof document === 'undefined') return undefined;
  if (contextoMedicionCache === undefined) {
    try {
      contextoMedicionCache = document.createElement('canvas').getContext('2d');
    } catch {
      contextoMedicionCache = null;
    }
  }
  const ctx = contextoMedicionCache;
  if (!ctx) return undefined;

  return (texto: string, tamano: number) => {
    ctx.font =
      variante === 'etiqueta'
        ? `${tamano}px ui-monospace, Menlo, monospace`
        : `${variante === 'cita' ? 'italic ' : ''}${tamano}px Georgia, serif`;
    return ctx.measureText(texto).width;
  };
}

function estimarLineas(
  palabras: readonly string[],
  anchoUtil: number,
  tamano: number,
  medir: MedidorAnchoTexto,
): { readonly lineas: number; readonly cabePalabraMasLarga: boolean } {
  const anchoEspacio = medir(' ', tamano);
  let lineas = 1;
  let anchoActual = 0;
  let cabePalabraMasLarga = true;

  for (const palabra of palabras) {
    const anchoPalabra = medir(palabra, tamano);
    if (anchoPalabra > anchoUtil + 1) {
      cabePalabraMasLarga = false;
    }
    if (anchoActual === 0) {
      anchoActual = anchoPalabra;
    } else if (anchoActual + anchoEspacio + anchoPalabra <= anchoUtil) {
      anchoActual += anchoEspacio + anchoPalabra;
    } else {
      lineas += 1;
      anchoActual = anchoPalabra;
    }
  }
  return { lineas, cabePalabraMasLarga };
}

export function calcularAjusteTexto(
  contenido: string,
  variante: PiezaTexto['variante'],
  ancho: number,
  alto: number,
  medirOpcional?: MedidorAnchoTexto,
): AjusteTextoCalculado {
  const padding = Math.max(12, Math.min(24, Math.round(Math.min(ancho, alto) * 0.08)));
  const anchoUtil = Math.max(40, ancho - padding * 2);
  const altoUtil = Math.max(28, alto - padding * 2);

  const texto = contenido.trim();
  const base = TAMANO_FUENTE_TEXTO[variante];
  if (texto.length === 0) {
    return { tamanoFuente: base, padding };
  }

  const palabras = texto.split(/\s+/);
  const factor = FACTOR_ANCHO_CARACTER[variante];
  const medir: MedidorAnchoTexto =
    medirOpcional ??
    ((t: string, tamano: number) =>
      t === ' ' ? tamano * factor * 0.5 : t.length * tamano * factor);

  for (let tamano = base; tamano >= TAMANO_MINIMO_TEXTO; tamano -= 2) {
    const { lineas, cabePalabraMasLarga } = estimarLineas(palabras, anchoUtil, tamano, medir);
    if (!cabePalabraMasLarga) continue;

    const altoNecesario = lineas * tamano * INTERLINEADO;
    if (altoNecesario <= altoUtil) {
      return { tamanoFuente: tamano, padding };
    }
  }

  return { tamanoFuente: TAMANO_MINIMO_TEXTO, padding };
}
