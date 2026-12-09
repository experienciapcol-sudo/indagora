// Palabras simples para la pantalla y el informe, en español y en inglés. El código arma claves;
// aquí viven sus textos. Nunca se dice "verificado": un nivel dice de dónde viene la evidencia.
import type { Nivel } from '../tipos';
import { TEXTOS_NUCLEO } from './claves-nucleo';
import type { ClaveTexto, EstadoHerramienta, IdCasilla, IdHerramienta, Idioma } from './tipos';

export const NOMBRE_HERRAMIENTA: Record<Idioma, Record<IdHerramienta, string>> = {
  es: {
    desviacion: 'Enunciado de la desviación', es_no_es: 'Es / No es', weisbord: 'Seis casillas',
    ishikawa: 'Diagrama de causa y efecto', pareto: 'Pareto', tipos_accion: 'Tipos de acción',
    cinco_porques: 'Cinco porqués', campo_fuerzas: 'Campo de fuerzas', pdsa: 'Plan de verificación (PDSA)',
    smart: 'Indicadores SMART', guia_incidente: 'Guía de entrevista por incidente crítico', informe: 'Informe de devolución',
  },
  en: {
    desviacion: 'Problem statement', es_no_es: 'Is / Is not', weisbord: 'Six boxes',
    ishikawa: 'Cause-and-effect diagram', pareto: 'Pareto', tipos_accion: 'Action types',
    cinco_porques: 'Five whys', campo_fuerzas: 'Force field', pdsa: 'Verification plan (PDSA)',
    smart: 'SMART indicators', guia_incidente: 'Critical incident interview guide', informe: 'Feedback report',
  },
};

const CASILLAS: Record<Idioma, Record<IdCasilla, string>> = {
  es: {
    'desviacion.ocurre': 'Qué ocurre', 'desviacion.esperado': 'Qué se esperaba', 'desviacion.desdeCuando': 'Desde cuándo',
    'desviacion.cuanto': 'Cuánto', 'desviacion.contraste': 'Algo parecido que sí funciona',
    'es_no_es.que.es': 'Qué falla', 'es_no_es.que.no_es': 'Qué parecido no falla',
    'es_no_es.donde.es': 'Dónde falla', 'es_no_es.donde.no_es': 'Dónde no falla',
    'es_no_es.cuando.es': 'Cuándo falla', 'es_no_es.cuando.no_es': 'Cuándo no fallaba',
    'es_no_es.cuanto.es': 'Cuánto falla', 'es_no_es.cuanto.no_es': 'Cuánto fallaba antes', 'es_no_es.cambio': 'Qué cambió',
    'weisbord.propositos': 'Propósitos', 'weisbord.estructura': 'Estructura', 'weisbord.relaciones': 'Relaciones',
    'weisbord.recompensas': 'Recompensas', 'weisbord.liderazgo': 'Liderazgo', 'weisbord.mecanismos': 'Mecanismos útiles',
    'ishikawa.mano_de_obra': 'Personas', 'ishikawa.maquinaria': 'Máquinas', 'ishikawa.materiales': 'Materiales',
    'ishikawa.metodo': 'Método', 'ishikawa.medicion': 'Medición', 'ishikawa.medio_ambiente': 'Entorno',
    'pareto.conteos': 'Casos por motivo',
    'tipos_accion.interina': 'Contener ya', 'tipos_accion.correctiva': 'Eliminar la causa', 'tipos_accion.preventiva': 'Evitar que vuelva',
    'cinco_porques.porque_1': 'Primer porqué', 'cinco_porques.porque_2': 'Segundo porqué', 'cinco_porques.porque_3': 'Tercer porqué',
    'cinco_porques.porque_4': 'Cuarto porqué', 'cinco_porques.porque_5': 'Quinto porqué',
    'campo_fuerzas.impulsan': 'Lo que impulsa el cambio', 'campo_fuerzas.frenan': 'Lo que lo frena',
    'pdsa.planear': 'Planear', 'pdsa.hacer': 'Hacer', 'pdsa.estudiar': 'Estudiar', 'pdsa.actuar': 'Actuar',
    'smart.especifico': 'Específico', 'smart.medible': 'Medible', 'smart.alcanzable': 'Alcanzable', 'smart.relevante': 'Relevante', 'smart.plazo': 'Con plazo',
    'extra.documentos': 'Registros que existen', 'extra.expectativa': 'Qué espera del diagnóstico', 'extra.otra': 'Otra pregunta',
  },
  en: {
    'desviacion.ocurre': 'What happens', 'desviacion.esperado': 'What was expected', 'desviacion.desdeCuando': 'Since when',
    'desviacion.cuanto': 'How much', 'desviacion.contraste': 'Something similar that works',
    'es_no_es.que.es': 'What fails', 'es_no_es.que.no_es': 'What similar does not fail',
    'es_no_es.donde.es': 'Where it fails', 'es_no_es.donde.no_es': 'Where it does not fail',
    'es_no_es.cuando.es': 'When it fails', 'es_no_es.cuando.no_es': 'When it did not fail',
    'es_no_es.cuanto.es': 'How much it fails', 'es_no_es.cuanto.no_es': 'How much it failed before', 'es_no_es.cambio': 'What changed',
    'weisbord.propositos': 'Purposes', 'weisbord.estructura': 'Structure', 'weisbord.relaciones': 'Relationships',
    'weisbord.recompensas': 'Rewards', 'weisbord.liderazgo': 'Leadership', 'weisbord.mecanismos': 'Helpful mechanisms',
    'ishikawa.mano_de_obra': 'People', 'ishikawa.maquinaria': 'Machines', 'ishikawa.materiales': 'Materials',
    'ishikawa.metodo': 'Method', 'ishikawa.medicion': 'Measurement', 'ishikawa.medio_ambiente': 'Environment',
    'pareto.conteos': 'Cases by reason',
    'tipos_accion.interina': 'Contain now', 'tipos_accion.correctiva': 'Remove the cause', 'tipos_accion.preventiva': 'Keep it from coming back',
    'cinco_porques.porque_1': 'First why', 'cinco_porques.porque_2': 'Second why', 'cinco_porques.porque_3': 'Third why',
    'cinco_porques.porque_4': 'Fourth why', 'cinco_porques.porque_5': 'Fifth why',
    'campo_fuerzas.impulsan': 'What drives the change', 'campo_fuerzas.frenan': 'What holds it back',
    'pdsa.planear': 'Plan', 'pdsa.hacer': 'Do', 'pdsa.estudiar': 'Study', 'pdsa.actuar': 'Act',
    'smart.especifico': 'Specific', 'smart.medible': 'Measurable', 'smart.alcanzable': 'Achievable', 'smart.relevante': 'Relevant', 'smart.plazo': 'Time-bound',
    'extra.documentos': 'Existing records', 'extra.expectativa': 'What they expect from the diagnosis', 'extra.otra': 'Other question',
  },
};

export function nombreCasilla(id: IdCasilla, idioma: Idioma): string | null {
  const t = CASILLAS[idioma];
  if (t[id]) return t[id];
  if (id.startsWith('ishikawa.')) return t[`weisbord.${id.slice('ishikawa.'.length)}`] ?? null;
  return null;
}

export const NIVEL_SIMPLE: Record<Idioma, Record<Nivel, string>> = {
  es: { 0: 'Sin explorar', 1: 'Opinión', 2: 'Lo contó una persona con un dato', 3: 'Lo confirmaron dos roles', 4: 'Está en un documento' },
  en: { 0: 'Not explored', 1: 'Opinion', 2: 'One person, with specifics', 3: 'Confirmed by two roles', 4: 'In a document' },
};

export const ESTADO_SIMPLE: Record<Idioma, Record<EstadoHerramienta, string>> = {
  es: { elegida: 'Elegida', candidata: 'Candidata', no_aplica: 'No aplica' },
  en: { elegida: 'Chosen', candidata: 'Candidate', no_aplica: 'Not applicable' },
};

export const RAZONES: Record<Idioma, Record<string, string>> = {
  es: {
    entrada_siempre: 'Es el punto de partida de todo diagnóstico.',
    esnoes_fecha_contraste: 'Hay fecha de inicio y algo parecido que sí funciona, contados con datos ({ids}).',
    esnoes_solo_opinion: 'La fecha de inicio o el contraste solo tienen una opinión ({ids}); falta un dato concreto.',
    esnoes_falta_preguntar: 'Falta saber desde cuándo pasa o qué parecido sí funciona.',
    esnoes_sin_fecha_contraste: 'Con dos roles entrevistados sigue sin haber fecha de inicio o algo parecido que sí funcione.',
    weisbord_ruta_aguda: 'Hay fecha de inicio y contraste: no hace falta revisar toda la organización.',
    weisbord_pendiente: 'Se usará si no aparecen la fecha de inicio y el contraste.',
    weisbord_ruta_cronica: 'Sin fecha de inicio o sin contraste, conviene revisar toda la organización.',
    ishikawa_6m: 'Ordena las causas posibles en seis familias de una operación física.',
    ishikawa_weisbord: 'Ordena las causas posibles con las seis casillas de la organización.',
    ishikawa_pendiente: 'Ordena las causas posibles; las familias se eligen al enunciar la desviación.',
    pareto_conteos: 'Hay cifras de {n} motivos en la misma unidad.',
    pareto_pocos_datos: 'Hay cifras, pero de un solo motivo o en unidades distintas.',
    pareto_sin_cifras: 'Nadie ha dado cifras por motivo todavía.',
    causa_confirmada: 'La causa {causa} está confirmada (N{nivel}).',
    requiere_causa_confirmada: 'Necesita una causa confirmada por dos roles o por un documento.',
    pdsa_causas_por_verificar: 'Hay causas sin confirmar que conviene verificar ({ids}).',
    pdsa_sin_causas: 'No hay causas pendientes de verificar.',
    smart_con_acciones: 'Cada acción del plan necesita un indicador.',
    smart_sin_acciones: 'Todavía no hay acciones que medir.',
    motor_entrevista: 'Decide qué preguntar y a quién.',
    devolucion_final: 'Presenta el diagnóstico al cliente al final.',
    hueco_vacio: 'Nadie lo ha contado todavía.',
    hueco_opinion: 'Solo hay una opinión; falta un caso concreto.',
    hueco_corroborar: 'Lo contó otro rol; si este rol lo confirma, sube de nivel.',
    hueco_mismo_rol: 'Este rol ya lo contó; otro rol podría confirmarlo.',
    punto_leer: 'Se cerró {fuente}: se lee y se compara con las demás fuentes.',
    punto_enunciar: 'La desviación está incompleta o le falta fecha o contraste: se vuelve a enunciar.',
    punto_especificar: 'Hay evidencia nueva para la especificación: se aplica {herramienta}.',
  },
  en: {
    entrada_siempre: 'It is the starting point of every diagnosis.',
    esnoes_fecha_contraste: 'There is a start date and something similar that works, told with specifics ({ids}).',
    esnoes_solo_opinion: 'The start date or the contrast only has an opinion ({ids}); a concrete fact is missing.',
    esnoes_falta_preguntar: 'We still need to know since when it happens or what similar thing works.',
    esnoes_sin_fecha_contraste: 'After two roles, there is still no start date or nothing similar that works.',
    weisbord_ruta_aguda: 'There is a start date and a contrast: no need to review the whole organization.',
    weisbord_pendiente: 'It will be used if the start date and the contrast do not appear.',
    weisbord_ruta_cronica: 'Without a start date or a contrast, it is worth reviewing the whole organization.',
    ishikawa_6m: 'Sorts possible causes into six families of a physical operation.',
    ishikawa_weisbord: 'Sorts possible causes using the six boxes of the organization.',
    ishikawa_pendiente: 'Sorts possible causes; the families are chosen when the problem is stated.',
    pareto_conteos: 'There are figures for {n} reasons in the same unit.',
    pareto_pocos_datos: 'There are figures, but for only one reason or in different units.',
    pareto_sin_cifras: 'Nobody has given figures by reason yet.',
    causa_confirmada: 'Cause {causa} is confirmed (N{nivel}).',
    requiere_causa_confirmada: 'Needs a cause confirmed by two roles or by a document.',
    pdsa_causas_por_verificar: 'Some unconfirmed causes should be verified ({ids}).',
    pdsa_sin_causas: 'No causes are waiting for verification.',
    smart_con_acciones: 'Every action in the plan needs an indicator.',
    smart_sin_acciones: 'There are no actions to measure yet.',
    motor_entrevista: 'Decides what to ask and whom.',
    devolucion_final: 'Presents the diagnosis to the client at the end.',
    hueco_vacio: 'Nobody has told us yet.',
    hueco_opinion: 'There is only an opinion; a concrete case is missing.',
    hueco_corroborar: 'Another role told us; if this role confirms it, the level goes up.',
    hueco_mismo_rol: 'This role already told us; another role could confirm it.',
    punto_leer: '{fuente} was closed: it is read and compared with the other sources.',
    punto_enunciar: 'The deviation is incomplete or lacks a date or a contrast: it is stated again.',
    punto_especificar: 'There is new evidence for the specification: {herramienta} is applied.',
  },
};

// Busca primero en las razones de la entrevista y luego en las claves del núcleo protegido.
export function textoRazon(r: ClaveTexto, idioma: Idioma): string {
  const plantilla = RAZONES[idioma][r.clave] ?? TEXTOS_NUCLEO[idioma][r.clave] ?? r.clave;
  return plantilla.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = r.datos?.[k];
    // Un id de herramienta se muestra con su nombre en el idioma pedido.
    if (k === 'herramienta' && typeof v === 'string' && v in NOMBRE_HERRAMIENTA[idioma]) return NOMBRE_HERRAMIENTA[idioma][v as IdHerramienta];
    return Array.isArray(v) ? v.join(', ') : v === undefined ? '' : String(v);
  });
}
