// Resumen para el cliente: tres frases simples arriba de la página. No escribe citas ni niveles.
import { z } from 'zod';
import { verificarResumen } from '../../nucleo/entregables/resumen';
import type { ResumenCliente } from '../../nucleo/entregables/tipos';
import { definirSalida } from '../meta/esquema';
import { causaElegible } from './comun';
import type { Subagente } from './contrato';

const entradaZ = z.object({
  causa: z.object({ id: z.string(), enunciado: z.string(), nivel: z.number().int() }).nullable(),
  descartadas: z.array(z.object({ id: z.string(), enunciado: z.string() })),
  decision: z.string(),
});
type Entrada = z.infer<typeof entradaZ>;

export const RESUMEN: Subagente<Entrada, ResumenCliente, ResumenCliente> = {
  nombre: 'resumen',
  version: 1,
  ola: 1,
  esfuerzo: 'low',
  maxTokens: 1200,
  topeUsd: 0.01,
  aplica: (x) => x.vista.causas.length > 0,
  motivoNoAplica: 'Todavía no hay causas probadas que resumir.',
  entrada: (x) => {
    const elegible = causaElegible(x.vista);
    const principal = elegible?.evaluada ?? x.vista.causas.find((c) => c.principal) ?? null;
    const enunciado = (id: string) => x.vista.estado.causas.find((c) => c.id === id)?.enunciado ?? '';
    return {
      causa: principal ? { id: principal.id, enunciado: enunciado(principal.id), nivel: principal.nivel } : null,
      descartadas: x.vista.causas.filter((c) => c.estado === 'descartada').map((c) => ({ id: c.id, enunciado: enunciado(c.id) })),
      decision: x.encuadre.decision,
    };
  },
  esquemaEntrada: entradaZ,
  salida: () => definirSalida('sub_resumen', z.object({ queEncontramos: z.string(), queDescartamos: z.string(), queSigue: z.string() })),
  tarea: (e) =>
    [
      e.causa ? `Causa principal (${e.causa.id}, N${e.causa.nivel}): ${e.causa.enunciado}` : 'Todavía no hay causa principal.',
      e.descartadas.length ? `Descartadas: ${e.descartadas.map((c) => `${c.id}: ${c.enunciado}`).join('; ')}` : 'Ninguna causa descartada.',
      `Lo que el cliente quiere decidir: ${e.decision}`,
      '',
      'Tarea: escribe tres frases para el cliente, en lenguaje simple y de hasta 280 caracteres cada una: qué encontramos, qué descartamos y qué sigue. Sin citas, sin niveles y sin cifras que no estén arriba. Si la causa no está en N4, no digas que está verificada ni comprobada.',
    ].join('\n'),
  verificar: (x, e, s) => {
    const r = verificarResumen(x.vista, e.causa?.id ?? null, s);
    return { aceptado: r.resumen, rechazos: r.rechazos };
  },
};
