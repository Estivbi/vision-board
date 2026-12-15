import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AREAS_VIDA, PLANTILLAS_APROBADAS } from './plantillas';
import { URLS_IMAGENES_MUESTRA, crearPiezasEjemplo, esImagenMuestra } from './tablerosEjemplo';

describe('tableros de ejemplo precargados por temática', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('expone 15 imágenes sintéticas locales en /muestra/ sin URLs externas', () => {
    const entradas = Object.entries(URLS_IMAGENES_MUESTRA);
    expect(entradas).toHaveLength(15);
    for (const [id, url] of entradas) {
      expect(esImagenMuestra(id)).toBe(true);
      expect(url.startsWith('/muestra/')).toBe(true);
    }
    expect(esImagenMuestra('img-usuario-123')).toBe(false);
  });

  it('genera 4 fotos temáticas + 3 textos editoriales (título, cita, etiqueta) con año 2027 para cada área', () => {
    for (const area of AREAS_VIDA) {
      for (const plantilla of PLANTILLAS_APROBADAS) {
        const piezas = crearPiezasEjemplo({
          area: area.id,
          plantillaId: plantilla.id,
          formatoId: 'movil-iphone',
        });

        const imagenes = piezas.filter((p) => p.tipo === 'imagen');
        const textos = piezas.filter((p) => p.tipo === 'texto');

        expect(imagenes).toHaveLength(4);
        expect(textos).toHaveLength(3);
        expect(textos.some((t) => t.variante === 'titulo' && t.contenido.includes('2027'))).toBe(
          true,
        );
        for (const img of imagenes) {
          expect(esImagenMuestra(img.imagenId)).toBe(true);
          expect(img.bloqueada).toBe(false);
        }
        for (const txt of textos) {
          expect(txt.contenido).not.toContain('2026');
          expect(txt.bloqueada).toBe(false);
        }
      }
    }
  });
});
