import { describe, expect, it } from 'vitest';
import { TAMANO_FUENTE_TEXTO } from '../exportacion/constantes';
import { calcularAjusteTexto, TAMANO_MINIMO_TEXTO } from './ajusteTexto';

describe('calcularAjusteTexto', () => {
  it('mantiene TAMANO_FUENTE_TEXTO cuando la caja es amplia', () => {
    expect(calcularAjusteTexto('Viajar mucho', 'cita', 560, 260).tamanoFuente).toBe(
      TAMANO_FUENTE_TEXTO.cita,
    );
    expect(calcularAjusteTexto('MI 2027', 'titulo', 640, 200).tamanoFuente).toBe(
      TAMANO_FUENTE_TEXTO.titulo,
    );
  });

  it('reduce la fuente en cajas estrechas para no partir palabras largas ni mayúsculas', () => {
    const cita = calcularAjusteTexto('Éxito laboral · teletrabajo 100 %', 'cita', 220, 240);
    expect(cita.tamanoFuente).toBeLessThan(34);
    expect(cita.tamanoFuente).toBeGreaterThanOrEqual(TAMANO_MINIMO_TEXTO);

    const titulo = calcularAjusteTexto('VIAJES 2027', 'titulo', 220, 200);
    expect(titulo.tamanoFuente).toBeLessThan(48);
  });

  it('respeta el tamaño mínimo si el texto no cabe ni al mínimo', () => {
    const ajuste = calcularAjusteTexto(
      'Una frase extremadamente larga con muchísimas palabras pensada para forzar el suelo mínimo de legibilidad',
      'cita',
      140,
      70,
    );
    expect(ajuste.tamanoFuente).toBe(TAMANO_MINIMO_TEXTO);
  });

  it('usa el medidor real inyectado cuando se proporciona (consistencia vista previa/exportación)', () => {
    const medidorAncho = (texto: string, tamano: number) => texto.length * tamano * 0.8;
    const ajuste = calcularAjusteTexto('ALEJANDRO', 'titulo', 260, 160, medidorAncho);
    expect(ajuste.tamanoFuente * 0.8 * 'ALEJANDRO'.length).toBeLessThanOrEqual(
      260 - ajuste.padding * 2,
    );
  });
});
