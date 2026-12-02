import { describe, expect, it } from 'vitest';
import {
  AREAS_VIDA,
  FRASES_POR_AREA,
  PALETAS_INICIALES,
  PLANTILLAS_INICIALES,
  obtenerPaletaPorId,
  obtenerPlantillaPorId,
} from './plantillas';

describe('catálogo de paletas y plantillas iniciales', () => {
  it('incluye 8 paletas y 8 plantillas iniciales con identificadores únicos', () => {
    expect(PALETAS_INICIALES).toHaveLength(8);
    expect(PLANTILLAS_INICIALES).toHaveLength(8);

    const idsPaletas = new Set(PALETAS_INICIALES.map((p) => p.id));
    const idsPlantillas = new Set(PLANTILLAS_INICIALES.map((p) => p.id));
    expect(idsPaletas.size).toBe(8);
    expect(idsPlantillas.size).toBe(8);
  });

  it('incluye las 3 plantillas validadas en DESIGN.md', () => {
    expect(obtenerPlantillaPorId('editorial-papel')).toBeDefined();
    expect(obtenerPlantillaPorId('polaroid-diario')).toBeDefined();
    expect(obtenerPlantillaPorId('nocturno-oled')).toBeDefined();
  });

  it('vincula cada plantilla a una paleta existente y valores de armonización acotados', () => {
    for (const plantilla of PLANTILLAS_INICIALES) {
      const paleta = obtenerPaletaPorId(plantilla.paletaId);
      expect(paleta).toBeDefined();
      expect(plantilla.separacionRelativa).toBeGreaterThan(0);
      expect(plantilla.separacionRelativa).toBeLessThan(0.1);
      expect(plantilla.armonizacion.grano).toBeGreaterThanOrEqual(0);
      expect(plantilla.armonizacion.grano).toBeLessThanOrEqual(0.25);
    }
  });
});

describe('áreas de la vida y frases sugeridas', () => {
  it('cubre las 8 áreas de la especificación con al menos 3 frases cada una', () => {
    expect(AREAS_VIDA).toHaveLength(8);
    for (const area of AREAS_VIDA) {
      const frases = FRASES_POR_AREA[area.id];
      expect(frases.length).toBeGreaterThanOrEqual(3);
      for (const frase of frases) {
        expect(frase.trim().length).toBeGreaterThan(5);
      }
    }
  });

  it('cumple la regla de producto: sin promesas de resultados ni lenguaje de atracción', () => {
    const terminosProhibidos = /\b(atrae\w*|universo|manifiest\w*|milagro\w*|garantiz\w*)\b/i;

    for (const frases of Object.values(FRASES_POR_AREA)) {
      for (const frase of frases) {
        expect(frase).not.toMatch(terminosProhibidos);
      }
    }
  });
});
