// Guardas: el código revisa cada movimiento que propone el modelo antes de ejecutarlo.
// Fase previa cumplida, herramienta elegida por la regla, nivel suficiente para la acción,
// sin repetir y dentro del presupuesto. Una causa con N0 a N2 solo admite verificación.
import type { ClaveTexto } from '../tipos';
import { criterioDeParo, desviacionIncompleta, especificacionIncompleta, esperaDelConsultor, filasDePrueba } from './criterio';
import { firmaDe, leidas, nivelesDe } from './estado';
import { elegida } from './seleccion';
import type { CausaEvaluada, Decision, EstadoAgente, MotivoGuarda } from './tipos';

// `detalle` es la oración que leen el decisor y la traza; `clave` y `datos`, lo mismo para traducir.
export type Veredicto = { ok: true } | { ok: false; motivo: MotivoGuarda; detalle: string; clave: string; datos?: ClaveTexto['datos'] };

const no = (motivo: MotivoGuarda, detalle: string, clave: string, datos?: ClaveTexto['datos']): Veredicto =>
  datos ? { ok: false, motivo, detalle, clave, datos } : { ok: false, motivo, detalle, clave };
const SI: Veredicto = { ok: true };

export function revisarDecision(e: EstadoAgente, d: Decision, causas: readonly CausaEvaluada[]): Veredicto {
  // Una acción ya hecha solo se repite si desde entonces se leyó una fuente nueva.
  const firma = firmaDe(d);
  const previa = e.hechas.filter((h) => h.firma === firma).at(-1);
  const repetida = !!previa && previa.leidas === leidas(e);
  // Si el resultado anterior dejó incompleta su parte del criterio, se permite un reintento
  // con las mismas fuentes; sin esto el agente quedaba sin ninguna acción admisible.
  const reintento = e.hechas.filter((h) => h.firma === firma && h.leidas === leidas(e)).length < 2;
  const causa = d.causa ? causas.find((c) => c.id === d.causa) : undefined;

  switch (d.accion) {
    case 'leer_fuentes': {
      if (d.fuentes.length === 0) return no('parametro_invalido', 'No indicó qué fuentes leer', 'guarda.sin_fuentes');
      const ajenas = d.fuentes.filter((id) => !e.fuentes.some((f) => f.id === id));
      if (ajenas.length) return no('parametro_invalido', `No existen: ${ajenas.join(', ')}`, 'guarda.fuentes_inexistentes', { ids: ajenas });
      const ya = d.fuentes.filter((id) => e.lecturas[id]);
      if (ya.length) return no('repetida', `Ya se leyeron: ${ya.join(', ')}`, 'guarda.fuentes_ya_leidas', { ids: ya });
      return SI;
    }
    case 'enunciar_desviacion':
      if (leidas(e) === 0) return no('fase_previa', 'Antes de enunciar la desviación hay que leer al menos una fuente', 'guarda.leer_antes_de_enunciar');
      return repetida && !(reintento && desviacionIncompleta(e))
        ? no('repetida', 'La desviación ya está enunciada y no hay fuentes nuevas desde entonces', 'guarda.desviacion_repetida')
        : SI;
    case 'especificar_es_no_es':
    case 'barrer_weisbord': {
      if (!e.desviacion) return no('fase_previa', 'Primero se enuncia la desviación: de ella sale la regla de selección', 'guarda.desviacion_antes_de_seleccion');
      const h = d.accion === 'especificar_es_no_es' ? 'es_no_es' : 'weisbord';
      const r = e.seleccion?.herramientas.find((x) => x.herramienta === h);
      if (!elegida(e.seleccion, h)) return no('herramienta_no_elegida', `La regla de selección no eligió esta herramienta: ${r?.razon ?? 'sin regla'}`, 'guarda.herramienta_no_elegida', { herramienta: h });
      return repetida && !(reintento && especificacionIncompleta(e))
        ? no('repetida', 'Ya se aplicó y no hay fuentes nuevas desde entonces', 'guarda.especificacion_repetida', { herramienta: h })
        : SI;
    }
    case 'generar_causas': {
      const cronica = e.seleccion?.ruta === 'cronica';
      if (!e.desviacion) return no('fase_previa', 'Primero se enuncia la desviación', 'guarda.falta_desviacion');
      if (!cronica && !e.esNoEs?.length) return no('fase_previa', 'En la ruta aguda las causas salen de las distinciones y cambios del Es/No Es: falta especificarlo', 'guarda.causas_sin_esnoes');
      if (cronica && !e.weisbord?.length) return no('fase_previa', 'En la ruta crónica las causas salen del barrido de Weisbord: falta hacerlo', 'guarda.causas_sin_weisbord');
      return repetida ? no('repetida', 'Ya se generaron causas y no hay fuentes nuevas desde entonces', 'guarda.causas_repetidas') : SI;
    }
    case 'probar_causas':
      if (e.causas.length === 0) return no('fase_previa', 'No hay causas que probar', 'guarda.sin_causas');
      if (filasDePrueba(e).length === 0) return no('fase_previa', 'No hay filas contra las cuales probar las causas', 'guarda.sin_filas');
      if (causas.every((c) => c.estado !== 'sin_probar') && repetida) return no('repetida', 'Las causas ya están probadas y no hay fuentes nuevas desde entonces', 'guarda.causas_ya_probadas');
      return SI;
    case 'disenar_verificacion':
      if (!causa) {
        return d.causa
          ? no('parametro_invalido', `${d.causa} no es una causa del caso`, 'guarda.causa_inexistente', { causa: d.causa })
          : no('parametro_invalido', 'No indicó qué causa verificar', 'guarda.causa_no_indicada');
      }
      if (causa.estado === 'sin_probar') return no('fase_previa', `${causa.id} aún no se prueba contra la especificación`, 'guarda.causa_sin_probar', { causa: causa.id });
      if (causa.estado === 'descartada') {
        return no('parametro_invalido', `${causa.id} ya quedó descartada por la prueba (${causa.descartadaPor.join(', ')})`, 'guarda.causa_descartada', { causa: causa.id, ids: causa.descartadaPor });
      }
      return causa.verificacion ? no('repetida', `${causa.id} ya tiene verificación diseñada`, 'guarda.verificacion_repetida', { causa: causa.id }) : SI;
    case 'proponer_intervencion':
      if (!causa) {
        return d.causa
          ? no('parametro_invalido', `${d.causa} no es una causa del caso`, 'guarda.causa_inexistente', { causa: d.causa })
          : no('parametro_invalido', 'No indicó para qué causa', 'guarda.causa_no_indicada');
      }
      if (causa.estado === 'descartada') {
        return no(
          'nivel_insuficiente',
          `${causa.id} quedó descartada por la prueba de causas (${causa.descartadaPor.join(', ')}): no se interviene sobre una causa que la evidencia no sostiene`,
          'guarda.intervenir_descartada',
          { causa: causa.id, ids: causa.descartadaPor },
        );
      }
      if (causa.estado !== 'explica_todo') {
        return no('fase_previa', `${causa.id} no ha demostrado explicar todas las filas (estado: ${causa.estado})`, 'guarda.no_explica_todo', { causa: causa.id, estado: causa.estado });
      }
      if (causa.nivel < 3) {
        return no(
          'nivel_insuficiente',
          `${causa.id} tiene N${causa.nivel}: con N0 a N2 solo se admiten acciones de verificación; intervenir pide N3 o N4`,
          'guarda.nivel_insuficiente',
          { causa: causa.id, nivel: causa.nivel },
        );
      }
      if (causa.contradicciones.length) {
        return no('nivel_insuficiente', `${causa.id} tiene contradicciones sin resolver: ${causa.contradicciones.join(', ')}`, 'guarda.contradicciones', { causa: causa.id, ids: causa.contradicciones });
      }
      return causa.intervencion ? no('repetida', `${causa.id} ya tiene intervención propuesta`, 'guarda.intervencion_repetida', { causa: causa.id }) : SI;
    case 'solicitar_documento':
      if (!d.documento.trim()) return no('parametro_invalido', 'No dijo qué documento pedir', 'guarda.documento_vacio');
      if (e.presupuesto.dias >= e.presupuesto.diasMax) return no('presupuesto', `Se agotaron los ${e.presupuesto.diasMax} días de campo`, 'guarda.dias_agotados', { dias: e.presupuesto.diasMax });
      return previa ? no('repetida', 'Ese documento ya se pidió', 'guarda.documento_repetido') : SI;
    case 'detenerse': {
      // Se acepta con el criterio cumplido, o como entrega parcial si solo falta lo que el consultor puede dar.
      const c = criterioDeParo(e, causas);
      // También cuando ninguna otra acción de análisis es admisible: seguir solo gastaría pasos.
      if (c.cumplido || esperaDelConsultor(e, causas, nivelesDe(e), c).length > 0 || sinSalida(e, causas)) return SI;
      // Lo que falta se traduce con c.faltantesClave.
      return no('criterio_no_cumplido', `Aún falta: ${c.faltantes.join('; ')}`, 'guarda.criterio_no_cumplido');
    }
  }
}

// Ninguna acción de análisis pasa la guarda con las fuentes actuales. Pedir otro documento no
// cuenta: solo el consultor puede aportarlo, y para eso está la entrega parcial.
export function sinSalida(e: EstadoAgente, causas: readonly CausaEvaluada[]): boolean {
  const d = (accion: Decision['accion'], extra: Partial<Decision> = {}): Decision => ({ accion, fuentes: [], causa: null, documento: '', justificacion: '', punteros: [], ...extra });
  const sinLeer = e.fuentes.map((f) => f.id).filter((id) => !e.lecturas[id]);
  const candidatas: Decision[] = [
    ...(sinLeer.length ? [d('leer_fuentes', { fuentes: sinLeer })] : []),
    d('enunciar_desviacion'), d('especificar_es_no_es'), d('barrer_weisbord'), d('generar_causas'), d('probar_causas'),
    ...causas.flatMap((c) => [d('disenar_verificacion', { causa: c.id }), d('proponer_intervencion', { causa: c.id })]),
  ];
  return candidatas.every((x) => !revisarDecision(e, x, causas).ok);
}
