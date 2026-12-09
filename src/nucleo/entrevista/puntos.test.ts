import { describe, expect, it } from 'vitest';
import { VISTA_EJEMPLO } from '../../client/agente/ejemplo';
import { agregarFuente, crearEstado, PRESUPUESTO_CASO, PRESUPUESTO_POR_OMISION } from '../agente/estado';
import { afirmacion } from '../entregables/fixture';
import { ENCUADRE_TALLER, entrevistaHecha } from './fixture';
import { armarFuente, fijarTurnos } from './fuente';
import { debeEnunciar, debeEspecificar } from './puntos';
import { crearEntrevista } from './registro';

const ejemplo = () => structuredClone(VISTA_EJEMPLO.estado);
const lectura = { turnos: [], oraciones: [], rechazos: [], costoUsd: 0, ms: 0, demo: false };

function conEntrevistas() {
  const ent = crearEntrevista(ENCUADRE_TALLER);
  entrevistaHecha(ent, 'E1', 'Dueña', [['desviacion.ocurre', 'Se atrasan.']]);
  entrevistaHecha(ent, 'E2', 'Jefe de taller', [['ishikawa.maquinaria', 'La sierra se recuperó.'], ['es_no_es.que.no_es', 'Las mesas salen a tiempo.']]);
  fijarTurnos(ent, armarFuente(ent, 'E2').turnos);
  return ent;
}

describe('presupuesto y fuentes del caso guiado', () => {
  it('los topes del caso guiado no cambian los del agente', () => {
    expect(PRESUPUESTO_CASO).toEqual({ pasosMax: 30, usdMax: 0.6, diasMax: 3 });
    expect(PRESUPUESTO_POR_OMISION).toEqual({ pasosMax: 20, usdMax: 0.4, diasMax: 3 });
  });

  it('agrega una fuente a un caso abierto y no repite ids', () => {
    const e = crearEstado({ id: 'c', titulo: 't', objetivo: 'o', fuentes: [] });
    const f = { id: 'E1', tipo: 'entrevista' as const, rol: 'Dueña', modalidad: 'transcripcion' as const, titulo: 'Dueña', entrevistador: 'Consultor', texto: 'Consultor: ¿?\nDueña: Sí.' };
    agregarFuente(e, f);
    expect(e.fuentes.map((x) => x.id)).toEqual(['E1']);
    expect(() => agregarFuente(e, f)).toThrow(/E1/);
  });
});

describe('cuándo enunciar la desviación', () => {
  it('sin desviación, o incompleta, sí', () => {
    const e = ejemplo();
    e.desviacion = null;
    expect(debeEnunciar(e)).toBe(true);
    const f = ejemplo();
    f.desviacion = { ...f.desviacion!, esperado: { texto: '', evidencia: [] } };
    expect(debeEnunciar(f)).toBe(true);
  });

  it('con el contraste solo como opinión de la dueña, la ruta sigue abierta: sí', () => {
    const e = ejemplo();
    e.desviacion = { ...e.desviacion!, contraste: { texto: 'Las mesas sí salen', evidencia: ['E1-A06'] } };
    expect(debeEnunciar(e)).toBe(true);
  });

  it('con fecha y contraste corroborados, no', () => {
    expect(debeEnunciar(ejemplo())).toBe(false);
  });
});

describe('cuándo especificar', () => {
  it('nunca al cerrar la entrevista inicial', () => {
    const e = ejemplo();
    e.esNoEs = null;
    expect(debeEspecificar(e, conEntrevistas(), 'E1', true)).toBeNull();
  });

  it('con la especificación completa y una fuente sin preguntas de análisis, no', () => {
    const e = ejemplo();
    const ent = crearEntrevista(ENCUADRE_TALLER);
    entrevistaHecha(ent, 'E1', 'Dueña', [['desviacion.ocurre', 'Se atrasan.']]);
    entrevistaHecha(ent, 'E2', 'Jefe de taller', [['desviacion.esperado', 'A tiempo.']]);
    fijarTurnos(ent, armarFuente(ent, 'E2').turnos);
    expect(debeEspecificar(e, ent, 'E2', false)).toBeNull();
  });

  it('si falta, si está incompleta o si se re-enunció la desviación, sí', () => {
    const ent = conEntrevistas();
    const sin = ejemplo();
    sin.esNoEs = null;
    expect(debeEspecificar(sin, ent, 'E3', false)).toBe('especificar_es_no_es');
    const incompleta = ejemplo();
    incompleta.esNoEs = incompleta.esNoEs!.slice(0, 1);
    expect(debeEspecificar(incompleta, ent, 'E3', false)).toBe('especificar_es_no_es');
    expect(debeEspecificar(ejemplo(), ent, 'E3', true)).toBe('especificar_es_no_es');
  });

  it('si la fuente nueva trae respuestas a preguntas de análisis, sí; en ruta crónica, Weisbord', () => {
    const ent = conEntrevistas();
    const e = ejemplo();
    e.afirmaciones = [...e.afirmaciones, afirmacion({ id: 'E2-A99', rol: 'Jefe de taller', hablante: 'Jefe de taller', turnos: [4] })];
    expect(debeEspecificar(e, ent, 'E2', false)).toBe('especificar_es_no_es');
    e.seleccion = { ...e.seleccion!, ruta: 'cronica' };
    e.weisbord = null;
    expect(debeEspecificar(e, ent, 'E2', false)).toBe('barrer_weisbord');
  });

  it('un documento con afirmaciones también vuelve a especificar', () => {
    const e = ejemplo();
    e.lecturas = { ...e.lecturas, D1: lectura };
    expect(debeEspecificar(e, conEntrevistas(), 'D1', false)).toBe('especificar_es_no_es');
  });
});
