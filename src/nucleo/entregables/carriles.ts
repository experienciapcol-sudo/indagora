// Plan por carriles (tipos de acción de Kepner y Tregoe): el carril es el tipo de acción que
// propone el modelo, no la prioridad, así cada carril puede tener su acción. El código revisa la
// elegibilidad, los punteros y el nivel, y calcula la prioridad dentro de cada carril.
import type { VistaAgente } from '../agente/tipos';
import { elegibleParaIntervencion } from './elegibilidad';
import { prioridadDe } from './prioridad';
import { nivelDe, punterosDe, type Rechazos } from './revisar-sub';
import { TIPOS_ACCION, type AccionCarril, type EsfuerzoPropuesto, type PlanCarriles, type Plazo, type TipoAccion } from './tipos';

export interface AccionCarrilPropuesta {
  tipo: TipoAccion;
  texto: string;
  responsable: string;
  plazo: Plazo;
  esfuerzo: EsfuerzoPropuesto;
  punteros: string[];
}

export function verificarPlan(
  vista: VistaAgente,
  causaId: string,
  propuestas: readonly AccionCarrilPropuesta[],
  permitidos?: ReadonlySet<string>,
): { plan: PlanCarriles | null; rechazos: Rechazos } {
  const rechazos: Rechazos = [];
  const causa = vista.causas.find((c) => c.id === causaId);
  if (!causa || !elegibleParaIntervencion(causa)) {
    rechazos.push({ elemento: `Plan de ${causaId}`, motivo: 'causa_no_elegible_intervencion', detalle: `Plan de ${causaId}: intervenir pide N3 o N4, que explique todas las filas y sin contradicciones` });
    return { plan: null, rechazos };
  }
  const porTipo: Record<TipoAccion, Omit<AccionCarril, 'id'>[]> = { interina: [], correctiva: [], preventiva: [] };
  const verificarPrimero: PlanCarriles['verificarPrimero'] = [];
  for (const p of propuestas) {
    const elemento = `Acción ${p.tipo}: ${p.texto.trim().slice(0, 40) || '(vacía)'}`;
    if (!p.texto.trim()) {
      rechazos.push({ elemento, motivo: 'campo_vacio', detalle: `${elemento}: sin texto` });
      continue;
    }
    const punteros = punterosDe(vista, elemento, p.punteros, rechazos, permitidos);
    if (!punteros) continue;
    const nivel = nivelDe(vista, punteros);
    // Prevenir sobre una sola opinión o testimonio sin corroborar sería prematuro: primero se verifica.
    if (p.tipo === 'preventiva' && nivel < 3) {
      verificarPrimero.push({ texto: p.texto.trim(), nivel, punteros });
      continue;
    }
    porTipo[p.tipo].push({ tipo: p.tipo, texto: p.texto.trim(), responsable: p.responsable, plazo: p.plazo, prioridad: prioridadDe(causa, p.esfuerzo), nivel, punteros });
  }
  let n = 0;
  const carriles = Object.fromEntries(
    TIPOS_ACCION.map((t) => [t, [...porTipo[t]].sort((a, b) => b.prioridad.puntaje - a.prioridad.puntaje).map((a) => ({ id: `A${++n}`, ...a }))]),
  ) as Record<TipoAccion, AccionCarril[]>;
  return {
    plan: { causa: causa.id, nivelAlGenerar: causa.nivel, carriles, faltan: TIPOS_ACCION.filter((t) => carriles[t].length === 0), verificarPrimero },
    rechazos,
  };
}

// Indicadores admitidos: uno por acción del plan como máximo, más uno para la casilla "cuánto".
export const indicadoresGuiados = (plan: PlanCarriles | null): number =>
  1 + (plan ? TIPOS_ACCION.reduce((s, t) => s + plan.carriles[t].length, 0) : 0);
