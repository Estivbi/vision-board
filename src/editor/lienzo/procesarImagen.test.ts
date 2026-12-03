import { describe, expect, it } from 'vitest';
import {
  MAX_BYTES_IMAGEN,
  MAX_LADO_LARGO_IMAGEN,
  calcularTamanoRedimensionado,
  contieneMarcadorExifJpeg,
  esArchivoImagenValido,
} from './procesarImagen';

describe('procesamiento local de imágenes (reglas puras y EXIF)', () => {
  it('no agranda imágenes que ya caben en el lado largo máximo', () => {
    expect(calcularTamanoRedimensionado(800, 600)).toEqual({ ancho: 800, alto: 600 });
    expect(calcularTamanoRedimensionado(MAX_LADO_LARGO_IMAGEN, 900)).toEqual({
      ancho: MAX_LADO_LARGO_IMAGEN,
      alto: 900,
    });
  });

  it('reduce imágenes grandes manteniendo la relación de aspecto exacta', () => {
    expect(calcularTamanoRedimensionado(4000, 3000, 1600)).toEqual({ ancho: 1600, alto: 1200 });
    expect(calcularTamanoRedimensionado(3000, 4000, 1600)).toEqual({ ancho: 1200, alto: 1600 });
    expect(calcularTamanoRedimensionado(2400, 2400, 1600)).toEqual({ ancho: 1600, alto: 1600 });
  });

  it('rechaza dimensiones no positivas con mensaje claro', () => {
    expect(() => calcularTamanoRedimensionado(0, 500)).toThrow(/mayores que cero/i);
    expect(() => calcularTamanoRedimensionado(500, -10)).toThrow(/mayores que cero/i);
  });

  it('acepta formatos raster seguros dentro del límite de peso y rechaza SVG o archivos vacíos', () => {
    expect(esArchivoImagenValido('image/jpeg', 1_200_000)).toBe(true);
    expect(esArchivoImagenValido('image/png', 500_000)).toBe(true);
    expect(esArchivoImagenValido('image/webp', 800_000)).toBe(true);
    expect(esArchivoImagenValido('image/avif', 300_000)).toBe(true);

    expect(esArchivoImagenValido('image/svg+xml', 10_000)).toBe(false);
    expect(esArchivoImagenValido('application/pdf', 10_000)).toBe(false);
    expect(esArchivoImagenValido('image/jpeg', 0)).toBe(false);
    expect(esArchivoImagenValido('image/jpeg', MAX_BYTES_IMAGEN + 1)).toBe(false);
  });

  it('detecta marcadores APP1 Exif en cabeceras JPEG y confirma su ausencia en JPEG limpio', () => {
    // JPEG sintético mínimo con segmento APP1 (FF E1) + firma "Exif\0\0"
    const jpegConExif = new Uint8Array([
      0xff,
      0xd8, // SOI
      0xff,
      0xe1,
      0x00,
      0x0a, // APP1, longitud 10 bytes
      0x45,
      0x78,
      0x69,
      0x66,
      0x00,
      0x00, // "Exif\0\0"
      0x00,
      0x00, // relleno
      0xff,
      0xd9, // EOI
    ]);

    // JPEG sintético mínimo sin segmento EXIF (solo APP0 JFIF)
    const jpegLimpio = new Uint8Array([
      0xff,
      0xd8, // SOI
      0xff,
      0xe0,
      0x00,
      0x08, // APP0
      0x4a,
      0x46,
      0x49,
      0x46,
      0x00,
      0x01,
      0xff,
      0xd9, // EOI
    ]);

    expect(contieneMarcadorExifJpeg(jpegConExif)).toBe(true);
    expect(contieneMarcadorExifJpeg(jpegLimpio)).toBe(false);
  });
});
