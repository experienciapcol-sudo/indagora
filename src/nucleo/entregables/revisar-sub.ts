// Ayudantes comunes de los verificadores de los subagentes: punteros reales y su nivel.
import type { VistaAgente } from '../agente/tipos';
import type { Nivel } from '../tipos';
import type { RechazoEntregable } from './tipos';

export type Rechazos = RechazoEntregable[];

// Punteros válidos (existen y están entre los permitidos de la entrada recortada), o null con su rechazo.
export function punterosDe(vista: VistaAgente, elemento: string, punteros: readonly string[], rechazos: Rechazos, permitidos?: ReadonlySet<string>): string[] | null {
  const unicos = [...new Set(punteros.filter((id) => id !== 'ninguna'))];
  if (unicos.length === 0) {
    rechazos.push({ elemento, motivo: 'sin_punteros', detalle: `${elemento}: no señala ninguna afirmación` });
    return null;
  }
  const existen = new Set(vista.estado.afirmaciones.map((a) => a.id));
  const invalidos = unicos.filter((id) => !existen.has(id) || (permitidos && !permitidos.has(id)));
  if (invalidos.length) {
    rechazos.push({ elemento, motivo: 'puntero_inexistente', detalle: `${elemento}: ${invalidos.join(', ')} no es una afirmación de su entrada` });
    return null;
  }
  return unicos;
}

export const nivelDe = (vista: VistaAgente, ids: readonly string[]): Nivel =>
  ids.reduce<Nivel>((m, id) => Math.max(m, vista.niveles[id]?.nivel ?? 0) as Nivel, 0);

export const numerosDeTexto = (s: string): number[] =>
  [...s.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.'))).filter((n) => Number.isFinite(n));
