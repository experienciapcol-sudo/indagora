// El código elige el hueco; el modelo, si acaso, solo redacta la pregunta (spec §3.5).
// puntaje = peso × (3 − puntos) + 1 si la evidencia viene de otro rol; a igual puntaje manda el
// orden del catálogo. Lo que un rol saltó, no supo o ya contestó sale de su lista.
import { CATALOGO, casillasDe, SECUENCIA_INICIAL } from './catalogo';
import { espinasDe, evaluarCasilla, type ContextoEntrevista } from './completitud';
import { rolDeFuente } from './registro';
import type { CasillaCatalogo, CasillaEvaluada, ClaveTexto, EstadoEntrevista, HerramientaSeleccionada, IdCasilla, IdHerramienta, Peso } from './tipos';

export interface Hueco {
  casilla: IdCasilla;
  herramienta: IdHerramienta;
  peso: Peso;
  puntos: 0 | 1 | 2 | 3;
  puntaje: number;
  razon: ClaveTexto;
}

// Entrevista inicial: orden fijo; la pregunta pendiente sigue siendo la actual.
export function siguienteInicial(ent: EstadoEntrevista): IdCasilla | null {
  const fuente = ent.entrevistaAbierta;
  if (!fuente) return null;
  const pendiente = ent.preguntas.find((q) => q.fuente === fuente && q.estado === 'pendiente');
  if (pendiente) return pendiente.casilla;
  const resueltas = new Set(ent.preguntas.filter((q) => q.fuente === fuente).map((q) => q.casilla));
  return SECUENCIA_INICIAL.find((c) => !resueltas.has(c)) ?? null;
}

// Casillas activas: las de herramientas elegidas o candidatas que se llenan en la entrevista.
function casillasActivas(ctx: ContextoEntrevista, seleccion: readonly HerramientaSeleccionada[]): { herramienta: IdHerramienta; casilla: CasillaCatalogo; ev: CasillaEvaluada }[] {
  const activas = new Set(seleccion.filter((s) => s.estado !== 'no_aplica').map((s) => s.herramienta));
  const espinas = espinasDe(ctx.estado);
  return CATALOGO.filter((h) => h.enEntrevista && activas.has(h.id)).flatMap((h) =>
    casillasDe(h.id, espinas).map((casilla) => ({ herramienta: h.id, casilla, ev: evaluarCasilla(casilla, ctx) })),
  );
}

export function huecos(ctx: ContextoEntrevista, seleccion: readonly HerramientaSeleccionada[], rol: string): Hueco[] {
  const ent = ctx.entrevista;
  const cerradas = new Set(ent.preguntas.filter((q) => q.estado !== 'pendiente' && rolDeFuente(ent, q.fuente) === rol).map((q) => q.casilla));
  const lista: Hueco[] = [];
  for (const { herramienta, casilla, ev } of casillasActivas(ctx, seleccion)) {
    if (cerradas.has(casilla.id) || ev.puntos === 3) continue;
    const deOtroRol = ev.puntos > 0 && !ev.roles.includes(rol);
    const clave = ev.puntos === 0 ? 'hueco_vacio' : ev.puntos === 1 ? 'hueco_opinion' : deOtroRol ? 'hueco_corroborar' : 'hueco_mismo_rol';
    lista.push({ casilla: casilla.id, herramienta, peso: casilla.peso, puntos: ev.puntos, puntaje: casilla.peso * (3 - ev.puntos) + (deOtroRol ? 1 : 0), razon: { clave } });
  }
  // sort es estable: a igual puntaje se conserva el orden del catálogo.
  return lista.sort((a, b) => b.puntaje - a.puntaje);
}

export const siguienteHueco = (ctx: ContextoEntrevista, seleccion: readonly HerramientaSeleccionada[], rol: string): Hueco | null =>
  huecos(ctx, seleccion, rol)[0] ?? null;

// Muestreo teórico (Glaser y Strauss, 1967): roles del encuadre sin entrevistar; casillas de peso
// 2 o 3 con evidencia N1–N2 de un solo rol (otro rol puede llevarlas a N3); y casillas de peso 3
// en N2 que un documento podría llevar a N4, si el encuadre dice que hay registros.
export interface Sugerencias {
  roles: string[];
  corroborables: IdCasilla[];
  documentos: IdCasilla[];
}

export function sugerencias(ctx: ContextoEntrevista, seleccion: readonly HerramientaSeleccionada[]): Sugerencias {
  const entrevistados = new Set(ctx.entrevista.entrevistas.map((x) => x.rol));
  const hayRegistros = ctx.entrevista.encuadre.documentos.length > 0;
  const corroborables: IdCasilla[] = [];
  const documentos: IdCasilla[] = [];
  for (const { casilla, ev } of casillasActivas(ctx, seleccion)) {
    if (casilla.peso >= 2 && ev.puntos > 0 && ev.puntos < 3 && ev.roles.length === 1) corroborables.push(casilla.id);
    if (casilla.peso === 3 && ev.puntos === 2 && hayRegistros) documentos.push(casilla.id);
  }
  return { roles: ctx.entrevista.encuadre.roles.filter((r) => !entrevistados.has(r)), corroborables, documentos };
}
