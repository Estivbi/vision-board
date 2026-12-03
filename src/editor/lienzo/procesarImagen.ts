/**
 * Procesamiento 100 % local de imágenes del usuario.
 *
 * Regla de privacidad: al importar una foto se reduce en el navegador a un lado
 * largo máximo razonable y se re-codifica mediante canvas offscreen para
 * descartar cualquier metadato EXIF (ubicación, modelo de cámara, fecha) antes
 * de que entre al estado del editor o a IndexedDB en el Hito 3.
 */

export const MAX_LADO_LARGO_IMAGEN = 1600;
export const MAX_BYTES_IMAGEN = 20 * 1024 * 1024;

const TIPOS_IMAGEN_SEGUROS = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export interface DimensionesImagen {
  readonly ancho: number;
  readonly alto: number;
}

export interface ImagenProcesadaLocal {
  readonly id: string;
  readonly blob: Blob;
  readonly objectUrl: string;
  readonly ancho: number;
  readonly alto: number;
  readonly nombreBase: string;
}

export function esArchivoImagenValido(tipoMime: string, tamanoBytes: number): boolean {
  if (tamanoBytes <= 0 || tamanoBytes > MAX_BYTES_IMAGEN) return false;
  return TIPOS_IMAGEN_SEGUROS.has(tipoMime.toLowerCase());
}

export function calcularTamanoRedimensionado(
  ancho: number,
  alto: number,
  maxLadoLargo: number = MAX_LADO_LARGO_IMAGEN,
): DimensionesImagen {
  if (ancho <= 0 || alto <= 0 || maxLadoLargo <= 0) {
    throw new Error('Las dimensiones de la imagen deben ser mayores que cero.');
  }

  const ladoMayor = Math.max(ancho, alto);
  if (ladoMayor <= maxLadoLargo) {
    return { ancho: Math.round(ancho), alto: Math.round(alto) };
  }

  const escala = maxLadoLargo / ladoMayor;
  return {
    ancho: Math.max(1, Math.round(ancho * escala)),
    alto: Math.max(1, Math.round(alto * escala)),
  };
}

/**
 * Inspecciona los bytes de un archivo JPEG buscando el marcador APP1 (`FF E1`)
 * con firma `Exif\0\0`. Se usa para verificar que ningún JPEG procesado o
 * exportado conserva metadatos EXIF/GPS.
 */
export function contieneMarcadorExifJpeg(bytes: Uint8Array): boolean {
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return false;
  }
  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marcador = bytes[offset + 1]!;
    // Fin de cabeceras (SOS) o fin de imagen (EOI)
    if (marcador === 0xda || marcador === 0xd9) break;
    const longitud = (bytes[offset + 2]! << 8) | bytes[offset + 3]!;
    if (longitud < 2 || offset + 2 + longitud > bytes.length) break;

    if (
      marcador === 0xe1 &&
      offset + 10 <= bytes.length &&
      bytes[offset + 4] === 0x45 && // E
      bytes[offset + 5] === 0x78 && // x
      bytes[offset + 6] === 0x69 && // i
      bytes[offset + 7] === 0x66 && // f
      bytes[offset + 8] === 0x00 &&
      bytes[offset + 9] === 0x00
    ) {
      return true;
    }
    offset += 2 + longitud;
  }
  return false;
}

/**
 * Decodifica un archivo de imagen local, lo re-dibuja en un canvas temporal
 * (lo que elimina por completo el bloque EXIF/IPTC/XMP) y devuelve un Blob
 * ligero con su ObjectURL local.
 */
export async function procesarArchivoImagenLocal(
  archivo: File,
  id: string,
): Promise<ImagenProcesadaLocal> {
  if (!esArchivoImagenValido(archivo.type, archivo.size)) {
    throw new Error(
      'Formato no admitido o archivo demasiado grande (máximo 20 MB, JPG/PNG/WebP/AVIF).',
    );
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(archivo);
  } catch {
    throw new Error('No se pudo leer la imagen seleccionada. Prueba con otro archivo.');
  }

  try {
    const objetivo = calcularTamanoRedimensionado(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = objetivo.ancho;
    canvas.height = objetivo.alto;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el contexto 2D del navegador.');
    }

    ctx.drawImage(bitmap, 0, 0, objetivo.ancho, objetivo.alto);

    // Conserva canal alfa en formatos que lo soportan; JPEG para fotos opacas.
    const tipoSalida = archivo.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (resultado) => {
          if (resultado) resolve(resultado);
          else reject(new Error('No se pudo codificar la imagen en local.'));
        },
        tipoSalida,
        0.9,
      );
    });

    const objectUrl = URL.createObjectURL(blob);
    const nombreBase = archivo.name.replace(/\.[^.]+$/, '') || 'Foto';

    return {
      id,
      blob,
      objectUrl,
      ancho: objetivo.ancho,
      alto: objetivo.alto,
      nombreBase,
    };
  } finally {
    bitmap.close();
  }
}
