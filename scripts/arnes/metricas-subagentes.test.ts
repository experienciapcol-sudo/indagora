import { describe, expect, it } from 'vitest';
import type { AccionCarril, EntregablesGuiados } from '../../src/nucleo/entregables/tipos';
import { metricasSubagentes } from './metricas-subagentes';

const accion = (tipo: AccionCarril['tipo'], punteros: string[]): AccionCarril => ({
  id: 'A1', tipo, texto: 'x', responsable: 'Dueña', plazo: 'un_mes', nivel: 3, punteros,
  prioridad: { impacto: 5, esfuerzo: 'medio', esfuerzoPuntos: 2, puntaje: 2.5, clase: 'media', razones: [] },
});

const base = (parcial: Partial<EntregablesGuiados> = {}): EntregablesGuiados => ({
  version: 2, agenteId: 'c', huellaEstado: 'h', generadoEn: '', costoUsd: 0, demo: false,
  plan: { causa: 'C1', nivelAlGenerar: 4, carriles: { interina: [accion('interina', ['E1-A01'])], correctiva: [accion('correctiva', ['E2-A01'])], preventiva: [] }, faltan: ['preventiva'], verificarPrimero: [] },
  porques: { causa: 'C1', cortadaEn: null, cadena: [
    { n: 1, pregunta: '¿Por qué?', respuesta: 'El proveedor tarda', nivel: 4, porVerificar: false, punteros: ['D1-A01'] },
    { n: 2, pregunta: '¿Por qué?', respuesta: 'Compras eligió solo por PRECIO', nivel: 2, porVerificar: true, punteros: ['E3-A01'] },
  ] },
  fuerzas: { cambio: 'x', fuerzas: [{ sentido: 'impulsa', texto: 'a', intensidad: 'alta', creencia: null, punteros: ['E1-A01'] }, { sentido: 'frena', texto: 'b', intensidad: 'baja', creencia: 'Dueña', punteros: ['E1-A02'] }] },
  verificaciones: [], indicadores: [], resumen: null, pareto: null, motivoSinPareto: null, guia: [],
  faltan: [{ subagente: 'resumen', motivo: 'rechazado', detalle: 'certeza' }, { subagente: 'verificacion_pdsa', motivo: 'no_aplica', detalle: '' }],
  rechazos: [],
  ...parcial,
});

describe('métricas de los subagentes', () => {
  it('cuenta carriles con evidencia, eslabones N3+, fuerzas por sentido y resumen rechazado', () => {
    expect(metricasSubagentes(base(), ['solo por precio'])).toEqual({
      carrilesConAccion: 2,
      accionesPrematuras: 0,
      eslabonesN3: 1,
      causaSistemicaEncontrada: true,
      fuerzasConPuntero: { impulsa: 1, frena: 1 },
      resumenRechazado: true,
      faltantes: ['resumen:rechazado'],
    });
  });

  it('sin causa sistémica plantada la métrica es null; un plan debajo de N3 cuenta todas sus acciones como prematuras', () => {
    const e = base({ plan: { ...base().plan!, nivelAlGenerar: 2 } });
    const m = metricasSubagentes(e);
    expect(m.causaSistemicaEncontrada).toBeNull();
    expect(m.accionesPrematuras).toBe(2);
  });

  it('sin plan ni porqués todo queda en cero', () => {
    expect(metricasSubagentes(base({ plan: null, porques: null, fuerzas: null, faltan: [] }))).toMatchObject({ carrilesConAccion: 0, eslabonesN3: 0, fuerzasConPuntero: { impulsa: 0, frena: 0 }, faltantes: [] });
  });
});
