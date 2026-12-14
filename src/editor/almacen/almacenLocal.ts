import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { esImagenMuestra, URLS_IMAGENES_MUESTRA } from '../composicion/tablerosEjemplo';
import type { Tablero } from '../composicion/tipos';
import { guardarPlanLocal } from '../planificador/almacenPlanificador';
import type { PlanAnual } from '../planificador/estadoPlanificador';
import {
  calcularImagenesHuerfanas,
  MAX_BYTES_ARCHIVO_PROYECTO,
  parsearArchivoProyecto,
  serializarArchivoProyecto,
  validarYMigrarTablero,
} from './esquemaLocal';

/**
 * Capa de persistencia 100 % local del editor:
 * - `localStorage` guarda el JSON del tablero (rápido y síncrono).
 * - `IndexedDB` (vía `idb`) guarda los Blobs de imágenes ya reducidos y sin EXIF.
 * Ningún dato sale del dispositivo.
 */

const CLAVE_TABLERO_LOCAL = 'vision-board:tablero:v1';
const NOMBRE_DB = 'vision-board-db';
const VERSION_DB = 1;
const STORE_IMAGENES = 'imagenes';

interface RegistroImagenDB {
  readonly id: string;
  readonly blob: Blob;
  readonly ancho: number;
  readonly alto: number;
  readonly nombreBase: string;
}

interface EsquemaVisionBoardDB extends DBSchema {
  [STORE_IMAGENES]: {
    key: string;
    value: RegistroImagenDB;
  };
}

let promesaDb: Promise<IDBPDatabase<EsquemaVisionBoardDB>> | null = null;

function obtenerDb(): Promise<IDBPDatabase<EsquemaVisionBoardDB>> {
  if (!promesaDb) {
    promesaDb = openDB<EsquemaVisionBoardDB>(NOMBRE_DB, VERSION_DB, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_IMAGENES)) {
          db.createObjectStore(STORE_IMAGENES, { keyPath: 'id' });
        }
      },
    }).catch((err) => {
      // No cachear una promesa rechazada para permitir reintentos si el error fue transitorio.
      promesaDb = null;
      throw err;
    });
  }
  return promesaDb;
}

export function guardarTableroLocal(tablero: Tablero): boolean {
  try {
    window.localStorage.setItem(CLAVE_TABLERO_LOCAL, JSON.stringify(tablero));
    return true;
  } catch {
    return false;
  }
}

export function leerTableroLocal(): Tablero | null {
  try {
    const bruto = window.localStorage.getItem(CLAVE_TABLERO_LOCAL);
    if (!bruto) return null;
    return validarYMigrarTablero(JSON.parse(bruto));
  } catch {
    return null;
  }
}

export async function guardarImagenLocal(registro: RegistroImagenDB): Promise<void> {
  const db = await obtenerDb();
  await db.put(STORE_IMAGENES, registro);
}

export async function cargarUrlsImagenesLocales(): Promise<Record<string, string>> {
  const db = await obtenerDb();
  const registros = await db.getAll(STORE_IMAGENES);
  const mapa: Record<string, string> = {};
  for (const reg of registros) {
    mapa[reg.id] = URL.createObjectURL(reg.blob);
  }
  return mapa;
}

export async function limpiarImagenesHuerfanasLocales(
  tablero: Tablero,
  idsExtraReferenciados: readonly string[] = [],
): Promise<void> {
  const db = await obtenerDb();
  const claves = await db.getAllKeys(STORE_IMAGENES);
  const huerfanas = calcularImagenesHuerfanas(claves, tablero, idsExtraReferenciados);
  if (huerfanas.length === 0) return;

  const tx = db.transaction(STORE_IMAGENES, 'readwrite');
  await Promise.all(huerfanas.map((id) => tx.store.delete(id)));
  await tx.done;
}

export async function borrarTodosLosDatosLocales(): Promise<void> {
  try {
    window.localStorage.removeItem(CLAVE_TABLERO_LOCAL);
  } catch {
    // Ignoramos restricciones de almacenamiento en modo privado.
  }
  const db = await obtenerDb();
  await db.clear(STORE_IMAGENES);
}

function blobADataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === 'string') resolve(lector.result);
      else reject(new Error('No se pudo codificar una imagen del proyecto.'));
    };
    lector.onerror = () => reject(new Error('Error al leer una imagen local.'));
    lector.readAsDataURL(blob);
  });
}

export function dataUrlABlob(dataUrl: string): Blob {
  const [cabecera, base64] = dataUrl.split(',');
  if (!cabecera || !base64) {
    throw new Error('Imagen incrustada inválida en el archivo de proyecto.');
  }
  const matchMime = /^data:(image\/(?:jpeg|png|webp|avif));base64$/i.exec(cabecera);
  if (!matchMime?.[1]) {
    throw new Error('Tipo de imagen no admitido en el archivo de proyecto.');
  }

  let binario: string;
  try {
    binario = atob(base64.replace(/\s+/g, ''));
  } catch {
    throw new Error('El archivo de proyecto contiene una imagen base64 dañada.');
  }

  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) {
    bytes[i] = binario.charCodeAt(i);
  }
  return new Blob([bytes], { type: matchMime[1] });
}

/**
 * Empaqueta el tablero y todas las imágenes referenciadas en un único archivo
 * `.visionboard.json` descargable en local para mover el proyecto entre dispositivos.
 */
export async function exportarProyectoComoArchivo(
  tablero: Tablero,
  plan?: PlanAnual,
): Promise<Blob> {
  const db = await obtenerDb();
  const idsNecesarios = new Set<string>();
  for (const pieza of tablero.piezas) {
    if (pieza.tipo === 'imagen') idsNecesarios.add(pieza.imagenId);
  }
  if (tablero.fondo.tipo === 'imagen') {
    idsNecesarios.add(tablero.fondo.imagenId);
  }
  if (plan) {
    for (const meta of plan.metas) {
      if (meta.imagenId) idsNecesarios.add(meta.imagenId);
    }
  }

  const imagenesBase64: Record<string, string> = {};
  for (const id of idsNecesarios) {
    const registro = await db.get(STORE_IMAGENES, id);
    if (registro) {
      imagenesBase64[id] = await blobADataUrl(registro.blob);
    } else if (esImagenMuestra(id)) {
      const urlMuestra = URLS_IMAGENES_MUESTRA[id];
      if (urlMuestra) {
        const respuesta = await fetch(urlMuestra);
        if (respuesta.ok) {
          imagenesBase64[id] = await blobADataUrl(await respuesta.blob());
        }
      }
    }
  }

  const contenido = serializarArchivoProyecto(tablero, imagenesBase64, plan);
  if (contenido.length > MAX_BYTES_ARCHIVO_PROYECTO) {
    throw new Error('La copia supera el límite portátil de 25 MB. Reduce el número de fotos.');
  }
  return new Blob([contenido], { type: 'application/json' });
}

/**
 * Valida e importa un archivo `.visionboard.json` de forma atómica:
 * 1. Decodifica todos los Blobs antes de tocar IndexedDB.
 * 2. Reemplaza el store completo en una sola transacción (rollback automático ante fallo).
 * 3. Crea los ObjectURLs únicamente tras confirmar la transacción.
 */
export async function importarProyectoDesdeArchivo(archivo: File): Promise<{
  readonly tablero: Tablero;
  readonly plan?: PlanAnual;
  readonly urlsImagenes: Record<string, string>;
}> {
  if (archivo.size > MAX_BYTES_ARCHIVO_PROYECTO) {
    throw new Error('El archivo de proyecto supera el máximo de 25 MB.');
  }

  const texto = await archivo.text();
  const proyecto = parsearArchivoProyecto(texto);

  // Paso 1: decodificar todos los blobs en memoria antes de modificar el almacén local.
  const registrosPreparados: RegistroImagenDB[] = Object.entries(proyecto.imagenes).map(
    ([id, dataUrl]) => ({
      id,
      blob: dataUrlABlob(dataUrl),
      ancho: 0,
      alto: 0,
      nombreBase: id,
    }),
  );

  // Paso 2: reemplazo atómico en una única transacción readwrite de IndexedDB.
  const db = await obtenerDb();
  const tx = db.transaction(STORE_IMAGENES, 'readwrite');
  await tx.store.clear();
  for (const registro of registrosPreparados) {
    await tx.store.put(registro);
  }
  await tx.done;

  // Paso 3: persistir tablero (y plan si viene en el archivo) y crear ObjectURLs tras el commit.
  guardarTableroLocal(proyecto.tablero);
  if (proyecto.plan) {
    guardarPlanLocal(proyecto.plan);
  }
  const urlsImagenes: Record<string, string> = {};
  for (const registro of registrosPreparados) {
    urlsImagenes[registro.id] = URL.createObjectURL(registro.blob);
  }

  return {
    tablero: proyecto.tablero,
    ...(proyecto.plan ? { plan: proyecto.plan } : {}),
    urlsImagenes,
  };
}
