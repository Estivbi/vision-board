import { describe, expect, it } from 'vitest';
import { PLANTILLAS_APROBADAS } from '../editor/composicion/plantillas';
import { GUIAS, obtenerGuiaPorSlug } from './guias';
import { TEMATICAS } from './tematicas';

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const RAICES_PROHIBIDAS =
  /(manifest|atra[eiy]|univers|abundanc|energ|vibrac|garant|milagr|conseguiras|lograr|ayuda a|facilita|mejores decisiones)/i;

describe('catálogo de guías de apoyo SEO', () => {
  it('incluye exactamente las 4 guías previstas en la especificación sin duplicados', () => {
    expect(GUIAS.map((g) => g.slug)).toEqual([
      'como-hacer-un-vision-board',
      'ideas-por-areas',
      'frases-para-tu-tablero',
      'como-ponerlo-de-fondo-en-el-movil',
    ]);
    expect(new Set(GUIAS.map((g) => g.slug)).size).toBe(4);
    expect(obtenerGuiaPorSlug('como-hacer-un-vision-board')).toBeDefined();
    expect(obtenerGuiaPorSlug('inexistente')).toBeUndefined();
  });

  it('enlaza únicamente a temáticas existentes y a rutas válidas del editor', () => {
    const slugsTematicas = new Set(TEMATICAS.map((t) => t.slug));
    const idsPlantillasAprobadas = new Set(PLANTILLAS_APROBADAS.map((p) => p.id));

    for (const guia of GUIAS) {
      expect(guia.secciones.length).toBeGreaterThanOrEqual(3);
      expect(guia.tiempoLecturaMin).toBeGreaterThanOrEqual(2);
      expect(guia.ctaUrl.startsWith('/crear')).toBe(true);
      const urlCta = new URL(guia.ctaUrl, 'https://ejemplo.local');
      const plantillaParam = urlCta.searchParams.get('plantilla');
      if (plantillaParam) {
        expect(idsPlantillasAprobadas.has(plantillaParam)).toBe(true);
      }
      expect(guia.tematicasRelacionadas.length).toBeGreaterThanOrEqual(2);
      for (const slugTematica of guia.tematicasRelacionadas) {
        expect(slugTematica).toBeTruthy();
        expect(slugsTematicas.has(slugTematica)).toBe(true);
      }
    }
  });

  it('mantiene tono realista sin promesas ni lenguaje de atracción en todas las guías', () => {
    for (const guia of GUIAS) {
      const textos = [
        guia.titulo,
        guia.metaDescription,
        guia.h1,
        guia.resumen,
        guia.intro,
        guia.ctaTexto,
        ...guia.secciones.flatMap((s) => [s.titulo, ...s.parrafos, ...(s.lista ?? [])]),
      ];

      for (const texto of textos) {
        expect(normalizarTexto(texto)).not.toMatch(RAICES_PROHIBIDAS);
      }
    }
  });
});
