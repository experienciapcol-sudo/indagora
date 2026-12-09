// Métricas de los subagentes de entregables (diseño §8): cada uno se gana su lugar con una cifra.
// Funciones puras: las corridas reales que las llenan son de la Fase 7.
import { TIPOS_ACCION, type EntregablesGuiados } from '../../src/nucleo/entregables/tipos';

export interface MetricasSubagentes {
  carrilesConAccion: number; // 0 a 3: tipos de acción con al menos una acción con evidencia
  accionesPrematuras: number; // acciones de intervención sobre una causa debajo de N3 (debe ser 0)
  eslabonesN3: number; // porqués sostenidos por evidencia N3 o N4
  causaSistemicaEncontrada: boolean | null; // null si el caso no la tiene plantada
  fuerzasConPuntero: { impulsa: number; frena: number };
  resumenRechazado: boolean;
  faltantes: string[]; // subagente:motivo, salvo los que no aplican
}

const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function metricasSubagentes(e: EntregablesGuiados, causaSistemica?: readonly string[]): MetricasSubagentes {
  const acciones = e.plan ? TIPOS_ACCION.flatMap((t) => e.plan!.carriles[t]) : [];
  const respuestas = normalizar((e.porques?.cadena ?? []).map((x) => x.respuesta).join(' '));
  const fuerzas = e.fuerzas?.fuerzas ?? [];
  return {
    carrilesConAccion: e.plan ? TIPOS_ACCION.filter((t) => e.plan!.carriles[t].some((a) => a.punteros.length > 0)).length : 0,
    accionesPrematuras: e.plan && e.plan.nivelAlGenerar < 3 ? acciones.length : 0,
    eslabonesN3: (e.porques?.cadena ?? []).filter((x) => x.nivel >= 3).length,
    causaSistemicaEncontrada: causaSistemica?.length ? causaSistemica.some((p) => new RegExp(p).test(respuestas)) : null,
    fuerzasConPuntero: {
      impulsa: fuerzas.filter((f) => f.sentido === 'impulsa' && f.punteros.length > 0).length,
      frena: fuerzas.filter((f) => f.sentido === 'frena' && f.punteros.length > 0).length,
    },
    resumenRechazado: e.faltan.some((f) => f.subagente === 'resumen' && f.motivo === 'rechazado'),
    faltantes: e.faltan.filter((f) => f.motivo !== 'no_aplica').map((f) => `${f.subagente}:${f.motivo}`),
  };
}
