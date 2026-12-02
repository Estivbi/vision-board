import { describe, expect, it } from 'vitest';
import { obtenerFormatoPorId } from '../exportacion/formatos';
import { calcularZonaSegura } from '../exportacion/zonaSegura';
import { componerAutomaticamente } from './autoComposicion';
import { obtenerPlantillaPorId } from './plantillas';
import type { Pieza, Rectangulo } from './tipos';

function crearPiezasPrueba(cantidad: number): Pieza[] {
  return Array.from({ length: cantidad }, (_, indice) => ({
    id: `pieza-${indice + 1}`,
    tipo: 'imagen',
    imagenId: `img-${indice + 1}`,
    textoAlternativo: `Foto ${indice + 1}`,
    x: 0,
    y: 0,
    ancho: 100,
    alto: 100,
    rotacion: 0,
    bloqueada: false,
  }));
}

function seSolapan(a: Rectangulo, b: Rectangulo): boolean {
  return a.x < b.x + b.ancho && a.x + a.ancho > b.x && a.y < b.y + b.alto && a.y + a.alto > b.y;
}

describe('composición automática', () => {
  const iphone = obtenerFormatoPorId('movil-iphone')!;
  const escritorio = obtenerFormatoPorId('escritorio')!;
  const editorial = obtenerPlantillaPorId('editorial-papel')!;
  const polaroid = obtenerPlantillaPorId('polaroid-diario')!;
  const nocturno = obtenerPlantillaPorId('nocturno-oled')!;

  it('devuelve un array vacío cuando no hay piezas', () => {
    expect(componerAutomaticamente([], iphone, editorial)).toEqual([]);
  });

  it('es determinista y no muta las piezas de entrada', () => {
    const entrada = crearPiezasPrueba(5);
    const instantanea = structuredClone(entrada);

    const primera = componerAutomaticamente(entrada, iphone, editorial);
    const segunda = componerAutomaticamente(entrada, iphone, editorial);

    expect(primera).toEqual(segunda);
    expect(entrada).toEqual(instantanea);
  });

  it('coloca entre 1 y 12 piezas dentro del área útil sin solapes en modos rejilla y editorial', () => {
    const cantidades = [1, 2, 3, 4, 5, 6, 8, 12];
    const plantillasSinSolape = [editorial, nocturno];
    const formatos = [iphone, escritorio];

    for (const formato of formatos) {
      const { areaUtil } = calcularZonaSegura(formato);
      for (const plantilla of plantillasSinSolape) {
        for (const n of cantidades) {
          const resultado = componerAutomaticamente(crearPiezasPrueba(n), formato, plantilla);
          expect(resultado).toHaveLength(n);

          for (const pieza of resultado) {
            expect(pieza.ancho).toBeGreaterThan(0);
            expect(pieza.alto).toBeGreaterThan(0);
            expect(pieza.rotacion).toBe(0);
            expect(pieza.x).toBeGreaterThanOrEqual(areaUtil.x);
            expect(pieza.y).toBeGreaterThanOrEqual(areaUtil.y);
            expect(pieza.x + pieza.ancho).toBeLessThanOrEqual(areaUtil.x + areaUtil.ancho + 1);
            expect(pieza.y + pieza.alto).toBeLessThanOrEqual(areaUtil.y + areaUtil.alto + 1);
          }

          for (let i = 0; i < resultado.length; i++) {
            for (let j = i + 1; j < resultado.length; j++) {
              expect(seSolapan(resultado[i]!, resultado[j]!)).toBe(false);
            }
          }
        }
      }
    }
  });

  it('aplica rotaciones acotadas en el modo polaroid manteniendo las cajas dentro del área útil', () => {
    const { areaUtil } = calcularZonaSegura(iphone);
    const resultado = componerAutomaticamente(crearPiezasPrueba(5), iphone, polaroid);

    expect(resultado.some((p) => p.rotacion !== 0)).toBe(true);
    for (const pieza of resultado) {
      expect(Math.abs(pieza.rotacion)).toBeLessThanOrEqual(polaroid.rotacionMaximaGrados);
      expect(pieza.x).toBeGreaterThanOrEqual(areaUtil.x);
      expect(pieza.y).toBeGreaterThanOrEqual(areaUtil.y);
      expect(pieza.x + pieza.ancho).toBeLessThanOrEqual(areaUtil.x + areaUtil.ancho + 1);
      expect(pieza.y + pieza.alto).toBeLessThanOrEqual(areaUtil.y + areaUtil.alto + 1);
    }
  });

  it('respeta las piezas bloqueadas sin modificar sus coordenadas ni rotación', () => {
    const piezas = crearPiezasPrueba(4);
    const bloqueada: Pieza = {
      ...piezas[1]!,
      x: 123,
      y: 987,
      ancho: 250,
      alto: 300,
      rotacion: 7,
      bloqueada: true,
    };
    const entrada = [piezas[0]!, bloqueada, piezas[2]!, piezas[3]!];

    const resultado = componerAutomaticamente(entrada, iphone, editorial);
    const bloqueadaResultado = resultado.find((p) => p.id === bloqueada.id);

    expect(bloqueadaResultado).toEqual(bloqueada);
  });

  it('desplaza las piezas por debajo de la zona del reloj cuando está activada', () => {
    const { zonaReloj } = calcularZonaSegura(iphone, { mantenerZonaReloj: true });
    const resultado = componerAutomaticamente(crearPiezasPrueba(4), iphone, editorial, {
      mantenerZonaReloj: true,
    });

    for (const pieza of resultado) {
      expect(pieza.y).toBeGreaterThanOrEqual(zonaReloj!.alto);
    }
  });
});
