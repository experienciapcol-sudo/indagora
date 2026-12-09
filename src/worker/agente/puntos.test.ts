// El bucle dirigido y los puntos de control contra una API de Meta simulada: el código elige la
// acción, las guardas la revisan igual que a las del modelo y el presupuesto se cuenta igual.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MODELOS_POR_OMISION } from '../../config/models';
import { crearEstado, PRESUPUESTO_CASO } from '../../nucleo/agente/estado';
import type { Decision, EstadoAgente } from '../../nucleo/agente/tipos';
import { CASO_TALLER } from '../../nucleo/casos/taller';
import { GUION_TALLER } from '../../nucleo/casos/taller.guion';
import { ENCUADRE_TALLER } from '../../nucleo/entrevista/fixture';
import { cargarGuion } from '../../nucleo/entrevista/guion';
import { abrirEntrevista, cerrarEntrevista, crearEntrevista } from '../../nucleo/entrevista/registro';
import { textoRazon } from '../../nucleo/entrevista/simple';
import type { Bindings } from '../env';
import { d1Falsa } from '../gasto/d1-falsa';
import { darPasoDirigido } from './bucle';
import { cerrarConPuntoDeControl } from './puntos';
import { metaDelTaller } from './meta-taller.fixture';

const env = (): Bindings => ({
  DB: d1Falsa(),
  META_API_KEY: 'llave-de-prueba',
  META_API_BASE_URL: 'https://meta.prueba/v1',
  MODEL_AGENT: MODELOS_POR_OMISION.agente,
  MODEL_AGENT_CONTRIBUTOR: MODELOS_POR_OMISION.contributor,
  MODEL_TRANSCRIBE: MODELOS_POR_OMISION.transcripcion,
  DEMO_MODE: 'false',
  TOPE_SESION_USD: '5',
  TOPE_GLOBAL_USD: '50',
});

afterEach(() => vi.unstubAllGlobals());

const d = (accion: Decision['accion'], fuentes: string[] = []): Decision => ({ accion, fuentes, causa: null, documento: '', justificacion: 'Punto de control', punteros: [] });
const caso = (): EstadoAgente => {
  const e = crearEstado({ id: '00000000-0000-4000-8000-000000000001', titulo: CASO_TALLER.titulo, objetivo: CASO_TALLER.objetivo, fuentes: [] });
  e.presupuesto = { ...e.presupuesto, ...PRESUPUESTO_CASO };
  return e;
};

describe('darPasoDirigido', () => {
  it('anota la decisión como del código, con su razón, y no llama al decisor', async () => {
    const f = metaDelTaller();
    const amb = env();
    const e = caso();
    e.fuentes.push(CASO_TALLER.fuentes[0]);
    const nuevos = await darPasoDirigido({ env: amb, db: amb.DB }, 's1', e, d('leer_fuentes', ['E1']), { clave: 'punto_leer', datos: { fuente: 'E1' } });
    expect(nuevos[0]).toMatchObject({ tipo: 'decision', accion: 'leer_fuentes', por: 'codigo', razonClave: { clave: 'punto_leer' } });
    expect(nuevos.at(-1)).toMatchObject({ tipo: 'resultado', accion: 'leer_fuentes' });
    const esquemas = f.mock.calls.map(([, init]) => JSON.parse(String((init as RequestInit).body)).response_format.json_schema.name);
    expect(esquemas).not.toContain('decision');
    expect(e.presupuesto.pasos).toBe(1);
  });

  it('una acción fuera de orden se rechaza con su clave, igual que si la propusiera el modelo', async () => {
    metaDelTaller();
    const amb = env();
    const e = caso();
    const nuevos = await darPasoDirigido({ env: amb, db: amb.DB }, 's1', e, d('especificar_es_no_es'), { clave: 'punto_especificar' });
    const rechazo = nuevos.find((x) => x.tipo === 'rechazo');
    expect(rechazo).toMatchObject({ origen: 'guarda', motivo: 'fase_previa', clave: expect.stringMatching(/^guarda\./) });
  });

  it('con el presupuesto agotado termina sin llamar a la API', async () => {
    const f = metaDelTaller();
    const amb = env();
    const e = caso();
    e.fuentes.push(CASO_TALLER.fuentes[0]);
    e.presupuesto.pasos = e.presupuesto.pasosMax;
    const nuevos = await darPasoDirigido({ env: amb, db: amb.DB }, 's1', e, d('leer_fuentes', ['E1']), { clave: 'punto_leer' });
    expect(nuevos).toMatchObject([{ tipo: 'fin', motivo: 'presupuesto' }]);
    expect(f).not.toHaveBeenCalled();
  });
});

describe('punto de control al cerrar una entrevista', () => {
  it('tras la entrevista inicial lee y enuncia; tras la segunda, re-enuncia y especifica Es/No Es', async () => {
    metaDelTaller();
    const amb = env();
    const deps = { env: amb, db: amb.DB };
    const e = caso();
    const ent = crearEntrevista(ENCUADRE_TALLER);
    for (const id of ['E1', 'E2']) {
      const f = CASO_TALLER.fuentes.find((x) => x.id === id)!;
      abrirEntrevista(ent, { fuente: id, rol: f.rol });
      cargarGuion(ent, f, GUION_TALLER[id]);
      cerrarEntrevista(ent);
      e.fuentes.push(f);
      const nuevos = await cerrarConPuntoDeControl(deps, 's1', e, ent, id);
      const acciones = nuevos.filter((x) => x.tipo === 'decision').map((x) => (x.tipo === 'decision' ? x.accion : ''));
      if (id === 'E1') expect(acciones).toEqual(['leer_fuentes', 'enunciar_desviacion']);
      else expect(acciones).toEqual(['leer_fuentes', 'enunciar_desviacion', 'especificar_es_no_es']);
      expect(nuevos.filter((x) => x.tipo === 'rechazo' && x.origen === 'guarda')).toEqual([]);
    }
    expect(e.esNoEs?.length).toBeGreaterThan(0);
    const ultima = e.traza.filter((x) => x.tipo === 'decision').at(-1)!;
    expect(ultima.tipo === 'decision' && ultima.razonClave && textoRazon(ultima.razonClave, 'en')).toBe('There is new evidence for the specification: Is / Is not is applied.');
  });
});
