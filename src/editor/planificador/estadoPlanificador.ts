import { AREAS_VIDA } from '../composicion/plantillas';
import type { AreaVida, Pieza } from '../composicion/tipos';

/**
 * Modelo y lógica pura del planificador de 12 meses (ADR-004).
 * Vive en DOM y comparte los mismos tipos de área e `imagenId` con el lienzo
 * para convertir piezas del vision board en metas mensuales sin duplicar datos.
 */

export const VERSION_ESQUEMA_PLAN = 1 as const;

export type NumeroMes = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface DefinicionMes {
  readonly numero: NumeroMes;
  readonly nombre: string;
  readonly corto: string;
}

export const MESES_ANO: readonly DefinicionMes[] = [
  { numero: 1, nombre: 'Enero', corto: 'ENE' },
  { numero: 2, nombre: 'Febrero', corto: 'FEB' },
  { numero: 3, nombre: 'Marzo', corto: 'MAR' },
  { numero: 4, nombre: 'Abril', corto: 'ABR' },
  { numero: 5, nombre: 'Mayo', corto: 'MAY' },
  { numero: 6, nombre: 'Junio', corto: 'JUN' },
  { numero: 7, nombre: 'Julio', corto: 'JUL' },
  { numero: 8, nombre: 'Agosto', corto: 'AGO' },
  { numero: 9, nombre: 'Septiembre', corto: 'SEP' },
  { numero: 10, nombre: 'Octubre', corto: 'OCT' },
  { numero: 11, nombre: 'Noviembre', corto: 'NOV' },
  { numero: 12, nombre: 'Diciembre', corto: 'DIC' },
] as const;

export interface MetaMensual {
  readonly id: string;
  readonly titulo: string;
  readonly mes: NumeroMes;
  readonly area: AreaVida;
  readonly imagenId?: string;
  readonly completada: boolean;
}

export interface PlanAnual {
  readonly versionEsquema: typeof VERSION_ESQUEMA_PLAN;
  readonly ano: number;
  readonly metas: readonly MetaMensual[];
}

export interface ProgresoAnual {
  readonly total: number;
  readonly completadas: number;
  readonly porcentaje: number;
}

const AREAS_VALIDAS = new Set<string>(AREAS_VIDA.map((a) => a.id));

export function esNumeroMes(valor: unknown): valor is NumeroMes {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 1 && valor <= 12;
}

export function crearPlanInicial(ano: number = new Date().getFullYear() + 1): PlanAnual {
  return {
    versionEsquema: VERSION_ESQUEMA_PLAN,
    ano,
    metas: [],
  };
}

export function anadirMeta(
  plan: PlanAnual,
  nueva: Omit<MetaMensual, 'completada'> & { readonly completada?: boolean },
): PlanAnual {
  const titulo = nueva.titulo.trim();
  if (!titulo || !esNumeroMes(nueva.mes)) return plan;

  const meta: MetaMensual = {
    id: nueva.id,
    titulo,
    mes: nueva.mes,
    area: nueva.area,
    completada: nueva.completada ?? false,
    ...(nueva.imagenId ? { imagenId: nueva.imagenId } : {}),
  };

  return {
    ...plan,
    metas: [...plan.metas, meta],
  };
}

export function moverMetaAMes(plan: PlanAnual, metaId: string, mesDestino: NumeroMes): PlanAnual {
  if (!esNumeroMes(mesDestino)) return plan;
  const actual = plan.metas.find((m) => m.id === metaId);
  if (!actual || actual.mes === mesDestino) return plan;

  return {
    ...plan,
    metas: plan.metas.map((m) => (m.id === metaId ? { ...m, mes: mesDestino } : m)),
  };
}

export function alternarCompletada(plan: PlanAnual, metaId: string): PlanAnual {
  if (!plan.metas.some((m) => m.id === metaId)) return plan;
  return {
    ...plan,
    metas: plan.metas.map((m) => (m.id === metaId ? { ...m, completada: !m.completada } : m)),
  };
}

export function eliminarMeta(plan: PlanAnual, metaId: string): PlanAnual {
  if (!plan.metas.some((m) => m.id === metaId)) return plan;
  return {
    ...plan,
    metas: plan.metas.filter((m) => m.id !== metaId),
  };
}

export function calcularProgresoAnual(plan: PlanAnual): ProgresoAnual {
  const total = plan.metas.length;
  if (total === 0) return { total: 0, completadas: 0, porcentaje: 0 };
  const completadas = plan.metas.filter((m) => m.completada).length;
  return {
    total,
    completadas,
    porcentaje: Math.round((completadas / total) * 100),
  };
}

/**
 * Convierte una pieza del vision board (texto o imagen) en una tarjeta de meta
 * mensual conservando su `imagenId` y `area` cuando estén definidos.
 */
export function crearMetaDesdePieza(pieza: Pieza, mes: NumeroMes, nuevoId: string): MetaMensual {
  const area: AreaVida = pieza.area ?? 'carrera';

  if (pieza.tipo === 'texto') {
    return {
      id: nuevoId,
      titulo: pieza.contenido.trim() || 'Nueva meta',
      mes,
      area,
      completada: false,
    };
  }

  if (pieza.tipo === 'imagen') {
    const titulo = (pieza.pie?.trim() || pieza.textoAlternativo.trim() || 'Meta visual').slice(
      0,
      80,
    );
    return {
      id: nuevoId,
      titulo,
      mes,
      area,
      imagenId: pieza.imagenId,
      completada: false,
    };
  }

  return {
    id: nuevoId,
    titulo: 'Nueva meta del tablero',
    mes,
    area,
    completada: false,
  };
}

export function validarPlanLocal(desconocido: unknown): PlanAnual | null {
  if (typeof desconocido !== 'object' || desconocido === null || Array.isArray(desconocido)) {
    return null;
  }
  const obj = desconocido as Record<string, unknown>;
  if (obj.versionEsquema !== VERSION_ESQUEMA_PLAN) return null;
  if (
    typeof obj.ano !== 'number' ||
    !Number.isInteger(obj.ano) ||
    obj.ano < 2000 ||
    obj.ano > 2100
  ) {
    return null;
  }
  if (!Array.isArray(obj.metas)) return null;

  const metasValidas: MetaMensual[] = [];
  for (const item of obj.metas) {
    if (typeof item !== 'object' || item === null) continue;
    const m = item as Record<string, unknown>;
    if (
      typeof m.id !== 'string' ||
      m.id.length === 0 ||
      typeof m.titulo !== 'string' ||
      m.titulo.trim().length === 0 ||
      !esNumeroMes(m.mes) ||
      typeof m.area !== 'string' ||
      !AREAS_VALIDAS.has(m.area) ||
      typeof m.completada !== 'boolean'
    ) {
      continue;
    }
    metasValidas.push({
      id: m.id,
      titulo: m.titulo.trim(),
      mes: m.mes,
      area: m.area as AreaVida,
      completada: m.completada,
      ...(typeof m.imagenId === 'string' && m.imagenId.length > 0 ? { imagenId: m.imagenId } : {}),
    });
  }

  return {
    versionEsquema: VERSION_ESQUEMA_PLAN,
    ano: obj.ano,
    metas: metasValidas,
  };
}
