// Orquestación de los subagentes de entregables: dos olas en paralelo (la segunda usa el plan de la
// primera). Si uno falla, no aplica o llega a su tope, los demás siguen y el entregable dice cuál
// faltó y por qué. Lo que hace solo el código (Pareto, guía) se agrega sin costo.
import { huellaDeEstado } from '../../nucleo/entregables/generar';
import { generarGuia } from '../../nucleo/entregables/guia';
import { calcularPareto } from '../../nucleo/entregables/pareto';
import type { VistaAgente } from '../../nucleo/agente/tipos';
import type { Encuadre } from '../../nucleo/entrevista/tipos';
import type { EntregablesGuiados, FaltaSubagente, NombreSubagente, RechazoEntregable } from '../../nucleo/entregables/tipos';
import { esCasoPreparado } from '../analista/analista';
import { TopeAlcanzado } from '../gasto/gasto';
import { sha256Hex } from '../hash';
import { ErrorMeta, llamarMeta, type Dependencias, type Mensaje } from '../meta/cliente';
import { INSTRUCCIONES_SUBAGENTES, type ContextoSub, type SubagenteCualquiera } from './contrato';
import { FUERZAS } from './fuerzas';
import { INDICADORES } from './indicadores';
import { PLAN } from './plan';
import { PORQUES } from './porques';
import { RESUMEN } from './resumen';
import { VERIFICACION } from './verificacion';

export const SUBAGENTES: readonly SubagenteCualquiera[] = [PLAN, PORQUES, VERIFICACION, RESUMEN, FUERZAS, INDICADORES];

// El techo de los entregables es la suma de los topes propios.
export const TECHO_SUBAGENTES_USD = SUBAGENTES.reduce((s, x) => s + x.topeUsd, 0);

const UUID = /^[0-9a-f-]{36}$/;

// `falta` sin `aceptado`, o al revés. Un subagente rechazado sí cuenta su costo: la llamada se pagó.
interface Resultado {
  nombre: NombreSubagente;
  aceptado: unknown;
  falta: FaltaSubagente | null;
  rechazos: RechazoEntregable[];
  costoUsd: number;
  demo: boolean;
}

async function correrUno(deps: Dependencias, sesion: string, x: ContextoSub, s: SubagenteCualquiera): Promise<Resultado> {
  const falta = (motivo: FaltaSubagente['motivo'], detalle: string, extra: Partial<Resultado> = {}): Resultado => ({
    nombre: s.nombre, aceptado: null, falta: { subagente: s.nombre, motivo, detalle }, rechazos: [], costoUsd: 0, demo: false, ...extra,
  });
  if (!s.aplica(x)) return falta('no_aplica', s.motivoNoAplica);
  const entrada = s.esquemaEntrada.safeParse(s.entrada(x));
  if (!entrada.success) return falta('no_aplica', `Entrada incompleta para ${s.nombre}: ${entrada.error.issues[0]?.message ?? 'inválida'}`);
  const salida = s.salida(entrada.data);
  const mensajes: Mensaje[] = [
    { role: 'system', content: INSTRUCCIONES_SUBAGENTES },
    { role: 'user', content: s.tarea(entrada.data) },
  ];
  const caso = x.vista.estado.id;
  const prefijo = UUID.test(caso) ? `sub_${s.nombre}:${caso}:` : `sub_${s.nombre}:`;
  const clave = `sub:${s.nombre}:${await sha256Hex(JSON.stringify({ v: s.version, esquema: salida.jsonSchema, esfuerzo: s.esfuerzo, mensajes }))}`;
  try {
    const r = await llamarMeta(deps, {
      sesion,
      proposito: `${prefijo}llamada`,
      rol: 'agente',
      esfuerzo: s.esfuerzo,
      maxTokens: s.maxTokens,
      mensajes,
      salida,
      subtope: { prefijo, usd: s.topeUsd },
      promptCacheKey: 'indagora-subagentes',
      clave,
      // Solo los casos preparados (ficticios) se graban; se publican si el caso terminó por el criterio.
      grabar: x.vista.estado.fuentes.every(esCasoPreparado) && { caso },
    });
    const v = s.verificar(x, entrada.data, r.datos);
    if (v.aceptado === null) {
      return falta('rechazado', v.rechazos[0]?.detalle ?? 'La revisión del código no aceptó la salida.', { rechazos: v.rechazos, costoUsd: r.costoUsd, demo: r.demo });
    }
    return { nombre: s.nombre, aceptado: v.aceptado, falta: null, rechazos: v.rechazos, costoUsd: r.costoUsd, demo: r.demo };
  } catch (err) {
    if (err instanceof TopeAlcanzado) return falta('tope', `${err.message} (${s.topeUsd} USD para ${s.nombre}).`);
    if (err instanceof ErrorMeta && err.tipo === 'demo') return falta('demo', 'Modo demostración: no hay una corrida grabada para esta parte.');
    if (!(err instanceof ErrorMeta)) console.error(JSON.stringify({ evento: 'error_subagente', subagente: s.nombre, mensaje: err instanceof Error ? err.message : String(err) }));
    return falta('error', err instanceof ErrorMeta ? err.message : 'Error interno del subagente.');
  }
}

export async function correrSubagentes(deps: Dependencias, sesion: string, vista: VistaAgente, encuadre: Encuadre, lista: readonly SubagenteCualquiera[] = SUBAGENTES): Promise<EntregablesGuiados> {
  const x: ContextoSub = { vista, encuadre, previos: {} };
  const resultados: Resultado[] = [];
  for (const ola of [1, 2] as const) {
    const deLaOla = lista.filter((s) => s.ola === ola);
    const r = await Promise.allSettled(deLaOla.map((s) => correrUno(deps, sesion, x, s)));
    r.forEach((p, i) =>
      resultados.push(
        p.status === 'fulfilled'
          ? p.value
          : { nombre: deLaOla[i].nombre, aceptado: null, falta: { subagente: deLaOla[i].nombre, motivo: 'error', detalle: 'Error interno del subagente.' }, rechazos: [], costoUsd: 0, demo: false },
      ),
    );
    if (ola === 1) {
      const plan = resultados.find((y) => y.nombre === 'plan_carriles');
      x.previos.plan = (plan?.aceptado ?? null) as ContextoSub['previos']['plan'];
    }
  }

  const de = <T>(n: NombreSubagente): T | null => (resultados.find((z) => z.nombre === n)?.aceptado ?? null) as T | null;
  const rechazos = resultados.flatMap((y) => y.rechazos);
  const { pareto, motivo } = calcularPareto(vista.estado.afirmaciones, new Map(Object.entries(vista.niveles)));
  return {
    version: 2,
    agenteId: vista.estado.id,
    huellaEstado: huellaDeEstado(vista),
    generadoEn: new Date().toISOString(),
    costoUsd: resultados.reduce((s, y) => s + y.costoUsd, 0),
    demo: resultados.some((y) => y.demo),
    plan: de('plan_carriles'),
    porques: de('cinco_porques'),
    fuerzas: de('campo_fuerzas'),
    verificaciones: de('verificacion_pdsa') ?? [],
    indicadores: de('indicadores') ?? [],
    resumen: de('resumen'),
    pareto,
    motivoSinPareto: motivo,
    guia: generarGuia(vista),
    faltan: resultados.flatMap((y) => (y.falta ? [y.falta] : [])),
    rechazos,
  };
}
