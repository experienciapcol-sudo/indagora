// Entrevistas dirigidas por código: aislamiento por hechosAutorizados, fuga, reintento y respaldo.
import type { Dependencias } from '../meta/cliente';
import { ErrorMeta, llamarMeta } from '../meta/cliente';
import { hechosAutorizados, revisarRespuesta, respuestaRespaldo } from '../../nucleo/laboratorio/revelacion';
import { fuentesDeIntercambios, fuenteDocumento, planDeRondas, preguntaDeRonda } from '../../nucleo/laboratorio/entrevistas';
import type { CasoLaboratorio, Intercambio, PersonaSimulada, TipoPregunta, VerdadLaboratorio } from '../../nucleo/laboratorio/tipos';
import type { FuenteEntrada } from '../../nucleo/tipos';
import { promptPersona, salidaRespuestaSimulada } from './prompts';
import { gastoLabSesion } from './almacenLab';
import { TopeAlcanzado } from '../gasto/gasto';

export const SUBTOPE_LAB_USD = 0.05;
// Se revisa en la misma reserva de cada llamada; la lectura previa solo evita llamadas inútiles.
export const SUBTOPE_LAB = { prefijo: 'lab:', usd: SUBTOPE_LAB_USD };

export interface ResultadoSimulacion {
  intercambios: Intercambio[];
  fuentes: FuenteEntrada[];
  gastoLabUsd: number;
  sinPresupuesto: boolean;
}

export interface RespuestaPersona {
  respuesta: string | null; // null: fugó dos veces o no hubo presupuesto
  fuga: boolean;
  sinPresupuesto: boolean;
  costoUsd: number;
}

// Una pregunta a una persona simulada: Contributor con solo sus hechos autorizados, revisión de
// fugas en código y un reintento con aviso. La usan el Laboratorio y la práctica del caso guiado.
export async function responderComoPersona(
  deps: Dependencias,
  sesion: string,
  caso: CasoLaboratorio,
  verdad: VerdadLaboratorio,
  persona: PersonaSimulada,
  tipo: TipoPregunta,
  pregunta: string,
  clave: string,
): Promise<RespuestaPersona> {
  const autorizados = hechosAutorizados(verdad, persona.id, tipo);
  let costoUsd = 0;
  let fugo = false;
  for (let intento = 0; intento < 2; intento++) {
    const r = await llamarMeta(deps, {
      sesion, proposito: 'lab:simular', rol: 'contributor', esfuerzo: 'minimal', maxTokens: 1000, subtope: SUBTOPE_LAB,
      mensajes: [
        { role: 'system', content: 'Responde solo como la persona indicada, con los hechos autorizados.' },
        { role: 'user', content: promptPersona(caso, persona.rol, pregunta, autorizados, intento > 0) },
      ],
      salida: salidaRespuestaSimulada,
      clave: `${clave}:${intento}`,
    }).catch((e: unknown) => {
      if (e instanceof TopeAlcanzado) return null;
      // Una respuesta cortada, inválida o una falla de red cuenta como intento fallido: quien llama
      // responde sin modelo en vez de detener la entrevista. La configuración sí se reporta.
      if (e instanceof ErrorMeta && e.tipo !== 'config') return 'fallida' as const;
      throw e;
    });
    if (r === null) return { respuesta: null, fuga: false, sinPresupuesto: true, costoUsd };
    if (r === 'fallida') continue;
    costoUsd += r.costoUsd;
    if (revisarRespuesta(r.datos.respuesta, autorizados, verdad.hechos, verdad.causa.marcadores).ok) return { respuesta: r.datos.respuesta, fuga: false, sinPresupuesto: false, costoUsd };
    fugo = true;
  }
  return { respuesta: null, fuga: fugo, sinPresupuesto: false, costoUsd };
}

export async function ejecutarSimulacion(deps: Dependencias, sesion: string, caso: CasoLaboratorio, verdad: VerdadLaboratorio): Promise<ResultadoSimulacion> {
  const intercambios: Intercambio[] = [];
  const docs: FuenteEntrada[] = [];
  let gastoLabUsd = await gastoLabSesion(deps.db, sesion);
  let sinPresupuesto = gastoLabUsd >= SUBTOPE_LAB_USD;
  let ordenDoc = 1;

  for (const ronda of planDeRondas(caso)) {
    const n = intercambios.length + 1;
    const pregunta = preguntaDeRonda(caso, ronda.tipo);
    if (ronda.tipo === 'documental') {
      const fuente = fuenteDocumento(caso, verdad, ronda.persona, ordenDoc);
      if (fuente) {
        ordenDoc++;
        docs.push(fuente);
        const doc = caso.documentos.find((d) => d.id === ronda.persona);
        if (doc) doc.disponible = true;
        intercambios.push({ n, persona: ronda.persona, tipoPregunta: 'documental', pregunta, respuesta: `Documento entregado: ${doc?.titulo ?? ronda.persona}.`, hechosRevelados: verdad.hechos.filter((h) => h.dueno === ronda.persona).map((h) => h.id), fuga: false });
      }
      continue;
    }
    const persona = caso.personas.find((x) => x.id === ronda.persona);
    if (!persona) continue;
    if (sinPresupuesto || gastoLabUsd >= SUBTOPE_LAB_USD) {
      sinPresupuesto = true;
      intercambios.push({ n, persona: persona.id, tipoPregunta: ronda.tipo, pregunta, respuesta: respuestaRespaldo(ronda.tipo), hechosRevelados: [], fuga: false });
      continue;
    }
    const autorizados = hechosAutorizados(verdad, persona.id, ronda.tipo);
    const r = await responderComoPersona(deps, sesion, caso, verdad, persona, ronda.tipo, pregunta, `lab:simular:${caso.id}:${persona.id}:${ronda.tipo}:${n}`);
    gastoLabUsd += r.costoUsd;
    if (r.sinPresupuesto) sinPresupuesto = true;
    const { respuesta, fuga } = r;
    if (respuesta === null) {
      intercambios.push({ n, persona: persona.id, tipoPregunta: ronda.tipo, pregunta, respuesta: respuestaRespaldo(ronda.tipo), hechosRevelados: [], fuga });
    } else {
      intercambios.push({ n, persona: persona.id, tipoPregunta: ronda.tipo, pregunta, respuesta, hechosRevelados: autorizados.map((h) => h.id), fuga: false });
    }
  }
  return { intercambios, fuentes: fuentesDeIntercambios(caso, intercambios, docs), gastoLabUsd, sinPresupuesto };
}
