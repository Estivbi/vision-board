import { describe, expect, it } from 'vitest';
import { obtenerFormatoPorId } from '../exportacion/formatos';
import { calcularZonaSegura } from '../exportacion/zonaSegura';
import {
  MAX_PIEZAS_AUTO_COMPOSICION,
  calcularBoundingBoxRotado,
  componerAutomaticamente,
  encontrarHuecoLibre,
} from './autoComposicion';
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

  it('rechaza superar el límite máximo de piezas para evitar celdas degeneradas', () => {
    expect(() =>
      componerAutomaticamente(
        crearPiezasPrueba(MAX_PIEZAS_AUTO_COMPOSICION + 1),
        iphone,
        editorial,
      ),
    ).toThrow();
  });

  it('es determinista y no muta las piezas de entrada', () => {
    const entrada = crearPiezasPrueba(5);
    const instantanea = structuredClone(entrada);

    const primera = componerAutomaticamente(entrada, iphone, editorial);
    const segunda = componerAutomaticamente(entrada, iphone, editorial);

    expect(primera).toEqual(segunda);
    expect(entrada).toEqual(instantanea);
  });

  it('apila 2 piezas en 1 columna en formatos verticales para evitar tiras estrechas', () => {
    const resultado = componerAutomaticamente(crearPiezasPrueba(2), iphone, nocturno);
    expect(resultado[0]!.x).toBe(resultado[1]!.x);
    expect(resultado[1]!.y).toBeGreaterThan(resultado[0]!.y + resultado[0]!.alto);
  });

  it('intercala fotos y textos en lugar de apilar todas las fotos arriba y todos los textos abajo', () => {
    const mixtas: Pieza[] = [
      ...crearPiezasPrueba(4),
      ...Array.from({ length: 4 }, (_, i) => ({
        id: `txt-${i + 1}`,
        tipo: 'texto' as const,
        contenido: `Frase ${i + 1}`,
        variante: 'cita' as const,
        x: 0,
        y: 0,
        ancho: 200,
        alto: 120,
        rotacion: 0,
        bloqueada: false,
      })),
    ];

    const resultado = componerAutomaticamente(mixtas, iphone, editorial);
    const ordenVisual = [...resultado].sort((a, b) => a.y - b.y || a.x - b.x);
    // Primera fila/tramo debe alternar imagen y texto, no 4 imágenes seguidas.
    expect(ordenVisual[0]!.tipo).toBe('imagen');
    expect(ordenVisual[1]!.tipo).toBe('texto');
    expect(ordenVisual[2]!.tipo).toBe('imagen');
    expect(ordenVisual[3]!.tipo).toBe('texto');

    // Si hay una pieza de variante 'titulo', se mantiene en la primera celda.
    const conTitulo: Pieza[] = [
      {
        id: 'titulo-principal',
        tipo: 'texto',
        contenido: 'MI 2027',
        variante: 'titulo',
        x: 0,
        y: 0,
        ancho: 300,
        alto: 100,
        rotacion: 0,
        bloqueada: false,
      },
      ...mixtas,
    ];
    const resultadoConTitulo = componerAutomaticamente(conTitulo, iphone, editorial);
    const ordenConTitulo = [...resultadoConTitulo].sort((a, b) => a.y - b.y || a.x - b.x);
    expect(ordenConTitulo[0]!.id).toBe('titulo-principal');
    expect(ordenConTitulo[1]!.tipo).toBe('imagen');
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

  it('mantiene el bounding box rotado dentro del área útil en modo polaroid (5 y 12 piezas)', () => {
    const { areaUtil, zonaReloj } = calcularZonaSegura(iphone, { mantenerZonaReloj: true });

    for (const n of [5, 12]) {
      const resultado = componerAutomaticamente(crearPiezasPrueba(n), iphone, polaroid, {
        mantenerZonaReloj: true,
      });

      expect(resultado.some((p) => p.rotacion !== 0)).toBe(true);
      for (const pieza of resultado) {
        expect(Math.abs(pieza.rotacion)).toBeLessThanOrEqual(polaroid.rotacionMaximaGrados);
        const bbox = calcularBoundingBoxRotado(pieza, pieza.rotacion);
        expect(bbox.x).toBeGreaterThanOrEqual(areaUtil.x - 1);
        expect(bbox.y).toBeGreaterThanOrEqual(zonaReloj!.alto - 1);
        expect(bbox.x + bbox.ancho).toBeLessThanOrEqual(areaUtil.x + areaUtil.ancho + 1);
        expect(bbox.y + bbox.alto).toBeLessThanOrEqual(areaUtil.y + areaUtil.alto + 1);
      }
    }
  });

  it('respeta las piezas bloqueadas sin modificarlas ni solapar las piezas libres sobre ellas', () => {
    const piezas = crearPiezasPrueba(4);
    const bloqueada: Pieza = {
      ...piezas[1]!,
      x: 120,
      y: 750,
      ancho: 260,
      alto: 320,
      rotacion: 0,
      bloqueada: true,
    };
    const entrada = [piezas[0]!, bloqueada, piezas[2]!, piezas[3]!];

    const resultado = componerAutomaticamente(entrada, iphone, editorial);
    expect(resultado.map((p) => p.id)).toEqual(entrada.map((p) => p.id));

    const bloqueadaResultado = resultado[1]!;
    expect(bloqueadaResultado).toEqual(bloqueada);

    for (let i = 0; i < resultado.length; i++) {
      for (let j = i + 1; j < resultado.length; j++) {
        expect(seSolapan(resultado[i]!, resultado[j]!)).toBe(false);
      }
    }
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

describe('autoposicionamiento en huecos libres (encontrarHuecoLibre)', () => {
  const iphone = obtenerFormatoPorId('movil-iphone')!;
  const editorial = obtenerPlantillaPorId('editorial-papel')!;

  it('coloca la primera pieza dentro del área útil respetando la zona del reloj', () => {
    const { areaUtil, zonaReloj } = calcularZonaSegura(iphone, { mantenerZonaReloj: true });
    const hueco = encontrarHuecoLibre([], { ancho: 460, alto: 560 }, iphone, editorial, {
      mantenerZonaReloj: true,
    });

    expect(hueco.x).toBeGreaterThanOrEqual(areaUtil.x);
    expect(hueco.y).toBeGreaterThanOrEqual(zonaReloj!.alto);
    expect(hueco.x + hueco.ancho).toBeLessThanOrEqual(areaUtil.x + areaUtil.ancho);
    expect(hueco.y + hueco.alto).toBeLessThanOrEqual(areaUtil.y + areaUtil.alto);
  });

  it('encuentra huecos sin solape al añadir 4 fotos consecutivas', () => {
    const { areaUtil } = calcularZonaSegura(iphone, { mantenerZonaReloj: true });
    const acumuladas: Pieza[] = [];

    for (let i = 0; i < 4; i++) {
      const hueco = encontrarHuecoLibre(acumuladas, { ancho: 460, alto: 560 }, iphone, editorial, {
        mantenerZonaReloj: true,
      });

      expect(hueco.x).toBeGreaterThanOrEqual(areaUtil.x);
      expect(hueco.y).toBeGreaterThanOrEqual(areaUtil.y);
      expect(hueco.x + hueco.ancho).toBeLessThanOrEqual(areaUtil.x + areaUtil.ancho);
      expect(hueco.y + hueco.alto).toBeLessThanOrEqual(areaUtil.y + areaUtil.alto);

      for (const previa of acumuladas) {
        expect(seSolapan(hueco, previa)).toBe(false);
      }

      acumuladas.push({
        id: `foto-${i + 1}`,
        tipo: 'imagen',
        imagenId: `img-${i + 1}`,
        textoAlternativo: `Foto ${i + 1}`,
        x: hueco.x,
        y: hueco.y,
        ancho: hueco.ancho,
        alto: hueco.alto,
        rotacion: 0,
        bloqueada: false,
      });
    }
  });

  it('elige el hueco de menor solape y nunca sale del área útil cuando el lienzo está lleno', () => {
    const { areaUtil } = calcularZonaSegura(iphone, { mantenerZonaReloj: true });
    // Llenamos el área útil con 2 bloques que cubren casi todo salvo la franja inferior
    const existentes: Pieza[] = [
      {
        id: 'b1',
        tipo: 'imagen',
        imagenId: 'img-1',
        textoAlternativo: 'Bloque 1',
        x: areaUtil.x,
        y: areaUtil.y,
        ancho: areaUtil.ancho,
        alto: Math.round(areaUtil.alto * 0.75),
        rotacion: 0,
        bloqueada: false,
      },
    ];

    const hueco = encontrarHuecoLibre(existentes, { ancho: 460, alto: 520 }, iphone, editorial, {
      mantenerZonaReloj: true,
    });

    expect(hueco.x).toBeGreaterThanOrEqual(areaUtil.x);
    expect(hueco.y).toBeGreaterThanOrEqual(areaUtil.y);
    expect(hueco.x + hueco.ancho).toBeLessThanOrEqual(areaUtil.x + areaUtil.ancho);
    expect(hueco.y + hueco.alto).toBeLessThanOrEqual(areaUtil.y + areaUtil.alto);
    // Debe bajar hacia la parte inferior donde hay menos solape
    expect(hueco.y).toBeGreaterThan(areaUtil.y + areaUtil.alto * 0.5);
  });

  it('distribuye de forma asimétrica (diagonal) y con rotación acotada en Polaroid', () => {
    const polaroid = obtenerPlantillaPorId('polaroid-diario')!;
    const primera = encontrarHuecoLibre([], { ancho: 460, alto: 560 }, iphone, polaroid, {
      mantenerZonaReloj: true,
    });
    const segunda = encontrarHuecoLibre(
      [
        {
          id: 'p1',
          tipo: 'imagen',
          imagenId: 'img-1',
          textoAlternativo: 'Foto 1',
          x: primera.x,
          y: primera.y,
          ancho: primera.ancho,
          alto: primera.alto,
          rotacion: primera.rotacion,
          bloqueada: false,
        },
      ],
      { ancho: 460, alto: 560 },
      iphone,
      polaroid,
      { mantenerZonaReloj: true },
    );

    // La segunda se coloca al lado opuesto (no debajo en la misma columna) y con distinta inclinación
    expect(segunda.x).toBeGreaterThan(primera.x + primera.ancho * 0.5);
    expect(primera.rotacion).not.toBe(0);
    expect(segunda.rotacion).not.toBe(0);
    expect(Math.sign(primera.rotacion)).not.toBe(Math.sign(segunda.rotacion));
  });
});
