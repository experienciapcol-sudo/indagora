// Campo de fuerzas de Lewin sobre el cambio propuesto: qué lo impulsa y qué lo frena.
import { z } from 'zod';
import { verificarFuerzas } from '../../nucleo/entregables/fuerzas';
import type { CampoFuerzas, Fuerza } from '../../nucleo/entregables/tipos';
import { definirSalida, enumDe } from '../meta/esquema';
import { causaElegible, MAX_AFIRMACIONES, sinRelleno } from './comun';
import type { Subagente } from './contrato';

const entradaZ = z.object({
  cambio: z.string().min(1),
  afirmaciones: z.array(z.object({ id: z.string(), resumen: z.string(), rol: z.string(), tipo: z.enum(['opinion', 'testimonio_especifico']) })).min(1),
});
type Entrada = z.infer<typeof entradaZ>;
type SalidaFuerzas = { fuerzas: Omit<Fuerza, 'creencia'>[] };

export const FUERZAS: Subagente<Entrada, SalidaFuerzas, CampoFuerzas> = {
  nombre: 'campo_fuerzas',
  version: 1,
  ola: 2,
  esfuerzo: 'low',
  maxTokens: 2000,
  topeUsd: 0.015,
  aplica: (x) => !!causaElegible(x.vista),
  motivoNoAplica: 'El campo de fuerzas se arma sobre un cambio propuesto; sin causa confirmada no hay cambio que proponer.',
  // La acción correctiva del plan; si el plan faltó, el enunciado de la causa.
  entrada: (x) => ({
    cambio: x.previos.plan?.carriles.correctiva[0]?.texto ?? causaElegible(x.vista)!.causa.enunciado,
    afirmaciones: x.vista.estado.afirmaciones.slice(0, MAX_AFIRMACIONES).map((a) => ({ id: a.id, resumen: a.resumen, rol: a.rol, tipo: a.tipo })),
  }),
  esquemaEntrada: entradaZ,
  salida: (e) =>
    definirSalida(
      'sub_campo_fuerzas',
      z.object({
        fuerzas: z.array(z.object({ sentido: z.enum(['impulsa', 'frena']), texto: z.string(), intensidad: z.enum(['baja', 'media', 'alta']), punteros: z.array(enumDe(e.afirmaciones.map((a) => a.id), 'ninguna')) })),
      }) as z.ZodType<SalidaFuerzas>,
    ),
  tarea: (e) =>
    [
      `Cambio propuesto: ${e.cambio}`,
      'Afirmaciones del caso (id · rol · tipo · paráfrasis):',
      ...e.afirmaciones.map((a) => `${a.id} · ${a.rol} · ${a.tipo} · ${a.resumen}`),
      '',
      'Tarea: arma el campo de fuerzas de Lewin para ese cambio: fuerzas que lo impulsan y fuerzas que lo frenan, cada una con intensidad y punteros. Una opinión sí puede sostener una fuerza (lo que la gente cree empuja o frena), pero nunca la presentes como un hecho.',
    ].join('\n'),
  verificar: (x, e, s) => {
    const r = verificarFuerzas(x.vista, e.cambio, s.fuerzas.map((f) => ({ ...f, punteros: sinRelleno(f.punteros) })), new Set(e.afirmaciones.map((a) => a.id)));
    return { aceptado: r.fuerzas.fuerzas.length ? r.fuerzas : null, rechazos: r.rechazos };
  },
};
