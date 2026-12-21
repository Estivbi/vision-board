import { describe, expect, it, vi } from 'vitest';
import {
  crearAdaptadorVercel,
  esEntornoLocal,
  serializarEventoParaVercel,
} from './adaptadorVercel';

describe('adaptador Vercel Web Analytics (sin cookies ni PII)', () => {
  it('serializa cada evento a propiedades planas con UTM sanitizados', () => {
    expect(
      serializarEventoParaVercel({
        tipo: 'tablero_exportado',
        formatoId: 'movil-generico',
        tipoArchivo: 'png',
        via: 'descarga',
        utm: { source: 'instagram', medium: 'stories' },
      }),
    ).toEqual({
      nombre: 'tablero_exportado',
      propiedades: {
        formatoId: 'movil-generico',
        tipoArchivo: 'png',
        via: 'descarga',
        utm_source: 'instagram',
        utm_medium: 'stories',
      },
    });

    expect(
      serializarEventoParaVercel({
        tipo: 'compartido_copiado',
        objetivo: 'hashtags',
      }),
    ).toEqual({
      nombre: 'compartido_copiado',
      propiedades: { objetivo: 'hashtags' },
    });
  });

  it('reenvía eventos al emisor inyectado', () => {
    const emitir = vi.fn();
    const adaptador = crearAdaptadorVercel(emitir);
    adaptador.enviar({ tipo: 'clic_pro', origen: 'formato_pro', detalle: 'poster-a3' });

    expect(emitir).toHaveBeenCalledWith('clic_pro', {
      origen: 'formato_pro',
      detalle: 'poster-a3',
    });
  });

  it('detecta entornos locales para no emitir tráfico de red en desarrollo ni en E2E', () => {
    expect(esEntornoLocal('127.0.0.1')).toBe(true);
    expect(esEntornoLocal('localhost')).toBe(true);
    expect(esEntornoLocal('mivisionboard.com')).toBe(false);
    expect(esEntornoLocal('vision-board-psi-nine.vercel.app')).toBe(false);
  });
});
