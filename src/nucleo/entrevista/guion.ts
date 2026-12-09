// Carga una entrevista ya transcrita como si el consultor la hubiera hecho con la guía: cada
// pregunta original queda registrada con su respuesta, la casilla a la que iba y el turno real de
// la respuesta. Sirve para la demostración con el caso del taller.
import { segmentar } from '../segmentar';
import type { FuenteEntrada } from '../tipos';
import { registrarPregunta, resolverPregunta } from './registro';
import type { EstadoEntrevista, IdCasilla } from './tipos';

export function cargarGuion(ent: EstadoEntrevista, fuente: FuenteEntrada, casillas: readonly IdCasilla[]): void {
  if (ent.entrevistaAbierta !== fuente.id) throw new Error(`La entrevista abierta no es ${fuente.id}`);
  const turnos = segmentar(fuente).turnos;
  const preguntas = turnos.filter((t) => t.esEntrevistador);
  if (preguntas.length !== casillas.length) throw new Error(`${fuente.id} tiene ${preguntas.length} preguntas y el guion ${casillas.length}`);
  preguntas.forEach((p, i) => {
    const respuesta = turnos.find((t) => t.numero === p.numero + 1 && !t.esEntrevistador);
    if (!respuesta) return;
    const q = registrarPregunta(ent, { casilla: casillas[i], plantilla: `guion:${fuente.id}`, texto: p.texto, origen: 'grabada' });
    resolverPregunta(ent, q.id, { estado: 'respondida', respuesta: respuesta.texto });
    q.turnoRespuesta = respuesta.numero;
  });
}
