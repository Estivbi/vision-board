import { describe, expect, it } from 'vitest';

// Test mínimo del Hito 0 para verificar que el corredor de Vitest ejecuta
// correctamente en local y en CI (la comprobación de tipos la hace tsc --noEmit).
// Se sustituirá por los tests de dominio en el Hito 1.
describe('esqueleto de pruebas', () => {
  it('ejecuta Vitest correctamente', () => {
    const proyecto = {
      nombre: 'vision-board',
      privacidadLocal: true,
    } as const;
    expect(proyecto.privacidadLocal).toBe(true);
  });
});
