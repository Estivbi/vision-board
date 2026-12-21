import { describe, expect, it } from 'vitest';
import type { Pieza } from '../composicion/tipos';
import {
  adaptarPiezasAFormato,
  calcularEscalaSeguraCanvas,
  construirNombreArchivoExportacion,
} from './adaptarFormato';
import { MAX_PIXELES_CANVAS_MOVIL } from './constantes';
import { obtenerFormatoPorId } from './formatos';
import { calcularZonaSegura } from './zonaSegura';

function crearPiezaPrueba(id: string, x: number, y: number, ancho: number, alto: number): Pieza {
  return {
    id,
    tipo: 'imagen',
    imagenId: `img-${id}`,
    textoAlternativo: `Foto ${id}`,
    ajuste: 'cubrir',
    x,
    y,
    ancho,
    alto,
    rotacion: -2,
    bloqueada: false,
  };
}

describe('adaptarPiezasAFormato', () => {
  const iphone = obtenerFormatoPorId('movil-iphone')!;
  const android = obtenerFormatoPorId('movil-android')!;
  const redes = obtenerFormatoPorId('redes-vertical')!;
  const escritorio = obtenerFormatoPorId('escritorio')!;

  it('conserva exactamente las coordenadas cuando origen y destino son el mismo formato', () => {
    const piezas = [crearPiezaPrueba('p1', 120, 740, 420, 500)];
    const adaptadas = adaptarPiezasAFormato(piezas, iphone, iphone, { mantenerZonaReloj: true });

    expect(adaptadas).toEqual(piezas);
    expect(adaptadas).not.toBe(piezas);
  });

  it('escala proporcionalmente sin deformar al exportar de móvil vertical a redes o escritorio', () => {
    const piezas = [
      crearPiezaPrueba('p1', 70, 700, 460, 560),
      crearPiezaPrueba('p2', 580, 740, 440, 440),
    ];

    for (const destino of [android, redes, escritorio]) {
      const { areaUtil } = calcularZonaSegura(destino, {
        mantenerZonaReloj: destino.esPantallaBloqueo,
      });
      const adaptadas = adaptarPiezasAFormato(piezas, iphone, destino, {
        mantenerZonaRelojOrigen: true,
        mantenerZonaRelojDestino: destino.esPantallaBloqueo,
      });

      expect(adaptadas).toHaveLength(2);
      for (let i = 0; i < piezas.length; i++) {
        const orig = piezas[i]!;
        const nueva = adaptadas[i]!;
        // Conserva relación de aspecto (sin deformar fotos)
        const ratioOrig = orig.ancho / orig.alto;
        const ratioNueva = nueva.ancho / nueva.alto;
        expect(Math.abs(ratioOrig - ratioNueva)).toBeLessThan(0.03);
        expect(nueva.rotacion).toBe(orig.rotacion);
        expect(nueva.x).toBeGreaterThanOrEqual(areaUtil.x - 1);
        expect(nueva.y).toBeGreaterThanOrEqual(areaUtil.y - 1);
        expect(nueva.x + nueva.ancho).toBeLessThanOrEqual(areaUtil.x + areaUtil.ancho + 1);
        expect(nueva.y + nueva.alto).toBeLessThanOrEqual(areaUtil.y + areaUtil.alto + 1);
      }
    }
  });

  it('devuelve lista vacía si no hay piezas', () => {
    expect(adaptarPiezasAFormato([], iphone, escritorio)).toEqual([]);
  });
});

describe('calcularEscalaSeguraCanvas', () => {
  it('devuelve 1 para todos los formatos que caben bajo el límite de píxeles móvil', () => {
    const iphone = obtenerFormatoPorId('movil-iphone')!;
    const escritorio = obtenerFormatoPorId('escritorio')!;

    expect(calcularEscalaSeguraCanvas(iphone.ancho, iphone.alto)).toBe(1);
    expect(calcularEscalaSeguraCanvas(escritorio.ancho, escritorio.alto)).toBe(1);
  });

  it('reduce uniformemente la escala cuando el formato excede MAX_PIXELES_CANVAS_MOVIL', () => {
    const posterA3 = obtenerFormatoPorId('poster-a3')!;
    const escala = calcularEscalaSeguraCanvas(posterA3.ancho, posterA3.alto);

    expect(escala).toBeLessThan(1);
    expect(escala).toBeGreaterThan(0);
    const pixelesFinales = Math.floor(posterA3.ancho * escala) * Math.floor(posterA3.alto * escala);
    expect(pixelesFinales).toBeLessThanOrEqual(MAX_PIXELES_CANVAS_MOVIL);
  });
});

describe('construirNombreArchivoExportacion', () => {
  it('genera un nombre descriptivo con formato, dimensiones y extensión (stories-9x16 para Stories)', () => {
    const iphone = obtenerFormatoPorId('movil-iphone')!;
    const stories = obtenerFormatoPorId('movil-generico')!;
    expect(construirNombreArchivoExportacion(iphone, 'png')).toBe(
      'vision-board-movil-iphone-1170x2532.png',
    );
    expect(construirNombreArchivoExportacion(iphone, 'jpg')).toBe(
      'vision-board-movil-iphone-1170x2532.jpg',
    );
    expect(construirNombreArchivoExportacion(stories, 'png')).toBe(
      'vision-board-stories-9x16-1080x1920.png',
    );
  });
});
