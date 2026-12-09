// Lógica pura de la interfaz del caso guiado: qué paso se ve, qué tan sólido es algo, qué
// coincidencias esperan el clic del consultor. Todo se deriva de la vista que calcula el servidor.
import type { Causa, CausaEvaluada, EstadoCausa, EventoTraza, Seleccion, Espina, Accion, Terminado } from '../../nucleo/agente/tipos';
import { CASILLAS_WEISBORD, ESPINAS_6M } from '../../nucleo/agente/tipos';
import type { EntregablesGuiados } from '../../nucleo/entregables/tipos';
import type { ClaveTexto, Completitud, HerramientaSeleccionada } from '../../nucleo/entrevista/tipos';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import type { Afirmacion, FuenteEntrada, Nivel, NivelCalculado } from '../../nucleo/tipos';
import { CATALOGO } from '../../nucleo/entrevista/catalogo';

export type NumPaso = 1 | 2 | 3 | 4 | 5 | 6;

// Hasta dónde puede llegar el consultor: la entrevista inicial abre las herramientas y los roles;
// el diagnóstico está siempre disponible después (dirá qué faltó); los entregables, al terminar.
export function pasoMaximo(v: VistaCaso | null): NumPaso {
  if (!v) return 1;
  if (!v.entrevista.entrevistas[0]?.cerrada) return 2;
  return v.agente.estado.terminado ? 6 : 5;
}

// El paso que se muestra al cargar un caso guardado.
export function pasoAlCargar(v: VistaCaso | null): NumPaso {
  const max = pasoMaximo(v);
  if (!v || max <= 2 || max === 6) return max;
  if (v.entrevista.paso === 'diagnostico') return 5;
  return v.entrevista.entrevistas.length > 1 || v.entrevista.entrevistaAbierta ? 4 : 3;
}

const GRUPOS_PANEL = new Set(['causa', 'decidir', 'medir']);
const enPanel = (s: HerramientaSeleccionada) => GRUPOS_PANEL.has(CATALOGO.find((h) => h.id === s.herramienta)?.grupo ?? '');

function completitudElegidas(v: Pick<VistaCaso, 'seleccion' | 'completitud'>): Completitud[] {
  const elegidas = new Set(v.seleccion.filter((s) => s.estado === 'elegida').map((s) => s.herramienta));
  return v.completitud.filter((c) => elegidas.has(c.herramienta));
}

// "Lista para diagnosticar": cada herramienta elegida que se llena en la entrevista tiene su mínimo.
export function listoParaDiagnosticar(v: Pick<VistaCaso, 'seleccion' | 'completitud'>): boolean {
  const cs = completitudElegidas(v);
  return cs.length > 0 && cs.every((c) => c.minimo);
}

export function resumenMovil(v: Pick<VistaCaso, 'seleccion' | 'completitud'>): { elegidas: number; porcentaje: number } {
  const elegidas = v.seleccion.filter((s) => s.estado === 'elegida' && enPanel(s)).length;
  const cs = completitudElegidas(v);
  const porcentaje = cs.length ? Math.round((cs.reduce((s, c) => s + c.porcentaje, 0) / cs.length) * 100) : 0;
  return { elegidas, porcentaje };
}

// ---- evidencia ----

export interface DatoChip {
  id: string; // id de la primera oración: E2-021
  afirmacion: string; // E2-A05
  nivel: Nivel;
  cita: string;
  hablante: string;
  turno: number | null;
  esDocumento: boolean;
}

export function datoChip(a: Afirmacion, niveles: Record<string, NivelCalculado>): DatoChip {
  return {
    id: a.oraciones[0] ?? a.id,
    afirmacion: a.id,
    nivel: niveles[a.id]?.nivel ?? 0,
    cita: a.cita,
    hablante: a.hablante,
    turno: a.tipoFuente === 'documento' ? null : (a.turnos[0] ?? null),
    esDocumento: a.tipoFuente === 'documento',
  };
}

export const compararIds = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true });

export interface Corroboracion {
  clave: string;
  a: string;
  b: string;
}

// Coincidencias entre roles que cumplen las condiciones y esperan el clic del consultor.
export function corroboracionesPendientes(niveles: Record<string, NivelCalculado>): Corroboracion[] {
  const claves = new Set(Object.values(niveles).flatMap((n) => n.pendientes));
  return [...claves].sort(compararIds).map((clave) => {
    const [a = '', b = ''] = clave.split('|');
    return { clave, a, b };
  });
}

// Roles distintos de las entrevistas que sostienen un conjunto de afirmaciones.
export function rolesDe(ids: readonly string[], afirmaciones: readonly Afirmacion[]): number {
  const porId = new Map(afirmaciones.map((a) => [a.id, a]));
  return new Set(ids.map((id) => porId.get(id)).filter((a) => a?.tipoFuente === 'entrevista').map((a) => a!.rol)).size;
}

// ---- caso del taller ----

export interface FuenteGuion {
  fuente: string;
  tipo: FuenteEntrada['tipo'];
  rol: string;
  titulo: string;
}

// Fuentes del caso del taller que todavía no se cargan, en su orden original.
export function fuentesGuionPendientes(caso: readonly FuenteEntrada[], cargadas: readonly string[]): FuenteGuion[] {
  const ya = new Set(cargadas);
  return caso.filter((f) => !ya.has(f.id)).map((f) => ({ fuente: f.id, tipo: f.tipo, rol: f.rol, titulo: f.titulo }));
}

// ---- diagnóstico ----

export interface CausaEnEspina {
  id: string;
  nivel: Nivel;
  estado: EstadoCausa;
  principal: boolean;
}

export function causasPorEspina(
  causas: readonly Causa[],
  evaluadas: readonly CausaEvaluada[],
  espinas: Seleccion['espinas'],
): { espina: Espina; causas: CausaEnEspina[] }[] {
  const orden: readonly Espina[] = espinas === 'weisbord' ? CASILLAS_WEISBORD : ESPINAS_6M;
  const ev = new Map(evaluadas.map((e) => [e.id, e]));
  return orden.map((espina) => ({
    espina,
    causas: causas
      .filter((c) => c.espina === espina)
      .map((c) => {
        const e = ev.get(c.id);
        return { id: c.id, nivel: e?.nivel ?? 0, estado: e?.estado ?? 'sin_probar', principal: e?.principal ?? false };
      }),
  }));
}

export interface RechazoLegible {
  detalle: string; // texto del código, en español: solo se muestra en español
  razon: ClaveTexto | null; // la misma razón como clave, para traducirla
}

// Una guarda (o un error) rechaza la acción entera. Un rechazo de evidencia o del verificador
// solo vacía una parte (una casilla sin oración que la sostenga): la acción sigue y se anota.
export type PasoLegible =
  | {
      tipo: 'accion';
      n: number;
      accion: Accion;
      porCodigo: boolean;
      aprobado: boolean | null;
      justificacion: string;
      resumen: string | null;
      rechazo: RechazoLegible | null;
      notas: RechazoLegible[];
      razon: ClaveTexto | null;
    }
  | { tipo: 'rechazo'; n: number; accion: Accion | null; rechazo: RechazoLegible }
  | { tipo: 'fin'; n: number; motivo: Terminado['motivo'] };

const rechazoDe = (ev: Extract<EventoTraza, { tipo: 'rechazo' | 'error' }>): RechazoLegible => ({
  detalle: ev.detalle,
  razon: ev.tipo === 'rechazo' && ev.clave ? { clave: ev.clave, ...(ev.datos ? { datos: ev.datos } : {}) } : null,
});

// Junta cada decisión con su resultado o su rechazo, para contar el avance en palabras.
export function pasosLegibles(traza: readonly EventoTraza[]): PasoLegible[] {
  const salida: PasoLegible[] = [];
  let abierta: Extract<PasoLegible, { tipo: 'accion' }> | null = null;
  const cerrar = (aprobado: boolean) => {
    if (abierta) abierta.aprobado = aprobado;
    abierta = null;
  };
  for (const ev of traza) {
    if (ev.tipo === 'decision') {
      abierta = { tipo: 'accion', n: ev.n, accion: ev.accion, porCodigo: ev.por === 'codigo', aprobado: null, justificacion: ev.justificacion, resumen: null, rechazo: null, notas: [], razon: ev.razonClave ?? null };
      salida.push(abierta);
    } else if (ev.tipo === 'resultado' && abierta && abierta.accion === ev.accion) {
      abierta.resumen = ev.resumen || null;
      cerrar(true);
    } else if (ev.tipo === 'rechazo' && ev.origen !== 'guarda' && abierta) {
      abierta.notas.push(rechazoDe(ev));
    } else if ((ev.tipo === 'rechazo' || ev.tipo === 'error') && abierta && (ev.accion === null || ev.accion === abierta.accion)) {
      abierta.rechazo = rechazoDe(ev);
      cerrar(false);
    } else if (ev.tipo === 'rechazo') salida.push({ tipo: 'rechazo', n: ev.n, accion: ev.accion, rechazo: rechazoDe(ev) });
    else if (ev.tipo === 'fin') salida.push({ tipo: 'fin', n: ev.n, motivo: ev.motivo });
  }
  return salida;
}

// Pasos ya hechos, para la marca ✓ de la barra: lo que de verdad ocurrió, no solo lo disponible.
export function pasosHechos(v: VistaCaso | null, hayEntregables: boolean): Set<NumPaso> {
  const hechos = new Set<NumPaso>();
  if (!v) return hechos;
  const e = v.agente.estado;
  hechos.add(1);
  if (v.entrevista.entrevistas[0]?.cerrada) hechos.add(2).add(3);
  if (v.entrevista.entrevistas.some((x, i) => i > 0 && x.cerrada) || e.fuentes.some((f) => f.tipo === 'documento')) hechos.add(4);
  if (e.terminado) hechos.add(5);
  if (hayEntregables) hechos.add(6);
  return hechos;
}

// ---- resultados ----

// Afirmaciones que aparecen en la página de resultados: van al anexo de citas, en orden.
export function punterosDeResultados(v: VistaCaso, ent: EntregablesGuiados | null): string[] {
  const e = v.agente.estado;
  const ids = new Set<string>();
  const agregar = (xs: readonly string[] | undefined) => xs?.forEach((x) => ids.add(x));
  e.causas.forEach((c) => agregar(c.evidencia));
  e.esNoEs?.forEach((f) => [f.es, f.noEs, f.distincion, f.cambio].forEach((c) => agregar(c.evidencia)));
  if (e.desviacion) [e.desviacion.esperado, e.desviacion.ocurre, e.desviacion.desdeCuando, e.desviacion.cuanto, e.desviacion.contraste].forEach((c) => agregar(c.evidencia));
  if (ent) {
    if (ent.plan) {
      Object.values(ent.plan.carriles).forEach((acc) => acc.forEach((a) => agregar(a.punteros)));
      ent.plan.verificarPrimero.forEach((a) => agregar(a.punteros));
    }
    ent.porques?.cadena.forEach((x) => agregar(x.punteros));
    ent.fuerzas?.fuerzas.forEach((x) => agregar(x.punteros));
    ent.verificaciones.forEach((x) => x.pasos.forEach((p) => agregar(p.punteros)));
    ent.indicadores.forEach((x) => agregar(x.punteros));
    ent.guia.forEach((x) => agregar(x.punteros));
  }
  const existentes = new Set(e.afirmaciones.map((a) => a.id));
  return [...ids].filter((id) => existentes.has(id)).sort(compararIds);
}

export const formatoUsd = (n: number) => n.toFixed(3);
