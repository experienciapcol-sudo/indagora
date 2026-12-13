// El caso guiado por la entrevista de punta a punta, contra D1 en memoria y una API de Meta
// simulada: el consultor entrevista, el código dispara los puntos de control y el decisor
// termina el diagnóstico. El caso del taller debe llegar a C1 en N4.
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../index';
import type { Bindings } from '../env';
import { d1Falsa } from '../gasto/d1-falsa';
import { MODELOS_POR_OMISION } from '../../config/models';
import type { EventoTraza } from '../../nucleo/agente/tipos';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import type { EntregablesGuiados } from '../../nucleo/entregables/tipos';
import { ENCUADRE_TALLER } from '../../nucleo/casos/taller.guion';
import { metaDelTaller } from '../agente/meta-taller.fixture';

const env = (demo = false): Bindings => ({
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

type R = { vista: VistaCaso; nuevos: EventoTraza[] };

function cliente(amb: Bindings) {
  let cookie = '';
  const pedir = async (metodo: 'GET' | 'POST', ruta: string, cuerpo?: unknown) => {
    const r = await app.request(
      ruta,
      { method: metodo, headers: { 'content-type': 'application/json', cookie, 'cf-connecting-ip': '203.0.113.7' }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) },
      amb,
    );
    const nueva = r.headers.get('set-cookie');
    if (nueva) cookie = nueva.split(';')[0];
    return r;
  };
  return { pedir, cookie: () => cookie };
}

const acciones = (ev: EventoTraza[]) => ev.filter((x) => x.tipo === 'decision').map((x) => (x.tipo === 'decision' ? `${x.por ?? 'modelo'}:${x.accion}` : ''));

describe('caso guiado: guion del taller', () => {
  it('entrevistas, documento y diagnóstico: el código dispara los puntos de control y el caso llega a C1 en N4', async () => {
    metaDelTaller([{ accion: 'generar_causas' }, { accion: 'probar_causas' }]);
    const { pedir } = cliente(env());
    let r = (await (await pedir('POST', '/api/caso', { guion: 'taller' })).json()) as R;
    const id = r.vista.agente.estado.id;
    expect(r.vista.agente.estado.presupuesto).toMatchObject({ pasosMax: 30, usdMax: 0.6 });

    const pasos: string[][] = [];
    for (const fuente of ['E1', 'E2', 'E3']) {
      const abierta = await pedir('POST', `/api/caso/${id}/entrevista`, { fuente });
      expect(abierta.status).toBe(200);
      const res = await pedir('POST', `/api/caso/${id}/cerrar-entrevista`);
      expect(res.status).toBe(200);
      r = (await res.json()) as R;
      pasos.push(acciones(r.nuevos));
    }
    const doc = await pedir('POST', `/api/caso/${id}/documento`, { fuente: 'D1' });
    expect(doc.status).toBe(200);
    r = (await doc.json()) as R;
    pasos.push(acciones(r.nuevos));

    expect(pasos[0]).toEqual(['codigo:leer_fuentes', 'codigo:enunciar_desviacion']);
    expect(pasos[1]).toEqual(['codigo:leer_fuentes', 'codigo:enunciar_desviacion', 'codigo:especificar_es_no_es']);
    expect(pasos.every((p) => p[0] === 'codigo:leer_fuentes')).toBe(true);
    expect(r.vista.agente.estado.fuentes.map((f) => f.id)).toEqual(['E1', 'E2', 'E3', 'D1']);
    expect(r.vista.agente.estado.traza.filter((x) => x.tipo === 'rechazo' && x.origen === 'guarda')).toEqual([]);

    // Corroboraciones que el código dejó pendientes: el consultor las confirma.
    for (const clave of new Set(Object.values(r.vista.agente.niveles).flatMap((n) => n.pendientes))) {
      expect((await pedir('POST', `/api/caso/${id}/confirmar`, { clave, confirmada: true })).status).toBe(200);
    }

    for (let i = 0; i < 6 && !r.vista.agente.estado.terminado; i++) {
      const res = await pedir('POST', `/api/caso/${id}/diagnostico/paso`);
      expect(res.status).toBe(200);
      r = (await res.json()) as R;
    }
    const { estado, criterio, causas } = r.vista.agente;
    expect(estado.terminado?.motivo).toBe('criterio');
    expect(criterio).toMatchObject({ cumplido: true, principal: 'C1' });
    expect(causas.find((c) => c.id === 'C1')).toMatchObject({ nivel: 4, estado: 'explica_todo' });
    expect(acciones(estado.traza).filter((a) => a.startsWith('modelo:'))).toEqual(['modelo:generar_causas', 'modelo:probar_causas']);
    expect(r.vista.entrevista.paso).toBe('diagnostico');
    expect(estado.presupuesto.usd).toBeGreaterThan(0);
    expect(estado.presupuesto.usd).toBeLessThanOrEqual(estado.presupuesto.usdMax);

    // Entregables: los subagentes corren al terminar; con la misma huella se devuelve lo guardado.
    const ent = await pedir('POST', `/api/caso/${id}/entregables`);
    expect(ent.status).toBe(200);
    const { entregables } = (await ent.json()) as { entregables: EntregablesGuiados };
    expect(entregables).toMatchObject({ version: 2, agenteId: id, plan: { causa: 'C1' }, resumen: { queSigue: 'Acordar plazos con el proveedor.' } });
    expect(Object.values(entregables.plan!.carriles).every((x) => x.length === 1)).toBe(true);
    const llamadas = vi.mocked(fetch).mock.calls.length;
    const otra = (await (await pedir('POST', `/api/caso/${id}/entregables`)).json()) as { entregables: EntregablesGuiados };
    expect(otra.entregables.generadoEn).toBe(entregables.generadoEn);
    expect(vi.mocked(fetch).mock.calls.length).toBe(llamadas);
    expect(await (await pedir('GET', `/api/caso/${id}/entregables`)).json()).toMatchObject({ desactualizado: false });
  }, 30_000); // corre el caso completo y los subagentes

  it('en DEMO_MODE sin corrida grabada no llama a la API y lo avisa', async () => {
    const f = metaDelTaller();
    const { pedir } = cliente(env(true));
    const r0 = (await (await pedir('POST', '/api/caso', { guion: 'taller' })).json()) as R;
    const id = r0.vista.agente.estado.id;
    await pedir('POST', `/api/caso/${id}/entrevista`, { fuente: 'E1' });
    const r = (await (await pedir('POST', `/api/caso/${id}/cerrar-entrevista`)).json()) as R;
    expect(f).not.toHaveBeenCalled();
    expect(r.vista.agente.estado.terminado).toMatchObject({ motivo: 'error', detalle: expect.stringMatching(/no hay una corrida grabada/) });
    expect(r.vista.agente.estado.presupuesto.usd).toBe(0);
  });

  it('en el guion las preguntas no se escriben a mano', async () => {
    metaDelTaller();
    const { pedir } = cliente(env());
    const id = ((await (await pedir('POST', '/api/caso', { guion: 'taller' })).json()) as R).vista.agente.estado.id;
    await pedir('POST', `/api/caso/${id}/entrevista`, { fuente: 'E1' });
    const r = await pedir('POST', `/api/caso/${id}/pregunta`, { casilla: 'desviacion.ocurre', plantilla: 'es:desviacion.ocurre', texto: '¿Qué pasa?', editada: false, estado: 'respondida', respuesta: 'Nada' });
    expect(r.status).toBe(409);
  });
});

describe('caso guiado: entrevista propia', () => {
  it('propone la pregunta, registra la respuesta y al cerrar arma la fuente con el consultor y el rol', async () => {
    const f = metaDelTaller();
    const { pedir } = cliente(env());
    const id = ((await (await pedir('POST', '/api/caso', { encuadre: ENCUADRE_TALLER })).json()) as R).vista.agente.estado.id;
    await pedir('POST', `/api/caso/${id}/entrevista`, { rol: 'Dueña del taller' });
    const sig = (await (await pedir('GET', `/api/caso/${id}/siguiente?idioma=en`)).json()) as { siguiente: VistaCaso['siguiente'] };
    expect(sig.siguiente).toMatchObject({ casilla: 'desviacion.ocurre', plantilla: 'en:desviacion.ocurre' });

    const p = await pedir('POST', `/api/caso/${id}/pregunta`, {
      casilla: 'desviacion.ocurre',
      plantilla: 'es:desviacion.ocurre',
      texto: '¿Qué está pasando con las entregas?',
      editada: false,
      estado: 'respondida',
      respuesta: 'Desde marzo los closets salen dos semanas tarde.',
    });
    expect(p.status).toBe(200);
    const r = (await (await pedir('POST', `/api/caso/${id}/cerrar-entrevista`)).json()) as R;
    const fuente = r.vista.agente.estado.fuentes[0];
    expect(fuente).toMatchObject({ id: 'E1', tipo: 'entrevista', rol: 'Dueña del taller', entrevistador: 'Consultor' });
    expect(fuente.texto).toBe('Consultor: ¿Qué está pasando con las entregas?\nDueña del taller: Desde marzo los closets salen dos semanas tarde.');
    expect(r.vista.entrevista.preguntas[0].turnoRespuesta).toBe(2);
    expect(acciones(r.nuevos)[0]).toBe('codigo:leer_fuentes');
    expect(f).toHaveBeenCalled();
  });

  it('valida cada petición y no deja ver el caso desde otra sesión', async () => {
    metaDelTaller();
    const amb = env();
    const { pedir } = cliente(amb);
    expect((await pedir('POST', '/api/caso', { encuadre: { ...ENCUADRE_TALLER, objeto: '' } })).status).toBe(400);
    const id = ((await (await pedir('POST', '/api/caso', { encuadre: ENCUADRE_TALLER })).json()) as R).vista.agente.estado.id;

    expect((await pedir('POST', `/api/caso/${id}/cerrar-entrevista`)).status).toBe(400); // no hay entrevista abierta
    await pedir('POST', `/api/caso/${id}/entrevista`, { rol: 'Dueña' });
    expect((await pedir('POST', `/api/caso/${id}/cerrar-entrevista`)).status).toBe(400); // sin respuestas
    const pregunta = { casilla: 'desviacion.ocurre', plantilla: 'es:desviacion.ocurre', texto: '¿Qué pasa?', editada: false };
    expect((await pedir('POST', `/api/caso/${id}/pregunta`, { ...pregunta, estado: 'respondida' })).status).toBe(400); // sin respuesta
    expect((await pedir('POST', `/api/caso/${id}/pregunta`, { ...pregunta, casilla: 'inventada.x', estado: 'saltada' })).status).toBe(400);
    expect((await pedir('POST', `/api/caso/${id}/diagnostico/paso`)).status).toBe(409); // entrevista abierta
    expect((await pedir('POST', `/api/caso/${id}/entregables`)).status).toBe(409); // el diagnóstico no termina
    expect((await pedir('GET', `/api/caso/${id}/entregables`)).status).toBe(404);
    expect((await pedir('POST', `/api/caso/${id}/documento`, { titulo: 'Registro', texto: 'Algo' })).status).toBe(409);

    const ajeno = cliente(amb);
    expect((await ajeno.pedir('GET', `/api/caso/${id}`)).status).toBe(404);
    expect((await ajeno.pedir('POST', `/api/caso/${id}/entrevista`, { rol: 'Otro' })).status).toBe(404);

    // Un caso de /api/agente no es un caso guiado.
    const agente = await pedir('POST', '/api/agente', { caso: 'taller' });
    const idAgente = ((await agente.json()) as { estado: { id: string } }).estado.id;
    expect((await pedir('GET', `/api/caso/${idAgente}`)).status).toBe(404);
  });
});

describe('bucle del diagnóstico: rechazos seguidos', () => {
  it('tres movimientos seguidos rechazados por las guardas terminan el caso en espera, sin gastar más pasos', async () => {
    metaDelTaller(Array.from({ length: 10 }, () => ({ accion: 'probar_causas' })));
    const { pedir } = cliente(env());
    const r = (await (await pedir('POST', '/api/caso', { guion: 'taller' })).json()) as R;
    const id = r.vista.agente.estado.id;
    await pedir('POST', `/api/caso/${id}/entrevista`, { fuente: 'E1' });
    await pedir('POST', `/api/caso/${id}/cerrar-entrevista`);
    let v: VistaCaso = r.vista;
    for (let i = 0; i < 3; i++) {
      expect(v.agente.estado.terminado).toBeNull();
      v = ((await (await pedir('POST', `/api/caso/${id}/diagnostico/paso`, {})).json()) as R).vista;
    }
    expect(v.agente.estado.terminado?.motivo).toBe('espera');
    expect(v.agente.estado.terminado?.detalle).toContain('3 movimientos seguidos');
    expect(v.agente.estado.traza.filter((ev) => ev.tipo === 'rechazo' && ev.origen === 'guarda').length).toBeGreaterThanOrEqual(3);
  });
});
