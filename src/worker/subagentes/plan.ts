// Plan por carriles: una acción interina, correctiva y preventiva sobre la causa confirmada.
import { z } from 'zod';
import { verificarPlan, type AccionCarrilPropuesta } from '../../nucleo/entregables/carriles';
import type { PlanCarriles } from '../../nucleo/entregables/tipos';
import { definirSalida, enumDe } from '../meta/esquema';
import { afirmacionesDe, afirmacionZ, causaElegible, sinRelleno } from './comun';
import { lineaAfirmacion, type Subagente } from './contrato';

const entradaZ = z.object({
  causa: z.object({ id: z.string(), enunciado: z.string(), nivel: z.union([z.literal(3), z.literal(4)]) }),
  evidencia: z.array(afirmacionZ).min(1),
  roles: z.array(z.string()).min(1),
});
type Entrada = z.infer<typeof entradaZ>;
type SalidaPlan = { acciones: AccionCarrilPropuesta[] };

export const PLAN: Subagente<Entrada, SalidaPlan, PlanCarriles> = {
  nombre: 'plan_carriles',
  version: 1,
  ola: 1,
  esfuerzo: 'medium',
  maxTokens: 3000,
  topeUsd: 0.03,
  aplica: (x) => !!causaElegible(x.vista),
  motivoNoAplica: 'Ninguna causa admite intervención todavía (pide N3 o N4 y que explique todas las filas).',
  entrada: (x) => {
    const c = causaElegible(x.vista)!;
    const evidencia = new Set(c.causa.evidencia);
    return {
      causa: { id: c.causa.id, enunciado: c.causa.enunciado, nivel: c.evaluada.nivel as 3 | 4 },
      evidencia: afirmacionesDe(x.vista, (id, nivel) => evidencia.has(id) || nivel >= 3),
      roles: [...new Set([x.encuadre.quienPide, ...x.encuadre.roles])],
    };
  },
  esquemaEntrada: entradaZ,
  salida: (e) =>
    definirSalida(
      'sub_plan_carriles',
      z.object({
        acciones: z.array(
          z.object({
            tipo: z.enum(['interina', 'correctiva', 'preventiva']),
            texto: z.string(),
            responsable: enumDe([...e.roles, 'otro']),
            plazo: z.enum(['esta_semana', 'dos_semanas', 'un_mes', 'tres_meses']),
            esfuerzo: z.enum(['bajo', 'medio', 'alto']),
            punteros: z.array(enumDe(e.evidencia.map((a) => a.id), 'ninguna')),
          }),
        ),
      }) as z.ZodType<SalidaPlan>,
    ),
  tarea: (e) =>
    [
      `Causa confirmada por el código (${e.causa.id}, N${e.causa.nivel}): ${e.causa.enunciado}`,
      'Evidencia (id · rol · nivel · paráfrasis):',
      ...e.evidencia.map(lineaAfirmacion),
      `Responsables posibles: ${e.roles.join(', ')}.`,
      '',
      'Tarea: propón el plan con los tres tipos de acción de Kepner y Tregoe: interina (contiene el daño mientras se corrige), correctiva (elimina la causa) y preventiva (evita que vuelva). Al menos una de cada tipo si la evidencia lo permite; si no lo permite, no la inventes. Cada acción: texto concreto, responsable por rol, plazo, esfuerzo (bajo, medio o alto) y punteros. No calcules prioridades: las calcula el código.',
    ].join('\n'),
  verificar: (x, e, s) => {
    const r = verificarPlan(x.vista, e.causa.id, s.acciones.map((a) => ({ ...a, punteros: sinRelleno(a.punteros) })), new Set(e.evidencia.map((a) => a.id)));
    return { aceptado: r.plan, rechazos: r.rechazos };
  },
};
