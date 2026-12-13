// Práctica con una empresa simulada dentro del caso guiado: la persona responde solo con sus
// hechos autorizados y la causa plantada no sale hasta que el diagnóstico termina. La práctica va
// al modelo también en DEMO_MODE (con sus topes); sin presupuesto del Laboratorio, la persona
// responde sin modelo.
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../index';
import type { Bindings } from '../env';
import { d1Falsa } from '../gasto/d1-falsa';
import { MODELOS_POR_OMISION } from '../../config/models';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import { CASOS_PREPARADOS } from '../../nucleo/laboratorio/casos';
import { guardarCaso, leerCaso } from '../agente/almacen';
import { cerrar, reservar } from '../gasto/gasto';
import { SUBTOPE_LAB_USD } from '../laboratorio/simular';

const env = (demo: boolean): Bindings => ({
  DB: d1Falsa(),
  META_API_KEY: 'llave-de-prueba',
  META_API_BASE_URL: 'https://meta.prueba/v1',
  MODEL_AGENT: MODELOS_POR_OMISION.agente,
  MODEL_AGENT_CONTRIBUTOR: MODELOS_POR_OMISION.contributor,
  MODEL_TRANSCRIBE: MODELOS_POR_OMISION.transcripcion,
  DEMO_MODE: demo ? 'true' : 'false',
  TOPE_SESION_USD: '5',
  TOPE_GLOBAL_USD: '50',
});

afterEach(() => vi.unstubAllGlobals());

type R = { vista: VistaCaso };
type Simulada = { respuesta: string; tipo: string; sinModelo: boolean };
const dental = CASOS_PREPARADOS.find((c) => c.caso.id === 'lab-clinica-dental')!;

function cliente(amb: Bindings) {
  let cookie = '';
  const pedir = async (metodo: 'GET' | 'POST', ruta: string, cuerpo?: unknown) => {
    const r = await app.request(
      ruta,
      { method: metodo, headers: { 'content-type': 'application/json', cookie, 'cf-connecting-ip': '203.0.113.9' }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) },
      amb,
    );
    const nueva = r.headers.get('set-cookie');
    if (nueva) cookie = nueva.split(';')[0];
    return r;
  };
  const sesion = () => decodeURIComponent(cookie.split('=')[1] ?? '').split('.')[0];
  return { pedir, sesion };
}

function sinLlamadas() {
  const f = vi.fn(async () => {
    throw new Error('No debe llamarse a la API');
  });
  vi.stubGlobal('fetch', f);
  return f;
}

const responder = (datos: unknown) => new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(datos) } }], usage: { prompt_tokens: 800, completion_tokens: 200 } }), { status: 200 });
function personaSimulada(respuestas: string[]) {
  const f = vi.fn(async (_url: string, init: RequestInit) => {
    const nombre = (JSON.parse(String(init.body)) as { response_format?: { json_schema: { name: string } } }).response_format?.json_schema.name;
    if (nombre !== 'respuesta_simulada') throw new Error(`Esquema inesperado: ${nombre}`);
    return responder({ respuesta: respuestas.shift() ?? 'No sé más.' });
  });
  vi.stubGlobal('fetch', f);
  return f;
}

// Gasta todo el subtope del Laboratorio de la sesión, como si la persona ya hubiera respondido mucho.
async function agotarLaboratorio(amb: Bindings, sesion: string) {
  const id = crypto.randomUUID();
  await reservar(amb.DB, { id, sesion, modelo: MODELOS_POR_OMISION.contributor, proposito: 'lab:simular', estimadoUsd: SUBTOPE_LAB_USD }, { sesionUsd: 5, globalUsd: 50 });
  await cerrar(amb.DB, id, { estado: 'completada', costoUsd: SUBTOPE_LAB_USD });
}

async function practicaAbierta(amb: Bindings) {
  const c = cliente(amb);
  const r = (await (await c.pedir('POST', '/api/caso', { practica: 'lab-clinica-dental' })).json()) as R;
  const id = r.vista.agente.estado.id;
  expect((await c.pedir('POST', `/api/caso/${id}/entrevista`, { rol: r.vista.entrevista.encuadre.quienPide })).status).toBe(200);
  return { ...c, id, vista: r.vista };
}

describe('práctica con empresa simulada', () => {
  it('crea el caso con el encuadre de la empresa y sin la causa plantada en la vista', async () => {
    sinLlamadas();
    const { vista } = await practicaAbierta(env(true));
    expect(vista.entrevista.modo).toBe('practica');
    expect(vista.entrevista.practica).toBe('lab-clinica-dental');
    expect(vista.entrevista.encuadre.quienPide).toBe('Recepcionista');
    const texto = JSON.stringify(vista);
    expect(texto).not.toContain(dental.verdad.causa.enunciado);
    for (const m of dental.verdad.causa.marcadores) expect(texto).not.toContain(m);
  });

  it('rechaza una empresa que no existe', async () => {
    const { pedir } = cliente(env(true));
    expect((await pedir('POST', '/api/caso', { practica: 'lab-no-existe' })).status).toBe(400);
  });

  it('en DEMO_MODE la práctica va al modelo: la persona simulada responde con Contributor', async () => {
    const f = personaSimulada(['Cada día veo huecos en la agenda porque el paciente no llega.']);
    const { pedir, id } = await practicaAbierta(env(true));
    const d = (await (await pedir('POST', `/api/caso/${id}/simular`, { casilla: 'desviacion.esperado', texto: '¿Qué debía pasar?' })).json()) as Simulada;
    expect(d).toEqual({ respuesta: 'Cada día veo huecos en la agenda porque el paciente no llega.', tipo: 'abierta', sinModelo: false });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('con el subtope del Laboratorio agotado responde con sus hechos autorizados, sin llamar a la API', async () => {
    const f = sinLlamadas();
    const amb = env(true);
    const { pedir, id, sesion } = await practicaAbierta(amb);
    await agotarLaboratorio(amb, sesion());
    const r = await pedir('POST', `/api/caso/${id}/simular`, { casilla: 'desviacion.ocurre', texto: '¿Qué pasó la última vez?' });
    expect(r.status).toBe(200);
    const d = (await r.json()) as Simulada;
    expect(d).toMatchObject({ tipo: 'incidente', sinModelo: true });
    expect(d.respuesta).toContain('Avisamed');
    expect(f).not.toHaveBeenCalled();
  });

  it('no repite lo que la persona ya contó en esta entrevista', async () => {
    sinLlamadas();
    const amb = env(true);
    const { pedir, id, sesion } = await practicaAbierta(amb);
    await agotarLaboratorio(amb, sesion());
    const primera = (await (await pedir('POST', `/api/caso/${id}/simular`, { casilla: 'desviacion.esperado', texto: '¿Qué debía pasar?' })).json()) as Simulada;
    await pedir('POST', `/api/caso/${id}/pregunta`, { casilla: 'desviacion.esperado', plantilla: 'es:desviacion.esperado', texto: '¿Qué debía pasar?', editada: false, estado: 'respondida', respuesta: primera.respuesta });
    const segunda = (await (await pedir('POST', `/api/caso/${id}/simular`, { casilla: 'desviacion.esperado', texto: '¿Algo más?' })).json()) as Simulada;
    expect(segunda.respuesta).not.toBe(primera.respuesta);
  });

  it('con modelo: usa la respuesta revisada; si fuga dos veces, responde sin modelo', async () => {
    personaSimulada(['Cada día veo huecos en la agenda porque el paciente no llega.']);
    const a = await practicaAbierta(env(false));
    const limpia = (await (await a.pedir('POST', `/api/caso/${a.id}/simular`, { casilla: 'desviacion.esperado', texto: '¿Qué debía pasar?' })).json()) as Simulada;
    expect(limpia).toEqual({ respuesta: 'Cada día veo huecos en la agenda porque el paciente no llega.', tipo: 'abierta', sinModelo: false });

    // La recepcionista no tiene autorizado lo de la coordinadora: "lista de espera" + "ofrezco por teléfono".
    const fuga = 'Lo que hago es la lista de espera: ofrezco por teléfono el hueco.';
    const f = personaSimulada([fuga, fuga]);
    const b = await practicaAbierta(env(false));
    const respaldo = (await (await b.pedir('POST', `/api/caso/${b.id}/simular`, { casilla: 'desviacion.esperado', texto: '¿Qué debía pasar?' })).json()) as Simulada;
    expect(f).toHaveBeenCalledTimes(2);
    expect(respaldo.sinModelo).toBe(true);
    expect(respaldo.respuesta).not.toContain('lista de espera');
  });

  it('si la respuesta del modelo se corta (max_tokens), responde sin modelo en vez de fallar', async () => {
    const cortada = new Response(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: '{"respuesta":"Cada día ve' } }], usage: { prompt_tokens: 800, completion_tokens: 700 } }), { status: 200 });
    const f = vi.fn(async () => cortada.clone());
    vi.stubGlobal('fetch', f);
    const { pedir, id } = await practicaAbierta(env(true));
    const r = await pedir('POST', `/api/caso/${id}/simular`, { casilla: 'desviacion.ocurre', texto: '¿Qué pasó?' });
    expect(r.status).toBe(200);
    const d = (await r.json()) as Simulada;
    expect(d.sinModelo).toBe(true);
    expect(d.respuesta).toContain('Avisamed');
  });

  it('solo simula en una práctica con una entrevista abierta de una persona de la empresa', async () => {
    sinLlamadas();
    const amb = env(true);
    const real = cliente(amb);
    const encuadre = { quienPide: 'Dueña', objeto: 'las entregas', decision: 'Decidir', alcance: 'Taller', roles: [], documentos: [] };
    const rr = (await (await real.pedir('POST', '/api/caso', { encuadre })).json()) as R;
    expect((await real.pedir('POST', `/api/caso/${rr.vista.agente.estado.id}/simular`, { casilla: 'desviacion.ocurre', texto: '¿Qué pasó?' })).status).toBe(409);

    const { pedir, id } = await practicaAbierta(amb);
    expect((await pedir('POST', `/api/caso/${id}/simular`, { casilla: 'no.existe', texto: 'x' })).status).toBe(400);
    expect((await pedir('POST', `/api/caso/${id}/cerrar-entrevista`)).status).toBe(400); // entrevista vacía
    await pedir('POST', `/api/caso/${id}/pregunta`, { casilla: 'desviacion.ocurre', plantilla: 'es:desviacion.ocurre', texto: '¿Qué pasó?', editada: false, estado: 'respondida', respuesta: 'Huecos en la agenda.' });
    expect((await pedir('POST', `/api/caso/${id}/cerrar-entrevista`)).status).toBe(200);
    expect((await pedir('POST', `/api/caso/${id}/simular`, { casilla: 'desviacion.ocurre', texto: '¿Qué pasó?' })).status).toBe(409);
    expect((await pedir('POST', `/api/caso/${id}/entrevista`, { rol: 'Gerente general' })).status).toBe(400);
  });

  it('el documento del caso se arma de la empresa simulada', async () => {
    const f = sinLlamadas();
    const { pedir, id } = await practicaAbierta(env(true));
    await pedir('POST', `/api/caso/${id}/pregunta`, { casilla: 'desviacion.ocurre', plantilla: 'es:desviacion.ocurre', texto: '¿Qué pasó?', editada: false, estado: 'respondida', respuesta: 'Huecos en la agenda.' });
    await pedir('POST', `/api/caso/${id}/cerrar-entrevista`);
    // En DEMO_MODE la práctica no busca una grabación: el punto de control intenta ir al modelo.
    expect(f).toHaveBeenCalled();
    const r = (await (await pedir('POST', `/api/caso/${id}/documento`, { fuente: 'D1' })).json()) as R;
    const doc = r.vista.agente.estado.fuentes.find((x) => x.tipo === 'documento');
    expect(doc?.titulo).toBe('Registro de citas y avisos de marzo');
    expect((await pedir('POST', `/api/caso/${id}/documento`, { fuente: 'D1' })).status).toBe(400);
  });

  it('al cerrar una entrevista guiada, el estado del agente sabe a qué casilla respondía cada turno', async () => {
    sinLlamadas();
    const amb = env(true);
    const { pedir, id, sesion } = await practicaAbierta(amb);
    await pedir('POST', `/api/caso/${id}/pregunta`, { casilla: 'desviacion.ocurre', plantilla: 'es:desviacion.ocurre', texto: '¿Qué pasó?', editada: false, estado: 'respondida', respuesta: 'Huecos en la agenda.' });
    await pedir('POST', `/api/caso/${id}/pregunta`, { casilla: 'desviacion.contraste', plantilla: 'es:desviacion.contraste', texto: '¿Algo parecido que sí funcione?', editada: false, estado: 'respondida', respuesta: 'Las citas del mismo día se cumplen.' });
    await pedir('POST', `/api/caso/${id}/cerrar-entrevista`);
    const f = (await leerCaso(amb.DB, id, sesion()))!;
    expect(f.estado.casillasPorTurno).toEqual({ 'E1#2': 'desviacion.ocurre', 'E1#4': 'desviacion.contraste' });
  });

  it('la revelación solo existe al terminar el diagnóstico', async () => {
    sinLlamadas();
    const amb = env(true);
    const { pedir, id, sesion } = await practicaAbierta(amb);
    expect((await pedir('GET', `/api/caso/${id}/revelacion`)).status).toBe(409);
    const f = (await leerCaso(amb.DB, id, sesion()))!;
    f.estado.terminado = { motivo: 'presupuesto', detalle: 'prueba' };
    expect(await guardarCaso(amb.DB, sesion(), f)).toBe(true);
    const r = await pedir('GET', `/api/caso/${id}/revelacion`);
    expect(r.status).toBe(200);
    const d = (await r.json()) as { causa: string; comparacion: { veredicto: string } };
    expect(d.causa).toBe(dental.verdad.causa.enunciado);
    expect(d.comparacion.veredicto).toBe('no_encontrada');
  });
});
