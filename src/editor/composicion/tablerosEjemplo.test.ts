import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AREAS_VIDA, PLANTILLAS_APROBADAS } from './plantillas';
import { URLS_IMAGENES_MUESTRA, crearPiezasEjemplo, esImagenMuestra } from './tablerosEjemplo';

describe('tableros de ejemplo precargados (P0.5)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 14));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('expone 5 imágenes sintéticas locales en /muestra/ sin URLs externas', () => {
    const entradas = Object.entries(URLS_IMAGENES_MUESTRA);
    expect(entradas).toHaveLength(5);
    for (const [id, url] of entradas) {
      expect(esImagenMuestra(id)).toBe(true);
      expect(url.startsWith('/muestra/')).toBe(true);
    }
    expect(esImagenMuestra('img-usuario-123')).toBe(false);
  });

  it('genera un tablero completo, editable y con año objetivo 2027 para cada área y plantilla aprobada', () => {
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
        expect(textos.length).toBeGreaterThanOrEqual(1);
        for (const img of imagenes) {
          expect(esImagenMuestra(img.imagenId)).toBe(true);
          expect(img.bloqueada).toBe(false);
        }
        for (const txt of textos) {
          expect(txt.contenido).toContain('2027');
          expect(txt.contenido).not.toContain('2026');
          expect(txt.bloqueada).toBe(false);
        }
      }
    }
  });
});
