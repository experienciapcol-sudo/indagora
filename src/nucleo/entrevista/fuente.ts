// Convierte la entrevista guiada en una fuente normal para el segmentador: cada pregunta del
// consultor y cada respuesta ocupan una línea, que es un turno. Solo entran las respondidas;
// las saltadas y los "no se sabe" quedan en el registro, nunca en la evidencia.
import { datosEspecificos } from '../lexico';
import type { FuenteEntrada } from '../tipos';
import type { EstadoEntrevista, IdCasilla } from './tipos';

export const ETIQUETA_CONSULTOR = 'Consultor';

const unaLinea = (t: string) => t.replace(/\s+/g, ' ').trim();

export function armarFuente(ent: EstadoEntrevista, fuente: string): { fuente: FuenteEntrada; turnos: Record<string, number> } {
  const registro = ent.entrevistas.find((x) => x.fuente === fuente);
  if (!registro) throw new Error(`No hay entrevista registrada para ${fuente}`);
  const lineas: string[] = [];
  const turnos: Record<string, number> = {};
  for (const q of ent.preguntas) {
    if (q.fuente !== fuente || q.estado !== 'respondida' || !q.respuesta) continue;
    lineas.push(`${ETIQUETA_CONSULTOR}: ${unaLinea(q.texto)}`);
    lineas.push(`${registro.etiqueta}: ${unaLinea(q.respuesta)}`);
    turnos[q.id] = lineas.length;
  }
  return {
    fuente: {
      id: fuente,
      tipo: 'entrevista',
      rol: registro.rol,
      modalidad: 'transcripcion',
      titulo: registro.rol,
      entrevistador: ETIQUETA_CONSULTOR,
      texto: lineas.join('\n'),
      hablantesConocidos: [ETIQUETA_CONSULTOR, registro.etiqueta],
    },
    turnos,
  };
}

export function fijarTurnos(ent: EstadoEntrevista, turnos: Record<string, number>): void {
  for (const q of ent.preguntas) if (turnos[q.id] !== undefined) q.turnoRespuesta = turnos[q.id];
}

// Pista para el panel: a qué casilla iba la pregunta de cada turno de respuesta. Las casillas
// formales las llenan los ejecutores y las revisa el código.
export function etiquetasPorTurno(ent: EstadoEntrevista): Map<string, IdCasilla> {
  const m = new Map<string, IdCasilla>();
  for (const q of ent.preguntas) if (q.estado === 'respondida' && q.turnoRespuesta !== null) m.set(`${q.fuente}#${q.turnoRespuesta}`, q.casilla);
  return m;
}

// "Trae una fecha o una cifra": una señal del léxico, no un nivel.
export const senalesDeRespuesta = (texto: string): string[] => datosEspecificos(texto);
