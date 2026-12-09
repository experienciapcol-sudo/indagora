// Indicadores SMART (Doran 1981): uno por acción del plan como máximo y uno para la casilla
// "cuánto" de la desviación. La línea base solo queda si una afirmación trae la cifra.
import { z } from 'zod';
import { recortar } from '../../nucleo/agente/aplicar';
import { aplicarIndicadores } from '../../nucleo/entregables/aplicar';
import { indicadoresGuiados } from '../../nucleo/entregables/carriles';
import { TIPOS_ACCION, type FichaIndicador, type IndicadorPropuesto } from '../../nucleo/entregables/tipos';
import { definirSalida, enumDe } from '../meta/esquema';
import { causaElegible, sinRelleno } from './comun';
import type { Subagente } from './contrato';

const entradaZ = z.object({
  causa: z.object({ id: z.string(), enunciado: z.string() }),
  acciones: z.array(z.object({ id: z.string(), texto: z.string() })),
  cuanto: z.string(),
  evidencia: z.array(z.object({ id: z.string(), rol: z.string(), nivel: z.number().int(), cita: z.string() })).min(1),
  maximo: z.number().int().min(1),
});
type Entrada = z.infer<typeof entradaZ>;
interface IndicadorModelo {
  nombre: string; definicion: string; formula: string; unidad: string; linea_base: string | null;
  meta: string; plazo: string; frecuencia: IndicadorPropuesto['frecuencia']; responsable: string; punteros: string[];
}

export const INDICADORES: Subagente<Entrada, { indicadores: IndicadorModelo[] }, FichaIndicador[]> = {
  nombre: 'indicadores',
  version: 1,
  ola: 2,
  esfuerzo: 'low',
  maxTokens: 4000,
  topeUsd: 0.03,
  aplica: (x) => !!causaElegible(x.vista),
  motivoNoAplica: 'Los indicadores miden un plan de intervención; sin causa confirmada todavía no hay plan.',
  entrada: (x) => {
    const c = causaElegible(x.vista)!.causa;
    const plan = x.previos.plan ?? null;
    const cuanto = x.vista.estado.desviacion?.cuanto;
    const ids = new Set([...c.evidencia, ...(cuanto?.evidencia ?? [])]);
    return {
      causa: { id: c.id, enunciado: c.enunciado },
      acciones: plan ? TIPOS_ACCION.flatMap((t) => plan.carriles[t]).map((a) => ({ id: a.id, texto: a.texto })) : [],
      cuanto: cuanto?.texto ?? '',
      evidencia: x.vista.estado.afirmaciones.filter((a) => ids.has(a.id)).map((a) => ({ id: a.id, rol: a.rol, nivel: x.vista.niveles[a.id]?.nivel ?? 0, cita: recortar(a.cita, 260) })),
      maximo: indicadoresGuiados(plan),
    };
  },
  esquemaEntrada: entradaZ,
  salida: (e) =>
    definirSalida(
      'sub_indicadores',
      z.object({
        indicadores: z.array(
          z.object({
            nombre: z.string(), definicion: z.string(), formula: z.string(), unidad: z.string(),
            linea_base: z.string().nullable(), meta: z.string(), plazo: z.string(),
            frecuencia: z.enum(['diaria', 'semanal', 'mensual']), responsable: z.string(),
            punteros: z.array(enumDe(e.evidencia.map((a) => a.id), 'ninguna')),
          }),
        ),
      }) as z.ZodType<{ indicadores: IndicadorModelo[] }>,
    ),
  tarea: (e) =>
    [
      `Causa confirmada (${e.causa.id}): ${e.causa.enunciado}`,
      e.acciones.length ? 'Acciones del plan:' : 'El plan todavía no tiene acciones.',
      ...e.acciones.map((a) => `- ${a.id}: ${a.texto}`),
      `Cuánto de la desviación: ${e.cuanto || 'sin dato'}`,
      'Evidencia (id · rol · nivel · cita):',
      ...e.evidencia.map((a) => `${a.id} · ${a.rol} · N${a.nivel} · "${a.cita}"`),
      '',
      `Tarea: propón hasta ${e.maximo} fichas de indicador SMART: una por acción del plan como máximo y una para el "cuánto" de la desviación. Cada ficha: nombre, definición, fórmula con numerador y denominador, unidad, línea base solo si una cita la trae (si no, déjala vacía), meta con cifra y plazo, frecuencia, responsable por rol y punteros.`,
    ].join('\n'),
  verificar: (x, e, s) => {
    const r = aplicarIndicadores(
      x.vista,
      s.indicadores.slice(0, e.maximo).map((i) => ({
        nombre: i.nombre, definicion: i.definicion, formula: i.formula, unidad: i.unidad,
        lineaBase: i.linea_base?.trim() ? i.linea_base : null, meta: i.meta, plazo: i.plazo,
        frecuencia: i.frecuencia, responsable: i.responsable, causa: e.causa.id, punteros: sinRelleno(i.punteros),
      })),
    );
    return { aceptado: r.indicadores.length ? r.indicadores : null, rechazos: r.rechazos };
  },
};
