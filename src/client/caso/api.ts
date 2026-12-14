// Cliente de las rutas /api/caso. Cada respuesta trae la vista completa que calcula el código.
import type { EventoTraza } from '../../nucleo/agente/tipos';
import type { EntregablesGuiados } from '../../nucleo/entregables/tipos';
import type { Encuadre, EstadoPregunta, IdCasilla } from '../../nucleo/entrevista/tipos';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import { idioma } from '../idioma';
import type { Revelacion } from '../../nucleo/practica/practica';
import { TEXTOS_CASO } from './textos';

export interface RespuestaCaso {
  vista: VistaCaso;
  nuevos: EventoTraza[];
}

export interface RespuestaEntregables {
  entregables: EntregablesGuiados;
  desactualizado: boolean;
}

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly estado: number,
  ) {
    super(mensaje);
  }
}

export const esAbortada = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

// El servidor escribe sus errores en español: en inglés se muestra el mensaje propio por código HTTP.
export function mensajeDeError(cuerpo: unknown, estado: number): string {
  const delServidor = cuerpo && typeof cuerpo === 'object' && 'error' in cuerpo && typeof cuerpo.error === 'string' ? cuerpo.error : null;
  return TEXTOS_CASO.errores.usarDelServidor && delServidor ? delServidor : TEXTOS_CASO.errores.http(estado);
}

const conIdioma = (url: string) => (idioma === 'en' ? `${url}${url.includes('?') ? '&' : '?'}idioma=en` : url);

async function pedir<T>(url: string, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
  let r: Response;
  try {
    r = await fetch(conIdioma(url), { ...init, signal });
  } catch (e) {
    if (esAbortada(e)) throw e;
    throw new ErrorApi(TEXTOS_CASO.errores.sinConexion, 0);
  }
  const cuerpo: unknown = await r.json().catch(() => null);
  if (!r.ok) throw new ErrorApi(mensajeDeError(cuerpo, r.status), r.status);
  return cuerpo as T;
}

const post = <T>(url: string, cuerpo: unknown, signal?: AbortSignal) =>
  pedir<T>(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }, signal);

const ruta = (id: string, resto = '') => `/api/caso/${encodeURIComponent(id)}${resto}`;

export const crearCasoTaller = () => post<RespuestaCaso>('/api/caso', { guion: 'taller' });
export const crearPractica = (practica: string) => post<RespuestaCaso>('/api/caso', { practica });
export const crearCaso = (encuadre: Encuadre) => post<RespuestaCaso>('/api/caso', { encuadre, modo: 'real' });
export const leerCaso = (id: string, signal?: AbortSignal) => pedir<RespuestaCaso>(ruta(id), {}, signal);

export const abrirEntrevista = (id: string, quien: { fuente: string } | { rol: string }) => post<RespuestaCaso>(ruta(id, '/entrevista'), quien);

export interface PreguntaEnviada {
  casilla: IdCasilla;
  plantilla: string;
  texto: string;
  editada: boolean;
  estado: Exclude<EstadoPregunta, 'pendiente'>;
  respuesta?: string;
}
export const enviarPregunta = (id: string, p: PreguntaEnviada) => post<RespuestaCaso>(ruta(id, '/pregunta'), p);

export const cerrarEntrevista = (id: string) => post<RespuestaCaso>(ruta(id, '/cerrar-entrevista'), {});
export const agregarDocumento = (id: string, d: { fuente: string } | { titulo: string; texto: string }) => post<RespuestaCaso>(ruta(id, '/documento'), d);
export const confirmarPar = (id: string, clave: string, confirmada: boolean) => post<RespuestaCaso>(ruta(id, '/confirmar'), { clave, confirmada });
export const pasoDiagnostico = (id: string, signal?: AbortSignal) => post<RespuestaCaso>(ruta(id, '/diagnostico/paso'), {}, signal);

export const generarEntregables = (id: string, regenerar = false) =>
  post<RespuestaEntregables>(ruta(id, `/entregables${regenerar ? '?regenerar=1' : ''}`), {});

// null si todavía no hay entregables (404).
export async function leerEntregables(id: string, signal?: AbortSignal): Promise<RespuestaEntregables | null> {
  try {
    return await pedir<RespuestaEntregables>(ruta(id, '/entregables'), {}, signal);
  } catch (e) {
    if (e instanceof ErrorApi && e.estado === 404) return null;
    throw e;
  }
}

// Práctica: la persona simulada responde (no se guarda; el consultor decide).
export interface RespuestaSimulada { respuesta: string; tipo: string; sinModelo: boolean }
export const simularRespuesta = (id: string, p: { casilla: string; texto: string }) => post<RespuestaSimulada>(ruta(id, '/simular'), p);
export const leerRevelacion = (id: string) => pedir<Revelacion>(ruta(id, '/revelacion'));

// Voz: transcribe la respuesta grabada (/api/voz/transcribir, con su tope). Solo devuelve el texto.
export interface RespuestaTranscripcion { texto: string; duracionS: number; costoUsd: number }
export async function transcribirAudio(audio: Blob, signal?: AbortSignal): Promise<RespuestaTranscripcion> {
  const datos = new FormData();
  datos.append('audio', audio, 'entrevista.wav');
  const r = await pedir<{ texto?: unknown; duracionS?: unknown; costoUsd?: unknown }>('/api/voz/transcribir', { method: 'POST', body: datos }, signal);
  return { texto: typeof r.texto === 'string' ? r.texto : '', duracionS: typeof r.duracionS === 'number' ? r.duracionS : 0, costoUsd: typeof r.costoUsd === 'number' ? r.costoUsd : 0 };
}
