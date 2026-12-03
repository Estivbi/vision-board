import { describe, expect, it } from 'vitest';
import {
  AREAS_VIDA,
  FRASES_POR_AREA,
  PALETAS_INICIALES,
  PLANTILLAS_APROBADAS,
  PLANTILLAS_INICIALES,
  obtenerPaletaPorId,
  obtenerPlantillaPorId,
} from './plantillas';

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function luminanciaRelativa(hex: string): number {
  const limpio = hex.replace('#', '');
  const canales = [0, 2, 4].map((offset) => {
    const v = parseInt(limpio.slice(offset, offset + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * canales[0]! + 0.7152 * canales[1]! + 0.0722 * canales[2]!;
}

function ratioContraste(hexA: string, hexB: string): number {
  const l1 = luminanciaRelativa(hexA);
  const l2 = luminanciaRelativa(hexB);
  const clara = Math.max(l1, l2);
  const oscura = Math.min(l1, l2);
  return (clara + 0.05) / (oscura + 0.05);
}

describe('catálogo de paletas y plantillas iniciales', () => {
  it('incluye 8 paletas y 8 plantillas iniciales con identificadores únicos', () => {
    expect(PALETAS_INICIALES).toHaveLength(8);
    expect(PLANTILLAS_INICIALES).toHaveLength(8);

    const idsPaletas = new Set(PALETAS_INICIALES.map((p) => p.id));
    const idsPlantillas = new Set(PLANTILLAS_INICIALES.map((p) => p.id));
    expect(idsPaletas.size).toBe(8);
    expect(idsPlantillas.size).toBe(8);
  });

  it('expone como aprobadas exactamente las 3 plantillas validadas en DESIGN.md', () => {
    expect(PLANTILLAS_APROBADAS.map((p) => p.id)).toEqual([
      'editorial-papel',
      'polaroid-diario',
      'nocturno-oled',
    ]);

    expect(obtenerPaletaPorId('papel-calido')?.fondo).toBe('#F5F0E8');
    expect(obtenerPaletaPorId('lino-salvia')?.fondo).toBe('#EAE3D7');
    expect(obtenerPaletaPorId('nocturno-obsidiana')?.fondo).toBe('#131211');
  });

  it('cumple contraste WCAG AA (>= 4.5:1) para tinta y tintaSuave sobre fondo y superficie', () => {
    for (const paleta of PALETAS_INICIALES) {
      expect(ratioContraste(paleta.tinta, paleta.fondo)).toBeGreaterThanOrEqual(4.5);
      expect(ratioContraste(paleta.tinta, paleta.superficie)).toBeGreaterThanOrEqual(4.5);
      expect(ratioContraste(paleta.tintaSuave, paleta.fondo)).toBeGreaterThanOrEqual(4.5);
      expect(ratioContraste(paleta.tintaSuave, paleta.superficie)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('vincula cada plantilla a una paleta existente y valores de armonización acotados', () => {
    for (const plantilla of PLANTILLAS_INICIALES) {
      const paleta = obtenerPaletaPorId(plantilla.paletaId);
      expect(paleta).toBeDefined();
      expect(plantilla.separacionRelativa).toBeGreaterThan(0);
      expect(plantilla.separacionRelativa).toBeLessThan(0.1);
      expect(plantilla.armonizacion.grano).toBeGreaterThanOrEqual(0);
      expect(plantilla.armonizacion.grano).toBeLessThanOrEqual(0.25);
      if (plantilla.modo === 'polaroid') {
        expect(plantilla.rotacionMaximaGrados).toBeGreaterThan(0);
      }
    }
    expect(obtenerPlantillaPorId('inexistente')).toBeUndefined();
  });
});

describe('áreas de la vida y frases sugeridas', () => {
  it('cubre las 8 áreas únicas de la especificación con al menos 3 frases cada una', () => {
    expect(AREAS_VIDA).toHaveLength(8);
    expect(new Set(AREAS_VIDA.map((a) => a.id)).size).toBe(8);

    for (const area of AREAS_VIDA) {
      const frases = FRASES_POR_AREA[area.id];
      expect(frases.length).toBeGreaterThanOrEqual(3);
      for (const frase of frases) {
        expect(frase.trim().length).toBeGreaterThan(5);
      }
    }
  });

  it('cumple la regla de producto: sin promesas de resultados ni lenguaje de atracción', () => {
    const raicesProhibidas =
      /(manifest|atra[eiy]|univers|abundanc|energ|vibrac|garant|milagr|conseguiras|lograras)/i;

    // Verificación de que el propio guardarraíl detecta términos prohibidos con tilde o conjugados.
    expect(normalizarTexto('Manifestar abundancia y vibración')).toMatch(raicesProhibidas);
    expect(normalizarTexto('Atraigo lo que quiero y lograrás todo')).toMatch(raicesProhibidas);

    for (const frases of Object.values(FRASES_POR_AREA)) {
      for (const frase of frases) {
        expect(normalizarTexto(frase)).not.toMatch(raicesProhibidas);
      }
    }
  });
});
