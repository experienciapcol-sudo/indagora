// El consultor confirma o retira una corroboración. Misma regla para /api/agente y /api/caso.
import { evaluarCausas } from '../../nucleo/agente/criterio';
import { anotar, nivelesDe } from '../../nucleo/agente/estado';
import type { EstadoAgente } from '../../nucleo/agente/tipos';
import { elegibleParaIntervencion } from '../../nucleo/entregables/elegibilidad';

// Modifica `e`; devuelve el error para el consultor, o null si se aplicó.
export function aplicarConfirmacion(e: EstadoAgente, clave: string, confirmada: boolean): string | null {
  const confirmadas = new Set(e.confirmadas);
  // Solo se confirma una corroboración que el código dejó pendiente.
  const pendiente = [...nivelesDe(e).values()].some((n) => n.pendientes.includes(clave));
  if (confirmada && !pendiente && !confirmadas.has(clave)) return 'Esa corroboración no está propuesta ni cumple las condiciones.';
  if (confirmada) confirmadas.add(clave);
  else confirmadas.delete(clave);
  e.confirmadas = [...confirmadas].sort();
  // Retirar una confirmación puede bajar una causa de N3: su intervención ya no es admisible
  // (misma regla que la guarda de proponer_intervencion) y se retira con un rechazo en la traza.
  if (!confirmada) {
    const causas = evaluarCausas(e, nivelesDe(e));
    e.intervenciones = e.intervenciones.filter((i) => {
      const c = causas.find((x) => x.id === i.causa);
      if (c && elegibleParaIntervencion(c)) return true;
      anotar(e, { paso: e.presupuesto.pasos, tipo: 'rechazo', origen: 'guarda', accion: 'proponer_intervencion', motivo: 'nivel_insuficiente', detalle: `Se retiró la intervención para ${i.causa}: sin la corroboración ${clave} quedó en N${c?.nivel ?? 0}; con N0 a N2 solo se admiten acciones de verificación` });
      return false;
    });
  }
  // El nivel de la evidencia cambió: el siguiente paso revisa el criterio de paro de nuevo.
  if (e.terminado?.motivo === 'espera' || e.terminado?.motivo === 'criterio') e.terminado = null;
  return null;
}
