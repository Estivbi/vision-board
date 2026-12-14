import { describe, expect, it } from 'vitest';
import { FORMATOS_EXPORTACION, obtenerFormatoPorId } from './formatos';

describe('formatos de exportación', () => {
  it('define los 8 formatos de la especificación (5 gratis y 3 Pro)', () => {
    expect(FORMATOS_EXPORTACION).toHaveLength(8);
    expect(FORMATOS_EXPORTACION.filter((f) => f.plan === 'gratis')).toHaveLength(5);
    expect(FORMATOS_EXPORTACION.filter((f) => f.plan === 'pro')).toHaveLength(3);
  });

  it('mantiene las dimensiones exactas de la tabla de spec.md', () => {
    const porId = Object.fromEntries(
      FORMATOS_EXPORTACION.map((f) => [f.id, `${f.ancho}x${f.alto}`]),
    );

    expect(porId).toEqual({
      'movil-iphone': '1170x2532',
      'movil-android': '1080x2400',
      'movil-generico': '1080x1920',
      'redes-vertical': '1080x1350',
      escritorio: '1920x1080',
      tablet: '1668x2388',
      'escritorio-qhd': '2560x1440',
      'poster-a3': '3508x4961',
    });
  });

  it('marca pantalla de bloqueo en iPhone y Android, Stories 9:16 sin reloj y PDF solo en póster A3', () => {
    const pantallaBloqueo = FORMATOS_EXPORTACION.filter((f) => f.esPantallaBloqueo).map(
      (f) => f.id,
    );
    expect(pantallaBloqueo).toEqual(['movil-iphone', 'movil-android']);
    expect(obtenerFormatoPorId('movil-generico')?.nombre).toBe('Stories / Reel 9:16');
    expect(obtenerFormatoPorId('movil-generico')?.esPantallaBloqueo).toBe(false);

    const formatosPdf = FORMATOS_EXPORTACION.filter((f) => f.salida === 'pdf').map((f) => f.id);
    expect(formatosPdf).toEqual(['poster-a3']);
  });

  it('asigna orientación coherente con ancho y alto', () => {
    for (const formato of FORMATOS_EXPORTACION) {
      const esperada = formato.ancho >= formato.alto ? 'horizontal' : 'vertical';
      expect(formato.orientacion).toBe(esperada);
    }
  });

  it('permite recuperar un formato por id y devuelve undefined si no existe', () => {
    expect(obtenerFormatoPorId('movil-iphone')?.ancho).toBe(1170);
    expect(obtenerFormatoPorId('inexistente' as never)).toBeUndefined();
  });
});
