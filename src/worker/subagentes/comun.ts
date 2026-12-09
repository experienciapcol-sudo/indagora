// Ayudantes de entrada compartidos por los subagentes.
import { z } from 'zod';
import type { VistaAgente } from '../../nucleo/agente/tipos';
import { causaPrincipalElegible } from '../../nucleo/entregables/elegibilidad';

export const afirmacionZ = z.object({ id: z.string(), resumen: z.string(), rol: z.string(), nivel: z.number().int().min(0).max(4) });
export type AfirmacionEntrada = z.infer<typeof afirmacionZ>;

export const MAX_AFIRMACIONES = 60;

export function afirmacionesDe(v: VistaAgente, filtro: (id: string, nivel: number) => boolean): AfirmacionEntrada[] {
  return v.estado.afirmaciones
    .map((a) => ({ id: a.id, resumen: a.resumen, rol: a.rol, nivel: v.niveles[a.id]?.nivel ?? 0 }))
    .filter((a) => filtro(a.id, a.nivel))
    .slice(0, MAX_AFIRMACIONES);
}

export function causaElegible(v: VistaAgente) {
  const c = causaPrincipalElegible(v.causas);
  return c ? { evaluada: c, causa: v.estado.causas.find((x) => x.id === c.id)! } : null;
}

export const sinRelleno = (ids: readonly string[]) => ids.filter((id) => id !== 'ninguna');
