// Plan de verificación PDSA (Deming) para las causas que aún no admiten intervención.
import { z } from 'zod';
import { aplicarVerificaciones } from '../../nucleo/entregables/aplicar';
import { causasParaVerificacion } from '../../nucleo/entregables/elegibilidad';
import type { PasoPDSA, PlanVerificacion } from '../../nucleo/entregables/tipos';
import { definirSalida, enumDe } from '../meta/esquema';
import { afirmacionesDe, afirmacionZ, sinRelleno } from './comun';
import { lineaAfirmacion, type Subagente } from './contrato';

const entradaZ = z.object({
  causas: z.array(z.object({ id: z.string(), enunciado: z.string(), nivel: z.number().int(), estado: z.string(), evidencia: z.array(z.string()) })).min(1),
  evidencia: z.array(afirmacionZ),
});
type Entrada = z.infer<typeof entradaZ>;
interface VerificacionModelo {
  causa: string; que_revisar: string; con_quien: string; confirma_si: string; descarta_si: string;
  pasos: { fase: PasoPDSA['fase']; texto: string; responsable: string; punteros: string[] }[];
}

export const VERIFICACION: Subagente<Entrada, { verificaciones: VerificacionModelo[] }, PlanVerificacion[]> = {
  nombre: 'verificacion_pdsa',
  version: 1,
  ola: 1,
  esfuerzo: 'low',
  maxTokens: 3000,
  topeUsd: 0.03,
  aplica: (x) => causasParaVerificacion(x.vista.causas).length > 0,
  motivoNoAplica: 'No hay causas abiertas que verificar.',
  entrada: (x) => {
    const abiertas = causasParaVerificacion(x.vista.causas).map((c) => {
      const causa = x.vista.estado.causas.find((y) => y.id === c.id)!;
      return { id: c.id, enunciado: causa.enunciado, nivel: c.nivel, estado: c.estado, evidencia: causa.evidencia };
    });
    const ids = new Set(abiertas.flatMap((c) => c.evidencia));
    return { causas: abiertas, evidencia: afirmacionesDe(x.vista, (id) => ids.has(id)) };
  },
  esquemaEntrada: entradaZ,
  salida: (e) => {
    const punteros = z.array(enumDe(e.evidencia.map((a) => a.id), 'ninguna'));
    return definirSalida(
      'sub_verificacion_pdsa',
      z.object({
        verificaciones: z.array(
          z.object({
            causa: enumDe(e.causas.map((c) => c.id)),
            que_revisar: z.string(), con_quien: z.string(), confirma_si: z.string(), descarta_si: z.string(),
            pasos: z.array(z.object({ fase: z.enum(['planear', 'hacer', 'estudiar', 'actuar']), texto: z.string(), responsable: z.string(), punteros })),
          }),
        ),
      }) as z.ZodType<{ verificaciones: VerificacionModelo[] }>,
    );
  },
  tarea: (e) =>
    [
      'Causas abiertas según el código (solo admiten verificación):',
      ...e.causas.map((c) => `- ${c.id} (N${c.nivel}, ${c.estado}): ${c.enunciado} [evidencia: ${c.evidencia.join(', ')}]`),
      'Evidencia (id · rol · nivel · paráfrasis):',
      ...e.evidencia.map(lineaAfirmacion),
      '',
      'Tarea: para cada causa abierta, diseña su verificación en ciclo PDSA de Deming: qué revisar, con quién o en qué documento, qué resultado la confirma y cuál la descarta, y cuatro pasos (planear, hacer, estudiar, actuar) con responsable por rol y punteros. No propongas intervenir sobre estas causas.',
    ].join('\n'),
  verificar: (x, _e, s) => {
    const r = aplicarVerificaciones(
      x.vista,
      s.verificaciones.map((v) => ({
        causa: v.causa, queRevisar: v.que_revisar, conQuien: v.con_quien, confirmaSi: v.confirma_si, descartaSi: v.descarta_si,
        pasos: v.pasos.map((p) => ({ ...p, punteros: sinRelleno(p.punteros) })),
      })),
    );
    return { aceptado: r.verificaciones.length ? r.verificaciones : null, rechazos: r.rechazos };
  },
};
