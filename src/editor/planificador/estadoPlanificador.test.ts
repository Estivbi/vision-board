import { describe, expect, it } from 'vitest';
import type { PiezaImagen, PiezaTexto } from '../composicion/tipos';
import {
  MESES_ANO,
  anadirMeta,
  alternarCompletada,
  calcularProgresoAnual,
  crearMetaDesdePieza,
  crearPlanInicial,
  eliminarMeta,
  moverMetaAMes,
  validarPlanLocal,
} from './estadoPlanificador';

describe('estadoPlanificador (lógica pura del plan de 12 meses)', () => {
  it('define los 12 meses en español y crea un plan inicial válido', () => {
    expect(MESES_ANO).toHaveLength(12);
    expect(MESES_ANO[0]).toEqual({ numero: 1, nombre: 'Enero', corto: 'ENE' });
    expect(MESES_ANO[11]).toEqual({ numero: 12, nombre: 'Diciembre', corto: 'DIC' });

    const plan = crearPlanInicial(2027);
    expect(plan.versionEsquema).toBe(1);
    expect(plan.ano).toBe(2027);
    expect(plan.metas).toEqual([]);
  });

  it('añade, mueve entre meses, marca completada y elimina metas sin mutar', () => {
    const inicial = crearPlanInicial(2027);
    const conUna = anadirMeta(inicial, {
      id: 'm1',
      titulo: 'Correr primera carrera de 10 km',
      mes: 3,
      area: 'salud',
    });

    expect(inicial.metas).toHaveLength(0);
    expect(conUna.metas).toHaveLength(1);
    expect(conUna.metas[0]?.completada).toBe(false);

    const movida = moverMetaAMes(conUna, 'm1', 5);
    expect(movida.metas[0]?.mes).toBe(5);
    expect(conUna.metas[0]?.mes).toBe(3);

    // Mes fuera de rango se ignora de forma segura
    expect(moverMetaAMes(movida, 'm1', 13 as never)).toEqual(movida);

    const hecha = alternarCompletada(movida, 'm1');
    expect(hecha.metas[0]?.completada).toBe(true);

    const borrada = eliminarMeta(hecha, 'm1');
    expect(borrada.metas).toHaveLength(0);
  });

  it('calcula el progreso anual correctamente (0 metas, parcial y 100 %)', () => {
    let plan = crearPlanInicial(2027);
    expect(calcularProgresoAnual(plan)).toEqual({ total: 0, completadas: 0, porcentaje: 0 });

    plan = anadirMeta(plan, { id: 'm1', titulo: 'Meta 1', mes: 1, area: 'salud' });
    plan = anadirMeta(plan, { id: 'm2', titulo: 'Meta 2', mes: 2, area: 'viajes' });
    plan = anadirMeta(plan, { id: 'm3', titulo: 'Meta 3', mes: 3, area: 'carrera' });
    plan = anadirMeta(plan, { id: 'm4', titulo: 'Meta 4', mes: 4, area: 'hogar' });
    plan = alternarCompletada(plan, 'm1');
    plan = alternarCompletada(plan, 'm3');

    expect(calcularProgresoAnual(plan)).toEqual({ total: 4, completadas: 2, porcentaje: 50 });
  });

  it('convierte piezas de texto o imagen del vision board en metas mensuales', () => {
    const piezaTexto: PiezaTexto = {
      id: 't1',
      tipo: 'texto',
      contenido: 'Leer 12 libros sin prisa',
      variante: 'cita',
      area: 'aprendizaje',
      x: 100,
      y: 700,
      ancho: 400,
      alto: 120,
      rotacion: 0,
      bloqueada: false,
    };

    const metaTexto = crearMetaDesdePieza(piezaTexto, 2, 'meta-t1');
    expect(metaTexto.titulo).toBe('Leer 12 libros sin prisa');
    expect(metaTexto.mes).toBe(2);
    expect(metaTexto.area).toBe('aprendizaje');
    expect(metaTexto.imagenId).toBeUndefined();

    const piezaImg: PiezaImagen = {
      id: 'i1',
      tipo: 'imagen',
      imagenId: 'img-costa',
      textoAlternativo: 'Costa mediterránea',
      pie: 'Otoño en el sur',
      x: 100,
      y: 700,
      ancho: 400,
      alto: 500,
      rotacion: 0,
      bloqueada: false,
    };

    const metaImg = crearMetaDesdePieza(piezaImg, 9, 'meta-i1');
    expect(metaImg.titulo).toBe('Otoño en el sur');
    expect(metaImg.imagenId).toBe('img-costa');
    expect(metaImg.mes).toBe(9);
  });

  it('valida datos persistidos y descarta estructuras corruptas o meses inválidos', () => {
    expect(validarPlanLocal(null)).toBeNull();
    expect(validarPlanLocal({ versionEsquema: 99, ano: 2027, metas: [] })).toBeNull();

    const conMetaRota = {
      versionEsquema: 1,
      ano: 2027,
      metas: [
        { id: 'ok', titulo: 'Viajar en otoño', mes: 10, area: 'viajes', completada: false },
        { id: 'mala', titulo: 'Mes inválido', mes: 99, area: 'viajes', completada: false },
        { id: 'vacia', titulo: '   ', mes: 4, area: 'salud', completada: false },
      ],
    };

    const validado = validarPlanLocal(conMetaRota);
    expect(validado?.metas).toHaveLength(1);
    expect(validado?.metas[0]?.id).toBe('ok');
  });
});
