import { describe, expect, it } from 'vitest';
import { calcularAjusteTexto } from './ajusteTexto';

describe('calcularAjusteTexto', () => {
  it('mantiene el tamaño base cuando la caja es amplia', () => {
    const ajuste = calcularAjusteTexto('Viajar mucho', 'cita', 500, 220);
    expect(ajuste.tamanoFuente).toBe(42);
  });

  it('reduce la fuente en cajas estrechas para no partir palabras largas como Alejandro o Teletrabajo', () => {
    const ajuste = calcularAjusteTexto('Éxito laboral · teletrabajo 100 %', 'cita', 220, 240);
    expect(ajuste.tamanoFuente).toBeLessThan(34);
    expect(ajuste.tamanoFuente).toBeGreaterThanOrEqual(16);
  });

  it('reduce la fuente en cajas bajas para que no se recorten frases de varias líneas', () => {
    const ajuste = calcularAjusteTexto(
      'Que contraten a mi hermana y salud para mis padres y abuelos',
      'cita',
      320,
      120,
    );
    expect(ajuste.tamanoFuente).toBeLessThan(28);
  });
});
