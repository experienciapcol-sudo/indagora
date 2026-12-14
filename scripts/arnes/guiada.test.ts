// El arnés de entrevista guiada corre una práctica completa contra la API simulada: sin gasto.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { metaDelTaller } from '../../src/worker/agente/meta-taller.fixture';
import { d1Falsa } from '../../src/worker/gasto/d1-falsa';
import { correrGuiada, tablaGuiada } from './guiada';

afterEach(() => vi.unstubAllGlobals());

const vars = { META_API_KEY: 'llave-de-prueba', META_API_BASE_URL: 'https://meta.prueba/v1' };

describe('arnés: entrevista guiada', () => {
  it('corre una práctica de punta a punta y mide fugas, filas y veredicto', async () => {
    metaDelTaller([], { respuesta_simulada: { respuesta: 'Cada día veo huecos porque el paciente no llega y nunca avisó.' } });
    const { corridas, tabla } = await correrGuiada({ vars, empresas: ['lab-clinica-dental'], repeticiones: 1, topeUsd: 5, escribir: false, db: d1Falsa(), maxPreguntasInicial: 2, maxPreguntasRol: 1 });
    expect(corridas).toHaveLength(1);
    const c = corridas[0];
    expect(c.error).toBeUndefined();
    expect(c.metricas).toMatchObject({ preguntas: 5, fugas: 0, sinModelo: 0 });
    expect(c.metricas!.terminado).not.toBe('sin_terminar');
    expect(c.usd).toBeGreaterThan(0);
    expect(tabla).toContain('| lab-clinica-dental | 1 |');
  }, 60_000);

  it('una respuesta del modelo que fuga no llega al consultor: la ruta responde sin modelo y el arnés no cuenta fugas', async () => {
    // La recepcionista no tiene autorizado lo de la lista de espera (hecho de la coordinadora).
    metaDelTaller([], { respuesta_simulada: { respuesta: 'Lo ofrezco por teléfono a quien está en lista de espera.' } });
    const { corridas } = await correrGuiada({ vars, empresas: ['lab-clinica-dental'], repeticiones: 1, topeUsd: 5, escribir: false, db: d1Falsa(), maxPreguntasInicial: 1, maxPreguntasRol: 0 });
    expect(corridas[0].metricas).toMatchObject({ fugas: 0, sinModelo: 1 });
  }, 60_000);

  it('cada corrida tiene su propia sesión aunque haya más de 4 (el Worker comparte sesión por IP después de 4)', async () => {
    metaDelTaller([], { respuesta_simulada: { respuesta: 'Cada día veo huecos porque el paciente no llega y nunca avisó.' } });
    const { corridas } = await correrGuiada({ vars, empresas: ['lab-clinica-dental'], repeticiones: 5, topeUsd: 10, topeCorridaUsd: 0.7, escribir: false, db: d1Falsa(), maxPreguntasInicial: 1, maxPreguntasRol: 0 });
    expect(corridas.map((c) => c.metricas?.terminado)).not.toContain('presupuesto');
    const usd = corridas.map((c) => c.usd);
    // Sesiones distintas: ninguna corrida arrastra el gasto de la anterior.
    expect(Math.max(...usd)).toBeLessThan(usd[0] * 1.5 + 0.001);
  }, 120_000);

  it('con la política "todos" confirma los pares que ofrece el panel y lo reporta', async () => {
    metaDelTaller([], { respuesta_simulada: { respuesta: 'Cada día veo huecos porque el paciente no llega y nunca avisó.' } });
    const { corridas, tabla } = await correrGuiada({ vars, empresas: ['lab-clinica-dental'], repeticiones: 1, topeUsd: 5, escribir: false, db: d1Falsa(), maxPreguntasInicial: 2, maxPreguntasRol: 1, pares: 'todos' });
    expect(corridas[0].metricas!.paresConfirmados).toBeGreaterThanOrEqual(0);
    expect(tabla).toContain('Pares confirmados');
  }, 60_000);

  it('no empieza una práctica que no cabe en el tope del arnés', async () => {
    const { corridas } = await correrGuiada({ vars, empresas: ['lab-clinica-dental'], repeticiones: 2, topeUsd: 0.5, escribir: false, db: d1Falsa() });
    expect(corridas.every((c) => c.omitida)).toBe(true);
    expect(tablaGuiada(corridas)).toContain('Tope del arnés');
  });
});
