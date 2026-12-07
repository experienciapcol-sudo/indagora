// Selección progresiva (spec §3.7): durante la entrevista cada herramienta queda elegida,
// candidata o no aplica, con una razón en clave. Al cierre manda seleccionar() de agente/
// seleccion.ts, que no cambia. Ninguna herramienta de intervención se elige sin una causa
// principal en N3 o N4; una causa en N0–N2 solo admite verificación (PDSA).
import type { Casilla, CausaEvaluada, Desviacion } from '../agente/tipos';
import type { MotivoSinPareto, Pareto } from '../entregables/tipos';
import type { NivelCalculado } from '../tipos';
import { IDS_HERRAMIENTA, type ClaveTexto, type EstadoHerramienta, type HerramientaSeleccionada, type IdHerramienta } from './tipos';

export interface EntradaSeleccion {
  desviacion: Desviacion | null;
  niveles: ReadonlyMap<string, NivelCalculado>;
  rolesEntrevistados: number;
  causas: readonly CausaEvaluada[]; // vacío durante la entrevista
  pareto: { pareto: Pareto | null; motivo: MotivoSinPareto | null };
}

type Veredicto = [EstadoHerramienta, ClaveTexto];

const nivelDe = (c: Casilla | undefined, niveles: EntradaSeleccion['niveles']): number =>
  !c || !c.texto.trim() ? 0 : c.evidencia.reduce((m, id) => Math.max(m, niveles.get(id)?.nivel ?? 0), 0);

export function seleccionProgresiva(p: EntradaSeleccion): HerramientaSeleccionada[] {
  const d = p.desviacion;
  const fecha = nivelDe(d?.desdeCuando, p.niveles);
  const contraste = nivelDe(d?.contraste, p.niveles);
  const ids = d ? [...d.desdeCuando.evidencia, ...d.contraste.evidencia] : [];

  // Es/No Es: elegida con fecha y contraste en N2+; no aplica si, con dos roles leídos, falta
  // alguno; candidata mientras tanto.
  const esNoEs: Veredicto =
    fecha >= 2 && contraste >= 2
      ? ['elegida', { clave: 'esnoes_fecha_contraste', datos: { ids } }]
      : p.rolesEntrevistados >= 2 && (fecha === 0 || contraste === 0)
        ? ['no_aplica', { clave: 'esnoes_sin_fecha_contraste' }]
        : fecha >= 1 && contraste >= 1
          ? ['candidata', { clave: 'esnoes_solo_opinion', datos: { ids } }]
          : ['candidata', { clave: 'esnoes_falta_preguntar' }];

  const espejo: Record<EstadoHerramienta, Veredicto> = {
    elegida: ['no_aplica', { clave: 'weisbord_ruta_aguda' }],
    candidata: ['candidata', { clave: 'weisbord_pendiente' }],
    no_aplica: ['elegida', { clave: 'weisbord_ruta_cronica' }],
  };

  const ishikawa: Veredicto = ['elegida', { clave: !d ? 'ishikawa_pendiente' : d.ambito === 'operacion_fisica' ? 'ishikawa_6m' : 'ishikawa_weisbord' }];

  const pareto: Veredicto = p.pareto.pareto
    ? ['elegida', { clave: 'pareto_conteos', datos: { n: p.pareto.pareto.barras.length } }]
    : p.pareto.motivo === 'una_sola_categoria' || p.pareto.motivo === 'unidades_incompatibles'
      ? ['candidata', { clave: 'pareto_pocos_datos' }]
      : ['no_aplica', { clave: 'pareto_sin_cifras' }];

  // Misma condición que la causa principal válida del criterio de paro.
  const principal = p.causas.find((c) => c.principal && c.nivel >= 3 && c.contradicciones.length === 0) ?? null;
  const conCausa: Veredicto = principal
    ? ['elegida', { clave: 'causa_confirmada', datos: { causa: principal.id, nivel: principal.nivel } }]
    : ['no_aplica', { clave: 'requiere_causa_confirmada' }];
  const porVerificar = p.causas.filter((c) => c.id !== principal?.id && c.estado !== 'descartada' && c.nivel <= 2).map((c) => c.id);
  const pdsa: Veredicto = porVerificar.length
    ? ['elegida', { clave: 'pdsa_causas_por_verificar', datos: { ids: porVerificar } }]
    : ['no_aplica', { clave: 'pdsa_sin_causas' }];
  const smart: Veredicto = principal || porVerificar.length ? ['elegida', { clave: 'smart_con_acciones' }] : ['no_aplica', { clave: 'smart_sin_acciones' }];

  const veredicto: Record<IdHerramienta, Veredicto> = {
    desviacion: ['elegida', { clave: 'entrada_siempre' }],
    es_no_es: esNoEs,
    weisbord: espejo[esNoEs[0]],
    ishikawa,
    pareto,
    tipos_accion: conCausa,
    cinco_porques: conCausa,
    campo_fuerzas: conCausa,
    pdsa,
    smart,
    guia_incidente: ['elegida', { clave: 'motor_entrevista' }],
    informe: ['elegida', { clave: 'devolucion_final' }],
  };
  return IDS_HERRAMIENTA.map((h) => ({ herramienta: h, estado: veredicto[h][0], razon: veredicto[h][1] }));
}
