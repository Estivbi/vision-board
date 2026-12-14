import type { AreaVida } from './tipos';

/**
 * Mapa mínimo `slug -> { plantillaId, area }` para resolver `?tema=` en el editor
 * sin arrastrar al bundle JavaScript de `/crear` los textos largos y FAQs de SEO.
 */
export interface MapeoTemaEditor {
  readonly slug: string;
  readonly plantillaId: 'editorial-papel' | 'polaroid-diario' | 'nocturno-oled';
  readonly area: AreaVida;
}

export const MAPA_TEMAS_EDITOR: Readonly<Record<string, MapeoTemaEditor>> = {
  '2027': { slug: '2027', plantillaId: 'editorial-papel', area: 'carrera' },
  viajes: { slug: 'viajes', plantillaId: 'polaroid-diario', area: 'viajes' },
  dinero: { slug: 'dinero', plantillaId: 'nocturno-oled', area: 'dinero' },
  salud: { slug: 'salud', plantillaId: 'editorial-papel', area: 'salud' },
  pareja: { slug: 'pareja', plantillaId: 'polaroid-diario', area: 'relaciones' },
  'nuevo-hogar': { slug: 'nuevo-hogar', plantillaId: 'editorial-papel', area: 'hogar' },
  estudios: { slug: 'estudios', plantillaId: 'nocturno-oled', area: 'aprendizaje' },
  carrera: { slug: 'carrera', plantillaId: 'editorial-papel', area: 'carrera' },
} as const;

export function obtenerMapeoTemaEditor(slug: string): MapeoTemaEditor | undefined {
  return MAPA_TEMAS_EDITOR[slug];
}
