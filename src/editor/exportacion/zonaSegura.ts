import type {
  EspecificacionMarcaAgua,
  FormatoExportacion,
  OpcionesZonaSegura,
  ResultadoZonaSegura,
} from '../composicion/tipos';

/**
 * Proporciones de zona segura fijadas en DESIGN.md.
 * Se expresan como fracciones del lienzo para escalar de forma coherente
 * desde pantallas móviles hasta póster A3 sin constantes mágicas por tamaño.
 */
const FRACCION_ZONA_RELOJ = 0.27;
const FRACCION_MARGEN_LATERAL = 0.06;
const FRACCION_MARGEN_SUPERIOR_SIN_RELOJ = 0.06;
const FRACCION_MARGEN_SUPERIOR_STORIES = 0.13;
const FRACCION_ZONA_INFERIOR = 0.09;
const FRACCION_ZONA_INFERIOR_STORIES = 0.2;
const OPACIDAD_MARCA_AGUA = 0.6;

/**
 * Calcula las áreas seguras del lienzo garantizando que el área útil nunca
 * invada la zona del reloj (cuando está activa) ni la banda inferior reservada
 * para controles del sistema y marca de agua.
 */
export function calcularZonaSegura(
  formato: FormatoExportacion,
  opciones: OpcionesZonaSegura = {},
): ResultadoZonaSegura {
  const mantenerReloj = opciones.mantenerZonaReloj ?? formato.esPantallaBloqueo;
  const esStories = formato.id === 'movil-generico';
  const margenLateral = Math.round(formato.ancho * FRACCION_MARGEN_LATERAL);
  const altoInferior = Math.round(
    formato.alto * (esStories ? FRACCION_ZONA_INFERIOR_STORIES : FRACCION_ZONA_INFERIOR),
  );
  const yInferior = formato.alto - altoInferior;

  const altoReloj = mantenerReloj ? Math.round(formato.alto * FRACCION_ZONA_RELOJ) : 0;
  const yInicioUtil = mantenerReloj
    ? altoReloj
    : Math.round(
        formato.alto *
          (esStories ? FRACCION_MARGEN_SUPERIOR_STORIES : FRACCION_MARGEN_SUPERIOR_SIN_RELOJ),
      );

  const zonaReloj = mantenerReloj ? { x: 0, y: 0, ancho: formato.ancho, alto: altoReloj } : null;

  const zonaInferior = {
    x: 0,
    y: yInferior,
    ancho: formato.ancho,
    alto: altoInferior,
  };

  const areaUtil = {
    x: margenLateral,
    y: yInicioUtil,
    ancho: Math.max(1, formato.ancho - margenLateral * 2),
    alto: Math.max(1, yInferior - yInicioUtil),
  };

  return { areaUtil, zonaReloj, zonaInferior };
}

export interface OpcionesMarcaAgua {
  readonly dominio: string;
  readonly rutaCorta?: string;
  /** Permite elegir tinta clara sobre fondos oscuros u oscura sobre fondos claros. */
  readonly esFondoOscuro?: boolean;
}

/**
 * Calcula la colocación exacta de la marca de agua discreta (reglas de producto:
 * firma centrada en la zona inferior segura, opacidad 60 %, con ruta corta).
 * Se aplica siempre en exportación, nunca como pieza editable en el lienzo.
 */
export function calcularMarcaAgua(
  formato: FormatoExportacion,
  opciones: OpcionesMarcaAgua,
): EspecificacionMarcaAgua {
  const dominioLimpio = opciones.dominio
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');

  if (dominioLimpio.length === 0) {
    throw new Error('El dominio de la marca de agua no puede estar vacío.');
  }

  const { zonaInferior } = calcularZonaSegura(formato);
  const ruta = (opciones.rutaCorta ?? '/m').trim().replace(/^\/+/, '');
  const texto = ruta.length > 0 ? `${dominioLimpio}/${ruta}` : dominioLimpio;

  // Tamaño proporcional al lado corto, acotado para caber dentro de la banda inferior.
  const ladoCorto = Math.min(formato.ancho, formato.alto);
  const maximoPorAlto = Math.max(12, Math.floor(zonaInferior.alto * 0.4));
  const tamanoFuente = Math.min(maximoPorAlto, Math.max(16, Math.round(ladoCorto * 0.024)));

  // En Stories 9:16, la barra "Enviar mensaje" de Instagram ocupa ~250–340 px abajo;
  // colocamos la firma en la parte alta de la banda inferior segura (~330 px sobre el borde)
  // para que quede siempre legible. En el resto de formatos, centrada en la banda inferior.
  const fraccionY = formato.id === 'movil-generico' ? 0.14 : 0.45;
  const y = zonaInferior.y + Math.round(zonaInferior.alto * fraccionY);

  return {
    texto,
    x: Math.round(formato.ancho / 2),
    y,
    tamanoFuente,
    opacidad: OPACIDAD_MARCA_AGUA,
    alineacion: 'center',
    lineaBase: 'middle',
    tono: opciones.esFondoOscuro ? 'claro' : 'oscuro',
  };
}
