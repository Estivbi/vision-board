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
 * Decodifica un archivo de imagen local, lo re-dibuja en un canvas temporal
 * (lo que elimina por completo el bloque EXIF/IPTC/XMP) y devuelve un Blob
 * ligero con su ObjectURL local.
 */
export async function procesarArchivoImagenLocal(
  archivo: File,
  id: string,
): Promise<ImagenProcesadaLocal> {
  if (!esArchivoImagenValido(archivo.type, archivo.size)) {
    throw new Error('Formato no admitido o archivo demasiado grande (máximo 20 MB, JPG/PNG/WebP).');
  }

  const bitmap = await createImageBitmap(archivo);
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

    const tipoSalida = archivo.type === 'image/png' ? 'image/png' : 'image/jpeg';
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
