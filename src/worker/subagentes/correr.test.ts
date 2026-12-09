// Los seis subagentes contra una API de Meta simulada: cada respuesta usa ids del enum que manda
// el Worker. Se prueba la orquestación (olas, faltantes, topes) y que lo mostrado pasó el código.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MODELOS_POR_OMISION } from '../../config/models';
import { vistaDe } from '../../nucleo/agente/estado';
import type { VistaAgente } from '../../nucleo/agente/tipos';
import { ENCUADRE_TALLER } from '../../nucleo/casos/taller.guion';
import { afirmacion, vistaTaller, vistaTallerN2 } from '../../nucleo/entregables/fixture';
import type { Bindings } from '../env';
import { d1Falsa } from '../gasto/d1-falsa';
import { correrSubagentes, TECHO_SUBAGENTES_USD } from './correr';
import { RESUMEN } from './resumen';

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
const UUID = '00000000-0000-4000-8000-0000000000aa';

function conOpinion(v: VistaAgente): VistaAgente {
  const e = structuredClone(v.estado);
  e.id = UUID;
  e.afirmaciones.push(afirmacion({ id: 'E1-A02', tipo: 'opinion', cita: 'El taller es flojo', resumen: 'La dueña cree que el taller es flojo', especificidad: [] }));
  return vistaDe(e, v.gasto);
}

const RESPUESTAS: Record<string, unknown> = {
  sub_plan_carriles: {
    acciones: [
      { tipo: 'interina', texto: 'Pedir el herraje con dos semanas de anticipación', responsable: 'Encargada de compras y almacén', plazo: 'esta_semana', esfuerzo: 'bajo', punteros: ['E1-A01'] },
      { tipo: 'correctiva', texto: 'Acordar con el proveedor un plazo de entrega por contrato', responsable: 'Dueña', plazo: 'un_mes', esfuerzo: 'medio', punteros: ['E2-A01'] },
      { tipo: 'preventiva', texto: 'Comparar plazos antes de cambiar de proveedor', responsable: 'Dueña', plazo: 'tres_meses', esfuerzo: 'medio', punteros: ['E1-A01', 'E2-A01'] },
    ],
  },
  sub_cinco_porques: {
    cadena: [
      { pregunta: '¿Por qué tarda el herraje?', respuesta: 'El proveedor nuevo entrega en 9,4 días', punteros: ['E2-A01'] },
      { pregunta: '¿Por qué se eligió ese proveedor?', respuesta: 'Se eligió solo por precio', punteros: ['E1-A02'] },
      { pregunta: '¿Por qué solo por precio?', respuesta: 'No hay criterio de plazo', punteros: [] },
    ],
  },
  sub_campo_fuerzas: {
    fuerzas: [
      { sentido: 'impulsa', texto: 'El plazo es medible en el registro', intensidad: 'alta', punteros: ['E2-A01'] },
      { sentido: 'frena', texto: 'La dueña cree que el problema es el taller', intensidad: 'media', punteros: ['E1-A02'] },
    ],
  },
  sub_indicadores: {
    indicadores: Array.from({ length: 6 }, (_, i) => ({
      nombre: `Plazo de herraje ${i + 1}`, definicion: 'Días entre pedido y entrega', formula: 'días totales / pedidos', unidad: 'días',
      linea_base: '9,4 días', meta: '3 días en tres meses', plazo: 'tres meses', frecuencia: 'semanal', responsable: 'Encargada de compras y almacén', punteros: ['E2-A01'],
    })),
  },
  sub_resumen: { queEncontramos: 'El herraje del proveedor nuevo tarda 9,4 días (C1).', queDescartamos: 'Que falte personal (C2).', queSigue: 'Acordar plazos con el proveedor.' },
  sub_verificacion_pdsa: {
    verificaciones: [
      {
        causa: 'C1', que_revisar: 'Registro de compras', con_quien: 'Encargada de compras', confirma_si: 'Plazos de más de 9 días', descarta_si: 'Plazos de 3 días',
        pasos: ['planear', 'hacer', 'estudiar', 'actuar'].map((fase) => ({ fase, texto: `Paso ${fase}`, responsable: 'Dueña', punteros: ['E1-A01'] })),
      },
    ],
  },
};

function metaSub(sobre: Record<string, unknown | 'invalida'> = {}) {
  const f = vi.fn(async (_url: string, init: RequestInit) => {
    const nombre = JSON.parse(String(init.body)).response_format.json_schema.name as string;
    const datos = nombre in sobre ? sobre[nombre] : RESPUESTAS[nombre];
    const content = datos === 'invalida' ? '{"no":' : JSON.stringify(datos);
    return new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }], usage: { prompt_tokens: 1500, completion_tokens: 400 } }), { status: 200 });
  });
  vi.stubGlobal('fetch', f);
  return f;
}

afterEach(() => vi.unstubAllGlobals());

const correr = (v: VistaAgente, lista?: Parameters<typeof correrSubagentes>[4]) => {
  const amb = env();
  return correrSubagentes({ env: amb, db: amb.DB }, 's1', v, ENCUADRE_TALLER, lista);
};

describe('subagentes de entregables', () => {
  it('el techo es la suma de los topes propios (0.13 USD)', () => {
    expect(TECHO_SUBAGENTES_USD).toBeCloseTo(0.13);
  });

  it('el taller con C1 en N3: tres carriles, porqués con nivel, fuerzas con creencia, indicadores acotados y resumen', async () => {
    const f = metaSub();
    const r = await correr(conOpinion(vistaTaller()));
    expect(r.faltan.filter((x) => x.subagente === 'cinco_porques')).toEqual([]);
    expect(r.version).toBe(2);
    expect(r.plan!.faltan).toEqual([]);
    expect(Object.values(r.plan!.carriles).map((c) => c.length)).toEqual([1, 1, 1]);
    expect(r.porques!.cadena.map((x) => [x.nivel, x.porVerificar])).toEqual([[3, false], [1, true]]);
    expect(r.porques!.cortadaEn).toBe(3);
    // La segunda ola usa la acción correctiva aceptada en la primera.
    expect(r.fuerzas!.cambio).toBe('Acordar con el proveedor un plazo de entrega por contrato');
    expect(r.fuerzas!.fuerzas.map((x) => x.creencia)).toEqual([null, 'Dueña']);
    expect(r.indicadores).toHaveLength(4); // 3 acciones + "cuánto"
    expect(r.indicadores[0].lineaBase).toBe('9,4 días');
    expect(r.resumen?.queEncontramos).toContain('9,4');
    expect(r.faltan).toEqual([{ subagente: 'verificacion_pdsa', motivo: 'no_aplica', detalle: 'No hay causas abiertas que verificar.' }]);
    expect(f).toHaveBeenCalledTimes(5);
    expect(r.costoUsd).toBeGreaterThan(0);
    expect(r.costoUsd).toBeLessThanOrEqual(TECHO_SUBAGENTES_USD);
  });

  it('cada subagente solo ve su entrada: los enums del plan no traen afirmaciones fuera de ella', async () => {
    const f = metaSub();
    await correr(conOpinion(vistaTaller()));
    const cuerpo = f.mock.calls.map(([, i]) => JSON.parse(String((i as RequestInit).body))).find((c) => c.response_format.json_schema.name === 'sub_plan_carriles');
    const texto = JSON.stringify(cuerpo.response_format.json_schema.schema);
    expect(texto).toContain('E2-A01');
    expect(texto).not.toContain('E1-A02'); // la opinión N1 no es evidencia de la causa ni llega a N3
    expect(cuerpo.messages).toHaveLength(2);
  });

  it('con la causa en N2 solo corren la verificación y el resumen', async () => {
    metaSub();
    const r = await correr(conOpinion(vistaTallerN2()));
    expect(r.plan).toBeNull();
    expect(r.verificaciones).toHaveLength(1);
    expect(r.faltan.map((x) => [x.subagente, x.motivo])).toEqual([
      ['plan_carriles', 'no_aplica'], ['cinco_porques', 'no_aplica'], ['campo_fuerzas', 'no_aplica'], ['indicadores', 'no_aplica'],
    ]);
  });

  it('si uno falla, los demás siguen; si el plan falta, las fuerzas usan el enunciado de la causa', async () => {
    metaSub({ sub_plan_carriles: 'invalida' });
    const r = await correr(conOpinion(vistaTaller()));
    expect(r.faltan.find((x) => x.subagente === 'plan_carriles')?.motivo).toBe('error');
    expect(r.fuerzas!.cambio).toBe('El proveedor de herraje tarda más');
    expect(r.indicadores).toHaveLength(1);
    expect(r.resumen).not.toBeNull();
  });

  it('un resumen con certeza que la evidencia no da se rechaza, se dice por qué y su costo cuenta', async () => {
    metaSub({ sub_resumen: { ...(RESPUESTAS.sub_resumen as object), queEncontramos: 'Está comprobado que el proveedor tarda.' } });
    const r = await correr(conOpinion(vistaTaller()), [RESUMEN]);
    expect(r.resumen).toBeNull();
    expect(r.faltan).toMatchObject([{ subagente: 'resumen', motivo: 'rechazado' }]);
    expect(r.rechazos.map((x) => x.motivo)).toEqual(['palabra_de_certeza']);
    expect(r.costoUsd).toBeGreaterThan(0);
  });

  it('al llegar a su tope propio, el subagente no llama a la API y queda en faltan', async () => {
    const f = metaSub();
    const r = await correr(conOpinion(vistaTaller()), [{ ...RESUMEN, topeUsd: 0.000001 }]);
    expect(f).not.toHaveBeenCalled();
    expect(r.faltan).toMatchObject([{ subagente: 'resumen', motivo: 'tope' }]);
  });
});
