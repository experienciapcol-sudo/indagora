// Operaciones sobre el estado de la entrevista. Mutan el estado que reciben, como estado.ts del
// agente, y lanzan un error con un mensaje claro cuando el movimiento no es válido.
import type { Encuadre, EntrevistaRegistrada, EstadoEntrevista, IdCasilla, PreguntaRegistrada } from './tipos';

export function crearEntrevista(encuadre: Encuadre, modo: EstadoEntrevista['modo'] = 'real'): EstadoEntrevista {
  return { version: 1, encuadre, paso: 'inicial', entrevistas: [], preguntas: [], entrevistaAbierta: null, modo };
}

const CONECTORES = new Set(['y', 'e', 'de', 'del', 'la', 'el', 'los', 'las', 'and', 'of', 'the']);
const PARECE_ENTREVISTADOR = /^(consultor|consultora|entrevistador|entrevistadora|interviewer|consultant)\b/i;

// El segmentador solo reconoce etiquetas de hasta 4 palabras sin puntuación (segmentar.ts).
export function etiquetaDeRol(rol: string): string {
  const palabras = rol.replace(/[:.?!¿¡…]/g, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 4);
  while (palabras.length > 1 && CONECTORES.has(palabras[palabras.length - 1].toLowerCase())) palabras.pop();
  const etiqueta = palabras.join(' ');
  return !etiqueta || PARECE_ENTREVISTADOR.test(etiqueta) ? 'Entrevistado' : etiqueta;
}

export function abrirEntrevista(ent: EstadoEntrevista, p: { fuente: string; rol: string }): EntrevistaRegistrada {
  if (ent.entrevistaAbierta) throw new Error(`Ya hay una entrevista abierta: ${ent.entrevistaAbierta}`);
  if (ent.entrevistas.some((x) => x.fuente === p.fuente)) throw new Error(`La fuente ${p.fuente} ya existe`);
  const registro: EntrevistaRegistrada = { fuente: p.fuente, rol: p.rol.trim(), etiqueta: etiquetaDeRol(p.rol), cerrada: false };
  ent.entrevistas.push(registro);
  ent.entrevistaAbierta = p.fuente;
  return registro;
}

const pendienteEn = (ent: EstadoEntrevista, fuente: string) => ent.preguntas.some((q) => q.fuente === fuente && q.estado === 'pendiente');

export function registrarPregunta(
  ent: EstadoEntrevista,
  p: { casilla: IdCasilla; plantilla: string; texto: string; origen: PreguntaRegistrada['origen'] },
): PreguntaRegistrada {
  const fuente = ent.entrevistaAbierta;
  if (!fuente) throw new Error('No hay entrevista abierta');
  if (pendienteEn(ent, fuente)) throw new Error('Hay una pregunta sin resolver');
  const texto = p.texto.trim();
  if (!texto) throw new Error('La pregunta está vacía');
  const n = ent.preguntas.filter((q) => q.fuente === fuente).length + 1;
  const q: PreguntaRegistrada = {
    id: `Q-${fuente}-${String(n).padStart(2, '0')}`,
    fuente,
    casilla: p.casilla,
    plantilla: p.plantilla,
    texto,
    estado: 'pendiente',
    respuesta: null,
    turnoRespuesta: null,
    origen: p.origen,
  };
  ent.preguntas.push(q);
  return q;
}

export type Resolucion = { estado: 'respondida'; respuesta: string } | { estado: 'saltada' | 'no_se_sabe' };

export function resolverPregunta(ent: EstadoEntrevista, id: string, r: Resolucion): PreguntaRegistrada {
  const q = ent.preguntas.find((x) => x.id === id);
  if (!q) throw new Error(`No existe la pregunta ${id}`);
  if (q.estado !== 'pendiente') throw new Error(`La pregunta ${id} ya está resuelta`);
  if (q.fuente !== ent.entrevistaAbierta) throw new Error(`La pregunta ${id} es de otra entrevista`);
  if (r.estado === 'respondida') {
    const respuesta = r.respuesta.trim();
    if (!respuesta) throw new Error('La respuesta está vacía');
    q.respuesta = respuesta;
  }
  q.estado = r.estado;
  return q;
}

export function cerrarEntrevista(ent: EstadoEntrevista): EntrevistaRegistrada {
  const fuente = ent.entrevistaAbierta;
  if (!fuente) throw new Error('No hay entrevista abierta');
  if (pendienteEn(ent, fuente)) throw new Error('Hay una pregunta sin resolver');
  if (!ent.preguntas.some((q) => q.fuente === fuente && q.estado === 'respondida')) throw new Error('La entrevista no tiene respuestas');
  const registro = ent.entrevistas.find((x) => x.fuente === fuente)!;
  registro.cerrada = true;
  ent.entrevistaAbierta = null;
  return registro;
}

export const rolDeFuente = (ent: EstadoEntrevista, fuente: string): string | null => ent.entrevistas.find((x) => x.fuente === fuente)?.rol ?? null;
