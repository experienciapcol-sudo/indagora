// Resumen para el cliente: tres frases en lenguaje simple. El modelo no escribe citas ni niveles;
// el código rechaza cifras sin origen, ids de causa inexistentes y certeza que la evidencia no da.
import type { VistaAgente } from '../agente/tipos';
import { numerosDeTexto, type Rechazos } from './revisar-sub';
import type { ResumenCliente } from './tipos';

const CERTEZA = /\b(verificad[oa]s?|comprobad[oa]s?|segur[oa]s?|confirmad[oa]s? sin duda|verified|proven|certain(?:ly)?)\b/i;
const ID_CAUSA = /\bC\d+\b/g;

export function verificarResumen(vista: VistaAgente, causaId: string | null, s: ResumenCliente): { resumen: ResumenCliente | null; rechazos: Rechazos } {
  const rechazos: Rechazos = [];
  const elemento = 'Resumen para el cliente';
  const textos = [s.queEncontramos, s.queDescartamos, s.queSigue];
  if (textos.some((t) => !t.trim())) rechazos.push({ elemento, motivo: 'campo_vacio', detalle: `${elemento}: falta una de las tres frases` });

  const existentes = new Set(vista.estado.causas.map((c) => c.id));
  const nombradas = [...new Set(textos.flatMap((t) => t.match(ID_CAUSA) ?? []))];
  const inexistentes = nombradas.filter((id) => !existentes.has(id));
  if (inexistentes.length) rechazos.push({ elemento, motivo: 'causa_inexistente', detalle: `${elemento}: nombra ${inexistentes.join(', ')}, que no existe` });

  // Cifras: solo las que aparecen en la evidencia de la causa principal (sin contar ids como C1 o N4).
  const causa = vista.estado.causas.find((c) => c.id === causaId);
  const sostenidas = new Set<number>();
  for (const a of vista.estado.afirmaciones.filter((x) => causa?.evidencia.includes(x.id))) {
    numerosDeTexto(a.cita).forEach((n) => sostenidas.add(n));
    a.especificidad.flatMap(numerosDeTexto).forEach((n) => sostenidas.add(n));
  }
  const cifras = textos.flatMap((t) => numerosDeTexto(t.replace(/\b[CNAEDR]\d+(?:-A\d+)?\b/g, '')));
  const sinOrigen = [...new Set(cifras.filter((n) => !sostenidas.has(n)))];
  if (sinOrigen.length) rechazos.push({ elemento, motivo: 'cifra_sin_origen', detalle: `${elemento}: ${sinOrigen.join(', ')} no aparece en la evidencia de la causa` });

  const nivel = vista.causas.find((c) => c.id === causaId)?.nivel ?? 0;
  const certeza = textos.map((t) => t.match(CERTEZA)?.[0]).find(Boolean);
  if (certeza && nivel < 4) rechazos.push({ elemento, motivo: 'palabra_de_certeza', detalle: `${elemento}: "${certeza}" con la causa en N${nivel}; solo un documento (N4) lo permite` });

  return { resumen: rechazos.length ? null : { queEncontramos: s.queEncontramos.trim(), queDescartamos: s.queDescartamos.trim(), queSigue: s.queSigue.trim() }, rechazos };
}
