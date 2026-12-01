import { describe, expect, it } from 'vitest';

// Test mínimo del Hito 0 para verificar que Vitest + TypeScript estricto
// ejecutan correctamente en local y en CI. Se sustituirá por los tests
// de dominio en el Hito 1.
describe('esqueleto de pruebas', () => {
  it('ejecuta Vitest con TypeScript estricto', () => {
    const proyecto: Readonly<{ nombre: string; privacidadLocal: boolean }> = {
      nombre: 'vision-board',
      privacidadLocal: true,
    };
    expect(proyecto.privacidadLocal).toBe(true);
  });
});
