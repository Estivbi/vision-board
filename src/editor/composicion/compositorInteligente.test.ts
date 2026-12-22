import { describe, expect, it } from 'vitest';
import { obtenerFormatoPorId } from '../exportacion/formatos';
import { calcularZonaSegura } from '../exportacion/zonaSegura';
import {
  aplicarPropuestaAPiezas,
  detectarAreaYPlantillaDesdeTexto,
  generarPropuestaLocal,
  resumirOrientaciones,
  type FotoLocalEntrada,
} from './compositorInteligente';

const FOTOS_EJEMPLO: readonly FotoLocalEntrada[] = [
  { imagenId: 'img-h', textoAlternativo: 'Horizontal', ancho: 1200, alto: 800 },
  { imagenId: 'img-v', textoAlternativo: 'Vertical', ancho: 800, alto: 1200 },
  { imagenId: 'img-c', textoAlternativo: 'Cuadrada', ancho: 900, alto: 900 },
];

describe('compositorInteligente (Opción A local)', () => {
  it('resume orientaciones de fotos locales sin exponer datos de imagen', () => {
    expect(resumirOrientaciones(FOTOS_EJEMPLO)).toEqual({
      verticales: 1,
      horizontales: 1,
      cuadradas: 1,
      total: 3,
    });
  });

  it('detecta área y plantilla adecuada desde un resumen en español', () => {
    const viaje = detectarAreaYPlantillaDesdeTexto('Quiero viajar a Japón y hacer escapadas');
    expect(viaje.area).toBe('viajes');
    expect(viaje.plantillaId).toBe('polaroid-diario');

    const ahorro = detectarAreaYPlantillaDesdeTexto('Ahorrar un colchón y ordenar finanzas');
    expect(ahorro.area).toBe('dinero');
    expect(ahorro.plantillaId).toBe('nocturno-oled');

    const minimal = detectarAreaYPlantillaDesdeTexto('Hábitos de salud en estilo minimal oscuro');
    expect(minimal.area).toBe('salud');
    expect(minimal.plantillaId).toBe('nocturno-oled');
  });

  it('genera propuesta local con título, 2 frases y 3 metas para el planificador', () => {
    const propuesta = generarPropuestaLocal('Correr tres días y cocinar en casa', 2027, 0);
    expect(propuesta.modo).toBe('local');
    expect(propuesta.area).toBe('salud');
    expect(propuesta.titulo).toContain('2027');
    expect(propuesta.frases).toHaveLength(2);
    expect(propuesta.metasPlan).toHaveLength(3);

    const variacion = generarPropuestaLocal('Correr tres días y cocinar en casa', 2027, 1);
    expect(variacion.plantillaId).not.toBe(propuesta.plantillaId);
  });

  it('compone las fotos locales respetando la zona del reloj en iPhone y Android', () => {
    const propuesta = generarPropuestaLocal('Viajar a la costa en otoño', 2027, 0);

    for (const formatoId of ['movil-iphone', 'movil-android'] as const) {
      const formato = obtenerFormatoPorId(formatoId)!;
      const piezas = aplicarPropuestaAPiezas(propuesta, FOTOS_EJEMPLO, formato, true, 0);
      const { zonaReloj } = calcularZonaSegura(formato, { mantenerZonaReloj: true });

      expect(piezas.filter((p) => p.tipo === 'imagen')).toHaveLength(3);
      expect(piezas.filter((p) => p.tipo === 'texto')).toHaveLength(3);

      for (const pieza of piezas) {
        expect(pieza.y).toBeGreaterThanOrEqual(zonaReloj!.alto - 1);
      }
    }
  });
});
