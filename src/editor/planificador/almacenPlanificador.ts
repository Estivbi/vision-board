import { validarPlanLocal, type PlanAnual } from './estadoPlanificador';

const CLAVE_PLAN_LOCAL = 'vision-board:planificador:v1';

export function leerPlanLocal(): PlanAnual | null {
  try {
    const bruto = window.localStorage.getItem(CLAVE_PLAN_LOCAL);
    if (!bruto) return null;
    return validarPlanLocal(JSON.parse(bruto));
  } catch {
    return null;
  }
}

export function guardarPlanLocal(plan: PlanAnual): boolean {
  try {
    window.localStorage.setItem(CLAVE_PLAN_LOCAL, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}

export function borrarPlanLocal(): void {
  try {
    window.localStorage.removeItem(CLAVE_PLAN_LOCAL);
  } catch {
    // Ignoramos restricciones de almacenamiento en modo privado.
  }
}
