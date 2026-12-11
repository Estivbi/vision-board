import { describe, expect, it } from 'vitest';
import { AREAS_VIDA, PLANTILLAS_APROBADAS } from '../editor/composicion/plantillas';
import { TEMATICAS, construirUrlEditorTematica, obtenerTematicaPorSlug } from './tematicas';

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const RAICES_PROHIBIDAS =
  /(manifest|atra[eiy]|univers|abundanc|energ|vibrac|garant|milagr|conseguiras|lograr|ayuda a|facilita|mejores decisiones)/i;

describe('catálogo de páginas temáticas SEO', () => {
  it('cubre exactamente los 8 slugs definidos en la especificación sin duplicados', () => {
    const slugsEsperados = [
      '2027',
      'viajes',
      'dinero',
      'salud',
      'pareja',
      'nuevo-hogar',
      'estudios',
      'carrera',
    ];
    expect(TEMATICAS.map((t) => t.slug)).toEqual(slugsEsperados);
    expect(new Set(TEMATICAS.map((t) => t.slug)).size).toBe(8);
  });

  it('vincula cada temática a una plantilla aprobada y a un área de vida válida', () => {
    const idsAprobados = new Set(PLANTILLAS_APROBADAS.map((p) => p.id));
    const areasValidas = new Set(AREAS_VIDA.map((a) => a.id));

    for (const tematica of TEMATICAS) {
      expect(idsAprobados.has(tematica.plantillaId)).toBe(true);
      expect(areasValidas.has(tematica.area)).toBe(true);
      expect(tematica.frasesSugeridas.length).toBeGreaterThanOrEqual(4);
      expect(tematica.ideasVisuales.length).toBeGreaterThanOrEqual(3);
      expect(tematica.preguntasFrecuentes).toHaveLength(3);
    }
  });

  it('genera enlaces directos al editor con plantilla y área precargadas', () => {
    const viajes = obtenerTematicaPorSlug('viajes');
    expect(viajes).toBeDefined();
    expect(construirUrlEditorTematica(viajes!)).toBe(
      `/crear?plantilla=${viajes!.plantillaId}&area=${viajes!.area}`,
    );
    expect(obtenerTematicaPorSlug('inexistente')).toBeUndefined();
  });

  it('mantiene cero promesas de resultados ni lenguaje de atracción en todos los textos', () => {
    for (const tematica of TEMATICAS) {
      const textos = [
        tematica.etiquetaCorta,
        tematica.resumen,
        tematica.titulo,
        tematica.metaDescription,
        tematica.h1,
        tematica.intro,
        ...tematica.ideasVisuales,
        ...tematica.frasesSugeridas,
        ...tematica.preguntasFrecuentes.flatMap((faq) => [faq.pregunta, faq.respuesta]),
      ];

      for (const texto of textos) {
        expect(normalizarTexto(texto)).not.toMatch(RAICES_PROHIBIDAS);
      }
    }
  });
});
