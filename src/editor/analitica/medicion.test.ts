import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DOMINIO_MARCA_AGUA,
  RUTA_CORTA_MARCA_AGUA,
  obtenerAnioObjetivo,
} from '../exportacion/constantes';
import {
  ADAPTADOR_MEDICION_NULO,
  configurarAdaptadorMedicion,
  extraerUtmDeUrl,
  registrarEvento,
  type EventoMedicion,
} from './medicion';

describe('interfaz de medición sin cookies y constantes de temporada', () => {
  afterEach(() => {
    configurarAdaptadorMedicion(ADAPTADOR_MEDICION_NULO);
  });

  it('calcula el año objetivo dinámicamente (oct-dic apunta al año siguiente, ene-sep al actual)', () => {
    expect(obtenerAnioObjetivo(new Date(2026, 11, 13))).toBe(2027);
    expect(obtenerAnioObjetivo(new Date(2027, 0, 15))).toBe(2027);
    expect(obtenerAnioObjetivo(new Date(2027, 9, 1))).toBe(2028);
    expect(DOMINIO_MARCA_AGUA).toBe('stibios · @caroldev3');
    expect(RUTA_CORTA_MARCA_AGUA).toBe('');
  });

  it('extrae y sanitiza UTM por canal sin almacenar cookies ni datos personales', () => {
    expect(
      extraerUtmDeUrl('?utm_source=Instagram&utm_medium=Stories&utm_campaign=vb_2027'),
    ).toEqual({
      source: 'instagram',
      medium: 'stories',
      campaign: 'vb_2027',
    });
    expect(extraerUtmDeUrl('?plantilla=editorial-papel')).toBeUndefined();
    expect(extraerUtmDeUrl('?utm_source=ig<script>')).toEqual({ source: 'igscript' });
  });

  it('usa el adaptador nulo por defecto y reenvía eventos tipados cuando hay adaptador', () => {
    expect(() =>
      registrarEvento({
        tipo: 'tablero_iniciado',
        origen: 'directo',
      }),
    ).not.toThrow();

    const enviados: EventoMedicion[] = [];
    configurarAdaptadorMedicion({
      enviar(evento) {
        enviados.push(evento);
      },
    });

    registrarEvento({
      tipo: 'tablero_exportado',
      formatoId: 'movil-iphone',
      tipoArchivo: 'png',
      via: 'descarga',
      utm: { source: 'instagram' },
    });
    registrarEvento({ tipo: 'clic_pro', origen: 'formato_pro', detalle: 'poster-a3' });
    registrarEvento({ tipo: 'meta_creada', origen: 'tablero' });
    registrarEvento({ tipo: 'fondo_plan_exportado', alcance: 'mes' });
    registrarEvento({ tipo: 'compartido_copiado', objetivo: 'hashtags' });

    expect(enviados).toHaveLength(5);
    expect(enviados[0]?.utm).toEqual({ source: 'instagram' });
  });

  it('aisla cualquier excepción del adaptador para no interrumpir el editor ni el modo offline', () => {
    const adaptadorConFallo = {
      enviar: vi.fn(() => {
        throw new Error('Red no disponible');
      }),
    };
    configurarAdaptadorMedicion(adaptadorConFallo);

    expect(() =>
      registrarEvento({
        tipo: 'fondo_plan_exportado',
        alcance: 'anio',
      }),
    ).not.toThrow();
    expect(adaptadorConFallo.enviar).toHaveBeenCalledTimes(1);
  });
});
