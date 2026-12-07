// Completitud de cada herramienta (spec §3.3): puntos por casilla según su mejor evidencia
// (0 vacía, 1 opinión, 2 testimonio, 3 corroborado o documentado) entre 3 × casillas. Con una
// sola fuente nada pasa de N2, así que ninguna herramienta pasa de 67 %. Los mínimos llaman a
// las mismas funciones del criterio de paro, sin copiarlas.
import { desviacionIncompleta, especificacionIncompleta } from '../agente/criterio';
import type { Desviacion, EstadoAgente } from '../agente/tipos';
import { calcularPareto } from '../entregables/pareto';
import type { MotivoSinPareto, Pareto } from '../entregables/tipos';
import { calcularNiveles } from '../niveles';
import type { Nivel, NivelCalculado } from '../tipos';
import { casillasDe } from './catalogo';
import { etiquetasPorTurno } from './fuente';
import type { CasillaCatalogo, CasillaEvaluada, Completitud, Espinas, EstadoEntrevista, IdCasilla, IdHerramienta } from './tipos';

export interface ContextoEntrevista {
  estado: EstadoAgente;
  niveles: ReadonlyMap<string, NivelCalculado>;
  entrevista: EstadoEntrevista;
  pareto: { pareto: Pareto | null; motivo: MotivoSinPareto | null };
}

export function contextoDe(estado: EstadoAgente, entrevista: EstadoEntrevista): ContextoEntrevista {
  const niveles = calcularNiveles(estado.afirmaciones, new Set(estado.confirmadas));
  return { estado, niveles, entrevista, pareto: calcularPareto(estado.afirmaciones, niveles) };
}

// Mismo criterio que seleccionar(): solo lo organizacional usa las espinas de Weisbord.
export const espinasDe = (e: EstadoAgente): Espinas => (e.desviacion?.ambito === 'organizacional' ? 'weisbord' : 'seis_m');
export const puntosDeNivel = (n: Nivel): 0 | 1 | 2 | 3 => (n >= 3 ? 3 : n) as 0 | 1 | 2 | 3;

// Roles distintos de las entrevistas ya leídas.
export const rolesLeidos = (e: EstadoAgente): number =>
  new Set(e.fuentes.filter((f) => f.tipo === 'entrevista' && e.lecturas[f.id]).map((f) => f.rol.trim().toLowerCase())).size;

const llenaCon = (c: { texto: string; evidencia: string[] }) => (c.texto.trim() ? c.evidencia : []);
const CAMPOS_DESVIACION = ['ocurre', 'esperado', 'desdeCuando', 'cuanto', 'contraste'] as const;

function evidenciaDe(id: IdCasilla, ctx: ContextoEntrevista): string[] {
  const e = ctx.estado;
  const [herramienta, ...resto] = id.split('.');
  const clave = resto.join('.');
  switch (herramienta) {
    case 'desviacion': {
      const campo = CAMPOS_DESVIACION.find((c) => c === clave);
      return e.desviacion && campo ? llenaCon((e.desviacion as Desviacion)[campo]) : [];
    }
    case 'es_no_es': {
      const filas = e.esNoEs ?? [];
      if (clave === 'cambio') return filas.flatMap((f) => llenaCon(f.cambio));
      const [dimension, lado] = clave.split('.');
      return filas.filter((f) => f.dimension === dimension).flatMap((f) => llenaCon(lado === 'es' ? f.es : f.noEs));
    }
    case 'weisbord':
      return (e.weisbord ?? []).filter((w) => w.casilla === clave && w.estado !== 'sin_datos').flatMap((w) => llenaCon(w.hallazgo));
    case 'ishikawa': {
      // Durante la entrevista: afirmaciones salidas de la respuesta a una pregunta de esa espina.
      // Al cierre: la evidencia de las causas colocadas en esa espina.
      const etiquetas = etiquetasPorTurno(ctx.entrevista);
      const porPregunta = e.afirmaciones.filter((a) => a.turnos.some((t) => etiquetas.get(`${a.fuente}#${t}`) === id)).map((a) => a.id);
      const porCausa = e.causas.filter((c) => c.espina === clave).flatMap((c) => c.evidencia);
      return [...porPregunta, ...porCausa];
    }
    case 'pareto':
      return ctx.pareto.pareto?.afirmacionesUsadas ?? [];
    default:
      return [];
  }
}

export function evaluarCasilla(c: CasillaCatalogo, ctx: ContextoEntrevista): CasillaEvaluada {
  const evidencia = [...new Set(evidenciaDe(c.id, ctx))].filter((id) => ctx.niveles.has(id));
  const nivel = evidencia.reduce<Nivel>((m, id) => Math.max(m, ctx.niveles.get(id)!.nivel) as Nivel, 0);
  const porId = new Map(ctx.estado.afirmaciones.map((a) => [a.id, a]));
  const roles = [...new Set(evidencia.map((id) => porId.get(id)!.rol))];
  const preguntas = ctx.entrevista.preguntas.filter((q) => q.casilla === c.id);
  return {
    id: c.id,
    peso: c.peso,
    evidencia,
    nivel,
    puntos: puntosDeNivel(nivel),
    noSeSabe: evidencia.length === 0 && preguntas.some((q) => q.estado === 'no_se_sabe'),
    porAnalizar: preguntas.some((q) => q.estado === 'respondida' && !ctx.estado.lecturas[q.fuente]),
    roles,
  };
}

function minimoDe(h: IdHerramienta, ctx: ContextoEntrevista): boolean {
  const e = ctx.estado;
  switch (h) {
    case 'desviacion':
      return !desviacionIncompleta(e);
    case 'es_no_es':
      return !especificacionIncompleta({ ...e, seleccion: { ruta: 'aguda', razones: [], espinas: espinasDe(e), herramientas: [] } });
    case 'weisbord':
      return (e.weisbord ?? []).some((w) => w.estado === 'brecha' && w.hallazgo.evidencia.length > 0);
    case 'ishikawa':
      return e.causas.length > 0;
    case 'pareto':
      return ctx.pareto.pareto !== null;
    default:
      return false;
  }
}

export function completitud(h: IdHerramienta, ctx: ContextoEntrevista): Completitud {
  const casillas = casillasDe(h, espinasDe(ctx.estado)).map((c) => evaluarCasilla(c, ctx));
  const total = 3 * casillas.length;
  const porcentaje = total === 0 ? 0 : casillas.reduce((s, c) => s + c.puntos, 0) / total;
  return { herramienta: h, casillas, porcentaje, minimo: minimoDe(h, ctx) };
}
