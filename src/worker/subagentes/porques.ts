// Cinco porqués desde la causa confirmada: busca la causa sistémica detrás de la causa directa.
import { z } from 'zod';
import { verificarPorques } from '../../nucleo/entregables/porques';
import type { CincoPorques } from '../../nucleo/entregables/tipos';
import { definirSalida, enumDe } from '../meta/esquema';
import { afirmacionesDe, afirmacionZ, causaElegible, sinRelleno } from './comun';
import { lineaAfirmacion, type Subagente } from './contrato';

const entradaZ = z.object({
  causa: z.object({ id: z.string(), enunciado: z.string() }),
  afirmaciones: z.array(afirmacionZ).min(1),
});
type Entrada = z.infer<typeof entradaZ>;
type SalidaPorques = { cadena: { pregunta: string; respuesta: string; punteros: string[] }[] };

export const PORQUES: Subagente<Entrada, SalidaPorques, CincoPorques> = {
  nombre: 'cinco_porques',
  version: 1,
  ola: 1,
  esfuerzo: 'low',
  maxTokens: 2000,
  topeUsd: 0.015,
  aplica: (x) => !!causaElegible(x.vista),
  motivoNoAplica: 'Los cinco porqués parten de una causa confirmada (N3 o N4); todavía no hay una.',
  entrada: (x) => {
    const c = causaElegible(x.vista)!.causa;
    return { causa: { id: c.id, enunciado: c.enunciado }, afirmaciones: afirmacionesDe(x.vista, (_, nivel) => nivel >= 1) };
  },
  esquemaEntrada: entradaZ,
  salida: (e) =>
    definirSalida(
      'sub_cinco_porques',
      z.object({ cadena: z.array(z.object({ pregunta: z.string(), respuesta: z.string(), punteros: z.array(enumDe(e.afirmaciones.map((a) => a.id), 'ninguna')) })) }) as z.ZodType<SalidaPorques>,
    ),
  tarea: (e) =>
    [
      `Causa confirmada (${e.causa.id}): ${e.causa.enunciado}`,
      'Afirmaciones del caso (id · rol · nivel · paráfrasis):',
      ...e.afirmaciones.map(lineaAfirmacion),
      '',
      'Tarea: pregunta "¿por qué?" a partir de la causa, hasta cinco veces, para llegar a la causa del sistema (un proceso, una regla, una decisión), no a una persona. Cada respuesta con los punteros que la sostienen. Detente en cuanto ninguna afirmación sostenga la siguiente respuesta: una cadena corta con evidencia vale más que una larga inventada.',
    ].join('\n'),
  verificar: (x, e, s) => {
    const r = verificarPorques(x.vista, e.causa.id, s.cadena.map((p) => ({ ...p, punteros: sinRelleno(p.punteros) })), new Set(e.afirmaciones.map((a) => a.id)));
    return { aceptado: r.porques, rechazos: r.rechazos };
  },
};
