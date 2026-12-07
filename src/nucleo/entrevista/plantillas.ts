// Una plantilla por casilla (Kvale 1996; Flanagan 1954): abierta, una sola idea, sin sugerir la
// respuesta; para hechos, la última vez concreta; para cifras, "más o menos" y un periodo.
import { PLANTILLAS_EN } from './plantillas.en';
import type { IdCasilla, Idioma } from './tipos';

export const PLANTILLAS_ES: Record<IdCasilla, string> = {
  'desviacion.ocurre': 'Cuénteme la última vez que pasó algo con {objeto}: ¿qué pasó exactamente?',
  'desviacion.esperado': '¿Qué debía pasar con {objeto}? ¿Qué se prometió o cuál es el estándar?',
  'desviacion.desdeCuando': '¿Desde cuándo lo nota? ¿Recuerda la primera vez?',
  'desviacion.cuanto': '¿Cuántas veces o cuánto, más o menos, en el último mes?',
  'desviacion.contraste': '¿Hay algo parecido que sí salga bien: otro producto, turno, área o cliente?',
  'es_no_es.que.es': '¿En qué productos o servicios pasa? Cuénteme el último caso.',
  'es_no_es.que.no_es': '¿Hay productos o servicios parecidos donde no pase?',
  'es_no_es.donde.es': '¿En qué parte del proceso se detiene o falla?',
  'es_no_es.donde.no_es': '¿En qué partes del proceso todo sigue a tiempo?',
  'es_no_es.cuando.es': '¿Desde cuándo pasa? ¿Qué fue lo primero que notó?',
  'es_no_es.cuando.no_es': '¿Cómo iban las cosas antes de esa fecha?',
  'es_no_es.cuanto.es': '¿Cuánto tarda o cuántos casos hay ahora, más o menos?',
  'es_no_es.cuanto.no_es': '¿Cuánto tardaba o cuántos casos había antes?',
  'es_no_es.cambio': '¿Qué cambió poco antes de que empezara: personas, proveedores, máquinas, reglas o forma de trabajar?',
  'weisbord.propositos': '¿Para qué existe su área? ¿Todos lo dirían igual?',
  'weisbord.estructura': '¿Cómo se reparte el trabajo entre las áreas? Cuénteme la última vez que algo se atoró entre dos áreas.',
  'weisbord.relaciones': '¿Cómo se resuelven los desacuerdos entre personas o áreas? Cuénteme el último.',
  'weisbord.recompensas': '¿Qué se reconoce o se premia aquí, en la práctica?',
  'weisbord.liderazgo': '¿Quién decide las prioridades y cómo se entera la gente?',
  'weisbord.mecanismos': '¿Qué reuniones, registros o sistemas usan para coordinarse? ¿Cuál ayuda y cuál estorba?',
  'ishikawa.mano_de_obra': '¿Hubo cambios en las personas o en sus turnos en estos meses?',
  'ishikawa.maquinaria': '¿Cómo han funcionado las máquinas y herramientas en estos meses?',
  'ishikawa.materiales': '¿Hubo cambios en materiales o proveedores en estos meses?',
  'ishikawa.metodo': '¿Cambió alguna forma de hacer el trabajo o algún paso del proceso?',
  'ishikawa.medicion': '¿Cómo se mide si {objeto} va bien? ¿Cambió esa forma de medir?',
  'ishikawa.medio_ambiente': '¿Cambió algo en el lugar de trabajo o fuera de la empresa en estos meses?',
  'pareto.conteos': 'De los casos del último mes, ¿cuántos fueron por cada motivo, más o menos?',
  'extra.documentos': '¿Hay algún registro con fechas o cifras de esto?',
  'extra.expectativa': '¿Qué espera de este diagnóstico?',
};

const TABLAS: Record<Idioma, Record<IdCasilla, string>> = { es: PLANTILLAS_ES, en: PLANTILLAS_EN };

// Las espinas de Weisbord del Ishikawa se preguntan igual que las casillas de Weisbord.
export function plantillaDe(casilla: IdCasilla, idioma: Idioma): string | null {
  const t = TABLAS[idioma];
  if (t[casilla]) return t[casilla];
  if (casilla.startsWith('ishikawa.')) return t[`weisbord.${casilla.slice('ishikawa.'.length)}`] ?? null;
  return null;
}

export function textoPregunta(casilla: IdCasilla, idioma: Idioma, vars: { objeto: string }): string {
  const p = plantillaDe(casilla, idioma);
  if (!p) throw new Error(`Sin plantilla para ${idioma}:${casilla}`);
  return p.replaceAll('{objeto}', vars.objeto.trim());
}
