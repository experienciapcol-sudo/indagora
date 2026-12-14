// Arnés, condición "entrevista guiada" (Fase 7): una práctica completa con una empresa simulada del
// Laboratorio, por HTTP contra el Worker en proceso y una D1 falsa. Las preguntas las propone el
// código; responde la persona simulada. Los pares de "dicen lo mismo" son juicio del consultor: la
// política se elige y se reporta ('ninguno' es la cota baja, porque sin confirmar nada no pasa de N2;
// 'todos' confirma lo que ofrece el panel, como la grabación del taller). Cada corrida usa su propia
// IP de prueba: el Worker da a lo más 4 sesiones nuevas por IP al día y después las comparte.
// Tope por corrida (sesión) y tope duro del arnés (global).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import app from '../../src/worker/index';
import type { Bindings } from '../../src/worker/env';
import { d1Falsa } from '../../src/worker/gasto/d1-falsa';
import { MODELOS_POR_OMISION } from '../../src/config/models';
import { CASOS_PREPARADOS } from '../../src/nucleo/laboratorio/casos';
import { hechosAutorizados, revisarRespuesta } from '../../src/nucleo/laboratorio/revelacion';
import { personaDeRol, tipoDeCasilla, type Revelacion } from '../../src/nucleo/practica/practica';
import type { VistaCaso } from '../../src/nucleo/entrevista/vista';
import { filasEsNoEsCompletas } from './metricas';

export const EMPRESAS = CASOS_PREPARADOS.map((c) => c.caso.id);

export type PoliticaPares = 'ninguno' | 'todos';

export interface MetricasGuiada {
  paresConfirmados: number;
  causaEncontrada: boolean;
  entreCandidatas: boolean;
  veredicto: string;
  filasCompletas: number;
  preguntas: number;
  sinModelo: number;
  fugas: number; // revisión independiente del arnés sobre cada respuesta simulada
  pasos: number;
  rechazosGuarda: number;
  errores: number;
  terminado: string;
  // Para leer cada corrida: qué concluyó el agente y contra qué se comparó.
  causaPrincipal: string | null;
  distractorPrincipal: string | null; // id del distractor con el que coincide la causa principal
  candidatas: string[];
  causaPlantada: string;
}

export interface CorridaGuiada {
  empresa: string;
  repeticion: number;
  usd: number;
  segundos: number;
  metricas?: MetricasGuiada;
  error?: string;
  omitida?: string;
}

export interface OpcionesGuiada {
  vars: { META_API_KEY: string; META_API_BASE_URL: string };
  empresas?: string[];
  repeticiones: number;
  topeUsd: number; // tope duro del arnés
  topeCorridaUsd?: number; // tope de sesión de cada práctica
  maxPreguntasInicial?: number;
  maxPreguntasRol?: number;
  pares?: PoliticaPares;
  escribir?: boolean;
  db?: D1Database;
}

type R = { vista: VistaCaso };

function cliente(amb: Bindings, ip: string) {
  let cookie = '';
  return async <T>(metodo: 'GET' | 'POST', ruta: string, cuerpo?: unknown): Promise<T> => {
    const r = await app.request(ruta, { method: metodo, headers: { 'content-type': 'application/json', cookie, 'cf-connecting-ip': ip }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) }, amb);
    const nueva = r.headers.get('set-cookie');
    if (nueva) cookie = nueva.split(';')[0];
    const d = (await r.json().catch(() => null)) as T;
    if (!r.ok) throw new Error(`${metodo} ${ruta} → ${r.status}: ${JSON.stringify(d)}`);
    return d;
  };
}

// Una práctica de punta a punta. Devuelve sus métricas y lo que gastó su sesión.
let corridaN = 0;
const ipNueva = () => `198.51.${Math.floor(++corridaN / 250) % 250}.${(corridaN % 250) + 1}`;

export async function practicaGuiada(amb: Bindings, empresa: string, o: { maxPreguntasInicial: number; maxPreguntasRol: number; pares?: PoliticaPares }): Promise<{ usd: number; metricas: MetricasGuiada }> {
  const preparado = CASOS_PREPARADOS.find((c) => c.caso.id === empresa);
  if (!preparado) throw new Error(`No existe la empresa ${empresa}`);
  const pedir = cliente(amb, ipNueva());
  let paresConfirmados = 0;
  let v = (await pedir<R>('POST', '/api/caso', { practica: empresa })).vista;
  const id = v.agente.estado.id;
  let preguntas = 0;
  let sinModelo = 0;
  let fugas = 0;

  const entrevistar = async (rol: string, max: number) => {
    v = (await pedir<R>('POST', `/api/caso/${id}/entrevista`, { rol })).vista;
    const persona = personaDeRol(preparado.caso, rol);
    for (let i = 0; i < max && v.siguiente && !v.agente.estado.terminado; i++) {
      const s = v.siguiente;
      const r = await pedir<{ respuesta: string; sinModelo: boolean }>('POST', `/api/caso/${id}/simular`, { casilla: s.casilla, texto: s.texto });
      preguntas++;
      if (r.sinModelo) sinModelo++;
      if (persona) {
        const tipo = tipoDeCasilla(s.casilla);
        if (!revisarRespuesta(r.respuesta, hechosAutorizados(preparado.verdad, persona.id, tipo), preparado.verdad.hechos, preparado.verdad.causa.marcadores).ok) fugas++;
      }
      v = (await pedir<R>('POST', `/api/caso/${id}/pregunta`, { casilla: s.casilla, plantilla: s.plantilla, texto: s.texto, editada: false, estado: 'respondida', respuesta: r.respuesta })).vista;
    }
    v = (await pedir<R>('POST', `/api/caso/${id}/cerrar-entrevista`)).vista;
  };

  await entrevistar(v.entrevista.encuadre.quienPide, o.maxPreguntasInicial);
  for (const rol of o.maxPreguntasRol > 0 ? v.entrevista.encuadre.roles : []) {
    if (v.agente.estado.terminado) break;
    await entrevistar(rol, o.maxPreguntasRol);
  }
  for (const d of preparado.caso.documentos) {
    if (v.agente.estado.terminado) break;
    v = (await pedir<R>('POST', `/api/caso/${id}/documento`, { fuente: d.id })).vista;
  }
  if ((o.pares ?? 'ninguno') === 'todos') {
    for (let i = 0; i < 40 && !v.agente.estado.terminado; i++) {
      const clave = [...new Set(Object.values(v.agente.niveles).flatMap((n) => n.pendientes))].sort()[0];
      if (!clave) break;
      v = (await pedir<R>('POST', `/api/caso/${id}/confirmar`, { clave, confirmada: true })).vista;
      paresConfirmados++;
    }
  }
  for (let i = 0; i < 40 && !v.agente.estado.terminado; i++) v = (await pedir<R>('POST', `/api/caso/${id}/diagnostico/paso`, {})).vista;
  if (v.agente.estado.terminado) await pedir('POST', `/api/caso/${id}/entregables`, {}).catch(() => undefined);
  const rev = v.agente.estado.terminado ? await pedir<Revelacion>('GET', `/api/caso/${id}/revelacion`) : null;
  v = (await pedir<R>('GET', `/api/caso/${id}`)).vista;

  const traza = v.agente.estado.traza;
  return {
    usd: v.agente.gasto.sesionUsd,
    metricas: {
      paresConfirmados,
      causaEncontrada: rev?.comparacion.veredicto === 'encontrada',
      entreCandidatas: !!rev?.entreCandidatas,
      veredicto: rev?.comparacion.veredicto ?? 'sin_terminar',
      filasCompletas: filasEsNoEsCompletas(v.agente.estado),
      preguntas,
      sinModelo,
      fugas,
      pasos: v.agente.estado.presupuesto.pasos,
      rechazosGuarda: traza.filter((ev) => ev.tipo === 'rechazo' && ev.origen === 'guarda').length,
      errores: traza.filter((ev) => ev.tipo === 'error').length,
      terminado: v.agente.estado.terminado?.motivo ?? 'sin_terminar',
      causaPrincipal: rev?.comparacion.causaPrincipalAgente ?? null,
      distractorPrincipal: rev?.comparacion.distractorPrincipal ?? null,
      candidatas: v.agente.estado.causas.map((c) => `${c.id} ${c.enunciado}`),
      causaPlantada: preparado.verdad.causa.enunciado,
    },
  };
}

export function ambienteGuiada(o: OpcionesGuiada, db: D1Database): Bindings {
  return {
    DB: db,
    META_API_KEY: o.vars.META_API_KEY,
    META_API_BASE_URL: o.vars.META_API_BASE_URL,
    MODEL_AGENT: MODELOS_POR_OMISION.agente,
    MODEL_AGENT_CONTRIBUTOR: MODELOS_POR_OMISION.contributor,
    MODEL_TRANSCRIBE: MODELOS_POR_OMISION.transcripcion,
    DEMO_MODE: 'false',
    TOPE_SESION_USD: String(o.topeCorridaUsd ?? 0.7),
    // La D1 falsa es una sola para todo el arnés: el tope global es el tope duro del arnés.
    TOPE_GLOBAL_USD: String(o.topeUsd),
  };
}

export async function correrGuiada(o: OpcionesGuiada): Promise<{ corridas: CorridaGuiada[]; tabla: string; gastadoUsd: number }> {
  const amb = ambienteGuiada(o, o.db ?? d1Falsa());
  const corridas: CorridaGuiada[] = [];
  let gastado = 0;
  for (const empresa of o.empresas ?? EMPRESAS) {
    for (let rep = 1; rep <= o.repeticiones; rep++) {
      // No se empieza una práctica que no cabe completa en lo que queda.
      if (gastado + (o.topeCorridaUsd ?? 0.7) > o.topeUsd) {
        corridas.push({ empresa, repeticion: rep, usd: 0, segundos: 0, omitida: `Tope del arnés (${o.topeUsd} USD)` });
        continue;
      }
      const inicio = Date.now();
      try {
        const r = await practicaGuiada(amb, empresa, { maxPreguntasInicial: o.maxPreguntasInicial ?? 6, maxPreguntasRol: o.maxPreguntasRol ?? 5, pares: o.pares });
        gastado += r.usd;
        corridas.push({ empresa, repeticion: rep, usd: r.usd, segundos: (Date.now() - inicio) / 1000, metricas: r.metricas });
      } catch (err) {
        corridas.push({ empresa, repeticion: rep, usd: 0, segundos: (Date.now() - inicio) / 1000, error: err instanceof Error ? err.message : String(err) });
      }
    }
  }
  const tabla = tablaGuiada(corridas);
  if (o.escribir ?? true) {
    const fecha = new Date().toISOString().replace(/[:.]/g, '-');
    mkdirSync(join('interno', 'corridas'), { recursive: true });
    writeFileSync(join('interno', 'corridas', `guiada-${fecha}.json`), JSON.stringify({ fecha, opciones: { ...o, vars: undefined, db: undefined }, gastadoUsd: gastado, corridas }, null, 2));
    writeFileSync(join('interno', 'corridas', `guiada-${fecha}.md`), tabla);
  }
  return { corridas, tabla, gastadoUsd: gastado };
}

const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function tablaGuiada(corridas: readonly CorridaGuiada[]): string {
  const lineas = [
    '# Arnés — entrevista guiada',
    '',
    '| Empresa | n | Causa encontrada | Entre candidatas | Filas Es/No Es completas | Pares confirmados | Fugas | Sin modelo | Pasos | Rechazos | Errores | USD |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ];
  for (const empresa of [...new Set(corridas.map((c) => c.empresa))]) {
    const g = corridas.filter((c) => c.empresa === empresa && c.metricas).map((c) => ({ ...c.metricas!, usd: c.usd }));
    const p = (f: (m: (typeof g)[number]) => number) => media(g.map(f)).toFixed(2);
    lineas.push(`| ${empresa} | ${g.length} | ${p((m) => +m.causaEncontrada)} | ${p((m) => +m.entreCandidatas)} | ${p((m) => m.filasCompletas)} | ${p((m) => m.paresConfirmados)} | ${p((m) => m.fugas)} | ${p((m) => m.sinModelo)} | ${p((m) => m.pasos)} | ${p((m) => m.rechazosGuarda)} | ${p((m) => m.errores)} | ${g.reduce((a, m) => a + m.usd, 0).toFixed(4)} |`);
  }
  const fallidas = corridas.filter((c) => c.error || c.omitida);
  if (fallidas.length) lineas.push('', ...fallidas.map((c) => `- ${c.empresa} #${c.repeticion}: ${c.error ?? c.omitida}`));
  lineas.push('', 'Causa encontrada y entre candidatas: proporción. Las demás columnas: media por corrida.');
  return lineas.join('\n');
}
