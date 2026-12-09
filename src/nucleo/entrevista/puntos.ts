// Puntos de control (diseño §4.2): qué acciones del método dispara el código al cerrar una
// entrevista o agregar un documento. Solo deciden; las guardas revisan cada acción y el Worker
// la ejecuta con darPasoDirigido.
import { desviacionIncompleta, especificacionIncompleta } from '../agente/criterio';
import { nivelesDe } from '../agente/estado';
import type { Casilla, EstadoAgente } from '../agente/tipos';
import { etiquetasPorTurno } from './fuente';
import type { EstadoEntrevista } from './tipos';

const nivelDe = (e: EstadoAgente, c: Casilla) => {
  if (!c.texto.trim()) return 0;
  const niveles = nivelesDe(e);
  return c.evidencia.reduce((m, id) => Math.max(m, niveles.get(id)?.nivel ?? 0), 0);
};

// Se enuncia si falta, si está incompleta o si la ruta sigue abierta: la fecha de inicio o el
// contraste no llegan a N2, y la fuente nueva puede traerlos.
export function debeEnunciar(e: EstadoAgente): boolean {
  const d = e.desviacion;
  if (!d || desviacionIncompleta(e)) return true;
  return nivelDe(e, d.desdeCuando) < 2 || nivelDe(e, d.contraste) < 2;
}

const DE_ANALISIS = /^(es_no_es|weisbord|ishikawa)\./;

// Se especifica con la herramienta de la ruta (la única que la guarda acepta) si falta, si está
// incompleta, si se acaba de re-enunciar la desviación (eso la borró) o si la fuente nueva trae
// evidencia para ella: respuestas a preguntas de análisis, o un documento con afirmaciones.
// Nunca al cerrar la entrevista inicial: ahí solo se enuncia la desviación.
export function debeEspecificar(
  e: EstadoAgente,
  ent: EstadoEntrevista,
  fuente: string,
  reenunciada: boolean,
): 'especificar_es_no_es' | 'barrer_weisbord' | null {
  if (!e.seleccion || ent.entrevistas[0]?.fuente === fuente) return null;
  const aguda = e.seleccion.ruta === 'aguda';
  const accion = aguda ? 'especificar_es_no_es' : 'barrer_weisbord';
  const falta = aguda ? !e.esNoEs : !e.weisbord;
  if (falta || especificacionIncompleta(e) || reenunciada) return accion;
  const etiquetas = etiquetasPorTurno(ent);
  const propias = e.afirmaciones.filter((a) => a.fuente === fuente);
  const esDocumento = fuente.startsWith('D') && propias.length > 0;
  const trae = propias.some((a) => a.turnos.some((t) => DE_ANALISIS.test(etiquetas.get(`${fuente}#${t}`) ?? '')));
  return esDocumento || trae ? accion : null;
}
