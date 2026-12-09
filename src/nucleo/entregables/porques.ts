// Cinco porqués desde la causa confirmada: la cadena se corta donde no hay evidencia y cada
// eslabón muestra su propio nivel. Un eslabón en N0–N2 se muestra como "por verificar".
import type { VistaAgente } from '../agente/tipos';
import { nivelDe, punterosDe, type Rechazos } from './revisar-sub';
import type { CincoPorques, EslabonPorque } from './tipos';

export const MAX_PORQUES = 5;

export function verificarPorques(
  vista: VistaAgente,
  causaId: string,
  propuesta: readonly { pregunta: string; respuesta: string; punteros: string[] }[],
  permitidos?: ReadonlySet<string>,
): { porques: CincoPorques | null; rechazos: Rechazos } {
  const rechazos: Rechazos = [];
  if (!vista.estado.causas.some((c) => c.id === causaId)) {
    rechazos.push({ elemento: 'Cinco porqués', motivo: 'causa_inexistente', detalle: `Cinco porqués: la causa ${causaId} no existe` });
    return { porques: null, rechazos };
  }
  const cadena: EslabonPorque[] = [];
  let cortadaEn: number | null = null;
  for (const [i, p] of propuesta.slice(0, MAX_PORQUES).entries()) {
    const elemento = `Porqué ${i + 1}`;
    const propios: Rechazos = [];
    const punteros = p.respuesta.trim() ? punterosDe(vista, elemento, p.punteros, propios, permitidos) : null;
    if (!punteros) {
      cortadaEn = i + 1;
      rechazos.push({ elemento, motivo: 'eslabon_sin_evidencia', detalle: `${elemento}: sin evidencia válida; la cadena se corta aquí` });
      break;
    }
    const nivel = nivelDe(vista, punteros);
    cadena.push({ n: i + 1, pregunta: p.pregunta.trim(), respuesta: p.respuesta.trim(), nivel, porVerificar: nivel < 3, punteros });
  }
  return { porques: cadena.length ? { causa: causaId, cadena, cortadaEn } : null, rechazos };
}
