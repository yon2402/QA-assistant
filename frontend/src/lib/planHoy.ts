import type { PlanHoy } from '../components/PlanEjecucion';

// El plan de hoy se guarda en este navegador, por análisis y por día.

export function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const clave = (analisisId: string) => `qa-plan-hoy:${analisisId}`;

export function leerPlanHoy(analisisId: string): PlanHoy | null {
  try {
    const raw = localStorage.getItem(clave(analisisId));
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || p.fecha !== hoyISO() || !Array.isArray(p.ids)) {
      localStorage.removeItem(clave(analisisId));
      return null;
    }
    const hechos: string[] = Array.isArray(p.hechos) ? p.hechos : [];
    return {
      fecha: p.fecha,
      creado: p.creado,
      ids: p.ids,
      hechos,
      // Planes guardados antes de este campo: si nada se ha ejecutado, quedan en preparación.
      iniciado: typeof p.iniciado === 'boolean' ? p.iniciado : hechos.length > 0,
      cerrado: typeof p.cerrado === 'string' ? p.cerrado : null,
    };
  } catch {
    return null;
  }
}

export function guardarPlanHoy(analisisId: string, plan: PlanHoy | null) {
  try {
    if (plan) localStorage.setItem(clave(analisisId), JSON.stringify(plan));
    else localStorage.removeItem(clave(analisisId));
  } catch {
    /* sin almacenamiento disponible: el plan vive mientras la página esté abierta */
  }
}

export function nuevoPlanHoy(ids: string[]): PlanHoy {
  return { fecha: hoyISO(), creado: new Date().toISOString(), ids, hechos: [], iniciado: false, cerrado: null };
}
