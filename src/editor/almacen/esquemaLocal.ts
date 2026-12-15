import { obtenerPaletaPorId, obtenerPlantillaPorId } from '../composicion/plantillas';
import {
  VERSION_ESQUEMA_ACTUAL,
  type FondoTablero,
  type FormatoExportacion,
  type Pieza,
  type Tablero,
} from '../composicion/tipos';
import { obtenerFormatoPorId } from '../exportacion/formatos';
import { validarPlanLocal, type PlanAnual } from '../planificador/estadoPlanificador';

export const TIPO_ARCHIVO_PROYECTO = 'vision-board-proyecto' as const;
export const MAX_BYTES_ARCHIVO_PROYECTO = 25 * 1024 * 1024;

const DATA_URL_RASTER_RE = /^data:image\/(jpeg|png|webp|avif);base64,[a-z0-9+/=\s]+$/i;

export interface ArchivoProyecto {
  readonly tipo: typeof TIPO_ARCHIVO_PROYECTO;
  readonly versionEsquema: typeof VERSION_ESQUEMA_ACTUAL;
  readonly exportadoEn: string;
  readonly tablero: Tablero;
  readonly plan?: PlanAnual;
  readonly imagenes: Readonly<Record<string, string>>;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esNumeroFinito(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor);
}

function validarFondo(fondo: unknown): FondoTablero | null {
  if (!esObjeto(fondo) || typeof fondo.tipo !== 'string') return null;

  if (fondo.tipo === 'color' && typeof fondo.color === 'string') {
    return { tipo: 'color', color: fondo.color };
  }
  if (
    fondo.tipo === 'degradado' &&
    typeof fondo.desde === 'string' &&
    typeof fondo.hasta === 'string' &&
    esNumeroFinito(fondo.angulo)
  ) {
    return { tipo: 'degradado', desde: fondo.desde, hasta: fondo.hasta, angulo: fondo.angulo };
  }
  if (fondo.tipo === 'imagen' && typeof fondo.imagenId === 'string') {
    return { tipo: 'imagen', imagenId: fondo.imagenId };
  }
  return null;
}

function validarPieza(candidata: unknown): Pieza | null {
  if (!esObjeto(candidata)) return null;
  if (
    typeof candidata.id !== 'string' ||
    candidata.id.length === 0 ||
    !esNumeroFinito(candidata.x) ||
    !esNumeroFinito(candidata.y) ||
    !esNumeroFinito(candidata.ancho) ||
    !esNumeroFinito(candidata.alto) ||
    candidata.ancho <= 0 ||
    candidata.alto <= 0 ||
    !esNumeroFinito(candidata.rotacion) ||
    typeof candidata.bloqueada !== 'boolean'
  ) {
    return null;
  }

  const base = {
    id: candidata.id,
    x: candidata.x,
    y: candidata.y,
    ancho: candidata.ancho,
    alto: candidata.alto,
    rotacion: candidata.rotacion,
    bloqueada: candidata.bloqueada,
  };

  if (candidata.tipo === 'imagen') {
    if (typeof candidata.imagenId !== 'string' || typeof candidata.textoAlternativo !== 'string') {
      return null;
    }
    const pieza: Pieza = {
      ...base,
      tipo: 'imagen',
      imagenId: candidata.imagenId,
      textoAlternativo: candidata.textoAlternativo,
      ajuste: candidata.ajuste === 'contener' ? 'contener' : 'cubrir',
      ...(typeof candidata.pie === 'string' ? { pie: candidata.pie } : {}),
    };
    return pieza;
  }

  if (candidata.tipo === 'texto') {
    if (
      typeof candidata.contenido !== 'string' ||
      (candidata.variante !== 'titulo' &&
        candidata.variante !== 'cita' &&
        candidata.variante !== 'etiqueta')
    ) {
      return null;
    }
    return {
      ...base,
      tipo: 'texto',
      contenido: candidata.contenido,
      variante: candidata.variante,
      ...(typeof candidata.color === 'string' ? { color: candidata.color } : {}),
    };
  }

  if (candidata.tipo === 'forma') {
    if (
      (candidata.forma !== 'rectangulo' &&
        candidata.forma !== 'circulo' &&
        candidata.forma !== 'linea') ||
      typeof candidata.relleno !== 'string'
    ) {
      return null;
    }
    return {
      ...base,
      tipo: 'forma',
      forma: candidata.forma,
      relleno: candidata.relleno,
    };
  }

  return null;
}

/**
 * Valida y migra un objeto desconocido (procedente de localStorage o de un
 * archivo importado) a un `Tablero` v1 seguro. Si el esquema es incompatible
 * o está corrupto, devuelve `null` para evitar bloquear el arranque del editor.
 */
export function validarYMigrarTablero(desconocido: unknown): Tablero | null {
  if (!esObjeto(desconocido)) return null;
  if (desconocido.versionEsquema !== VERSION_ESQUEMA_ACTUAL) return null;

  if (
    typeof desconocido.id !== 'string' ||
    typeof desconocido.titulo !== 'string' ||
    typeof desconocido.formatoId !== 'string' ||
    typeof desconocido.plantillaId !== 'string' ||
    typeof desconocido.paletaId !== 'string' ||
    typeof desconocido.mantenerZonaReloj !== 'boolean' ||
    typeof desconocido.armonizarColor !== 'boolean' ||
    !Array.isArray(desconocido.piezas)
  ) {
    return null;
  }

  const formato = obtenerFormatoPorId(desconocido.formatoId as FormatoExportacion['id']);
  const plantilla = obtenerPlantillaPorId(desconocido.plantillaId);
  const paleta = obtenerPaletaPorId(desconocido.paletaId);
  const fondo = validarFondo(desconocido.fondo);
  if (!formato || !plantilla || !paleta || !fondo) return null;

  const piezasValidas: Pieza[] = [];
  for (const candidata of desconocido.piezas) {
    const pieza = validarPieza(candidata);
    if (pieza) piezasValidas.push(pieza);
  }

  return {
    versionEsquema: VERSION_ESQUEMA_ACTUAL,
    id: desconocido.id,
    titulo: desconocido.titulo,
    formatoId: formato.id,
    plantillaId: plantilla.id,
    paletaId: paleta.id,
    fondo,
    mantenerZonaReloj: desconocido.mantenerZonaReloj,
    armonizarColor: desconocido.armonizarColor,
    piezas: piezasValidas,
    actualizadoEn:
      typeof desconocido.actualizadoEn === 'string'
        ? desconocido.actualizadoEn
        : new Date().toISOString(),
  };
}

export function serializarArchivoProyecto(
  tablero: Tablero,
  imagenes: Readonly<Record<string, string>>,
  plan?: PlanAnual,
): string {
  const carga: ArchivoProyecto = {
    tipo: TIPO_ARCHIVO_PROYECTO,
    versionEsquema: VERSION_ESQUEMA_ACTUAL,
    exportadoEn: new Date().toISOString(),
    tablero,
    ...(plan ? { plan } : {}),
    imagenes,
  };
  return JSON.stringify(carga, null, 2);
}

/**
 * Parsea y valida un archivo `.visionboard.json` importado por el usuario.
 * Rechaza cualquier imagen que no sea una data URL raster segura (sin SVG ni URLs remotas).
 */
export function parsearArchivoProyecto(textoJson: string): ArchivoProyecto {
  if (textoJson.length > MAX_BYTES_ARCHIVO_PROYECTO) {
    throw new Error('El archivo de proyecto supera el tamaño máximo permitido (25 MB).');
  }

  let datos: unknown;
  try {
    datos = JSON.parse(textoJson);
  } catch {
    throw new Error('El archivo de proyecto no es un JSON válido.');
  }

  if (
    !esObjeto(datos) ||
    datos.tipo !== TIPO_ARCHIVO_PROYECTO ||
    datos.versionEsquema !== VERSION_ESQUEMA_ACTUAL
  ) {
    throw new Error('El archivo de proyecto no corresponde a una versión compatible.');
  }

  const tablero = validarYMigrarTablero(datos.tablero);
  if (!tablero) {
    throw new Error('El archivo de proyecto contiene datos de tablero dañados.');
  }

  if (!esObjeto(datos.imagenes)) {
    throw new Error('El archivo de proyecto no incluye el mapa de imágenes.');
  }

  const imagenesSeguras: Record<string, string> = Object.create(null) as Record<string, string>;
  for (const [id, valor] of Object.entries(datos.imagenes)) {
    if (typeof valor !== 'string' || !DATA_URL_RASTER_RE.test(valor)) {
      throw new Error('El archivo incluye una imagen con formato no admitido o inseguro.');
    }
    imagenesSeguras[id] = valor;
  }

  // Integridad referencial: toda imagen referenciada por el tablero debe venir en el archivo.
  for (const pieza of tablero.piezas) {
    if (pieza.tipo === 'imagen' && !(pieza.imagenId in imagenesSeguras)) {
      throw new Error('El archivo de proyecto está incompleto: falta una imagen referenciada.');
    }
  }
  if (tablero.fondo.tipo === 'imagen' && !(tablero.fondo.imagenId in imagenesSeguras)) {
    throw new Error('El archivo de proyecto está incompleto: falta la imagen de fondo.');
  }

  const planValidado = datos.plan !== undefined ? validarPlanLocal(datos.plan) : null;

  return {
    tipo: TIPO_ARCHIVO_PROYECTO,
    versionEsquema: VERSION_ESQUEMA_ACTUAL,
    exportadoEn:
      typeof datos.exportadoEn === 'string' ? datos.exportadoEn : new Date().toISOString(),
    tablero,
    ...(planValidado ? { plan: planValidado } : {}),
    imagenes: imagenesSeguras,
  };
}

/**
 * Devuelve los IDs de imágenes presentes en IndexedDB que ya no están
 * referenciados por ninguna pieza, el fondo del tablero ni metas del planificador.
 */
export function calcularImagenesHuerfanas(
  idsAlmacenados: readonly string[],
  tablero: Tablero,
  idsExtraReferenciados: readonly string[] = [],
): string[] {
  const referenciados = new Set<string>(idsExtraReferenciados);
  for (const pieza of tablero.piezas) {
    if (pieza.tipo === 'imagen') {
      referenciados.add(pieza.imagenId);
    }
  }
  if (tablero.fondo.tipo === 'imagen') {
    referenciados.add(tablero.fondo.imagenId);
  }

  return idsAlmacenados.filter((id) => !referenciados.has(id));
}
