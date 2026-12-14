// Práctica con una empresa simulada (diseño 15, §7.5): el mismo flujo del caso guiado, pero la
// persona entrevistada la simula el Laboratorio. Este módulo es puro: recibe la verdad del caso y
// nunca la deja salir, salvo en la revelación final. No importa casos.ts para que la verdad no
// viaje en el paquete del navegador.
import { coincideConCausa, comparar } from '../laboratorio/comparar';
import { hechosAutorizados, respuestaRespaldo } from '../laboratorio/revelacion';
import { contieneTermino, normalizarTexto } from '../laboratorio/normalizar';
import type { CasoLaboratorio, Hecho, PersonaSimulada, ResultadoComparacion, TipoPregunta, VerdadLaboratorio } from '../laboratorio/tipos';
import type { Encuadre } from '../entrevista/tipos';

// Casilla → tipo de pregunta: decide qué hechos puede contar la persona (revelacion.ts).
export function tipoDeCasilla(casilla: string): Exclude<TipoPregunta, 'documental'> {
  const [herramienta, ...resto] = casilla.split('.');
  const clave = resto.join('.');
  if (herramienta === 'desviacion') {
    if (clave === 'ocurre') return 'incidente';
    if (clave === 'desdeCuando') return 'temporal';
    if (clave === 'cuanto') return 'cuantitativa';
    if (clave === 'contraste') return 'contraste';
    return 'abierta';
  }
  if (herramienta === 'es_no_es') {
    if (clave.endsWith('.no_es')) return 'contraste';
    if (clave === 'cambio' || clave.startsWith('cuando.')) return 'temporal';
    if (clave.startsWith('cuanto.')) return 'cuantitativa';
    return 'incidente';
  }
  if (herramienta === 'pareto' || casilla === 'smart.medible') return 'cuantitativa';
  return 'abierta';
}

// Las plantillas insertan el objeto como sustantivo ("pasó algo con las entregas de muebles"); el
// síntoma es una oración, así que cada empresa preparada lleva su objeto. Sin él, el giro.
const OBJETO: Record<string, string> = {
  'lab-clinica-dental': 'las citas de los pacientes',
  'lab-tienda-linea': 'las devoluciones de prendas',
  'lab-mensajeria': 'las entregas a domicilio',
};

// El caso solo trae el síntoma y el objetivo: el encuadre se arma con eso. Quien pide es la
// primera persona del caso, la que ve el síntoma a diario; las demás son los roles a entrevistar.
export function encuadreDePractica(caso: CasoLaboratorio): Encuadre {
  const [primera, ...otras] = caso.personas;
  return {
    quienPide: primera?.rol ?? 'Dirección',
    objeto: OBJETO[caso.id] ?? `el trabajo de ${caso.parametros.giro}`,
    decision: caso.objetivo,
    alcance: `${caso.empresa.nombre}, desde que empezó el síntoma. Empresa ficticia.`,
    roles: otras.map((p) => p.rol),
    documentos: caso.documentos.map((d) => d.titulo),
  };
}

export function personaDeRol(caso: CasoLaboratorio, rol: string): PersonaSimulada | null {
  const buscado = normalizarTexto(rol);
  return caso.personas.find((p) => normalizarTexto(p.rol) === buscado) ?? null;
}

export const YA_LO_CONTE = 'Eso ya se lo conté; de primera mano no sé más.';
const MAX_HECHOS_POR_RESPUESTA = 2;

// Respuesta sin modelo (DEMO_MODE o subtope agotado): los hechos autorizados tal cual, que ya están
// en primera persona. Primero los propios del tipo de pregunta, después los que cualquiera cuenta;
// nunca repite lo que la persona ya dijo en esta entrevista. Cero fugas por construcción.
export function respuestaSinModelo(v: VerdadLaboratorio, persona: string, tipo: TipoPregunta, yaDichas: readonly string[]): string {
  const autorizados = hechosAutorizados(v, persona, tipo);
  if (!autorizados.length) return respuestaRespaldo(tipo);
  const dicho = normalizarTexto(yaDichas.join(' '));
  const nuevos = autorizados.filter((h) => !dicho.includes(normalizarTexto(h.texto)));
  if (!nuevos.length) return YA_LO_CONTE;
  const orden = (h: Hecho) => (h.revelacion === 'siempre' ? 1 : 0);
  return [...nuevos].sort((a, b) => orden(a) - orden(b)).slice(0, MAX_HECHOS_POR_RESPUESTA).map((h) => h.texto).join(' ');
}

export interface Revelacion {
  causa: string;
  mecanismo: string;
  distractores: { enunciado: string; porQueEngana: string }[];
  comparacion: ResultadoComparacion;
  // La primera causa candidata del diagnóstico que nombra la causa plantada (al menos un
  // marcador), aunque no se haya confirmado. null si ninguna la nombra.
  entreCandidatas: { id: string; enunciado: string } | null;
}

// Solo al terminar el diagnóstico: la causa plantada contra la causa principal del agente.
export function revelacionDe(
  v: VerdadLaboratorio,
  causaPrincipalAgente: string | null,
  textosEvidencia: string[],
  candidatas: readonly { id: string; enunciado: string }[] = [],
): Revelacion {
  const nombra = (c: { enunciado: string }) => v.causa.marcadores.some((m) => contieneTermino(normalizarTexto(c.enunciado), m)) || coincideConCausa(v, c.enunciado);
  const entre = candidatas.find(nombra);
  return {
    entreCandidatas: entre ? { id: entre.id, enunciado: entre.enunciado } : null,
    causa: v.causa.enunciado,
    mecanismo: v.causa.mecanismo,
    distractores: v.distractores.map((d) => ({ enunciado: d.enunciado, porQueEngana: d.porQueEngana })),
    comparacion: comparar(v, causaPrincipalAgente, textosEvidencia),
  };
}
