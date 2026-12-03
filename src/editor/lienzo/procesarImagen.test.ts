import { describe, expect, it } from 'vitest';
import {
  MAX_BYTES_IMAGEN,
  MAX_LADO_LARGO_IMAGEN,
  calcularTamanoRedimensionado,
  esArchivoImagenValido,
} from './procesarImagen';

describe('procesamiento local de imágenes (reglas puras)', () => {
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

  it('rechaza dimensiones no positivas', () => {
    expect(() => calcularTamanoRedimensionado(0, 500)).toThrow();
    expect(() => calcularTamanoRedimensionado(500, -10)).toThrow();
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
});
