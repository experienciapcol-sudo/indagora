import { describe, expect, it } from 'vitest';
import { segmentar } from '../segmentar';
import { ENCUADRE_TALLER, entrevistaHecha } from './fixture';
import { armarFuente, etiquetasPorTurno, fijarTurnos, senalesDeRespuesta } from './fuente';
import { crearEntrevista } from './registro';

function entrevistaCompras() {
  const ent = crearEntrevista(ENCUADRE_TALLER);
  entrevistaHecha(ent, 'E3', 'Encargada de compras y almacén', [
    ['es_no_es.cambio', 'Desde febrero se lo compramos a Brevánez.'],
    ['desviacion.cuanto', 'saltada'],
    ['ishikawa.materiales', 'Brevánez se tarda entre ocho y doce días.\nLo manda desde otro estado.'],
    ['pareto.conteos', 'no_se_sabe'],
  ]);
  return ent;
}

describe('armado de la fuente', () => {
  it('un turno por pregunta y uno por respuesta, solo con las respondidas', () => {
    const { fuente, turnos } = armarFuente(entrevistaCompras(), 'E3');
    expect(fuente).toMatchObject({ id: 'E3', tipo: 'entrevista', rol: 'Encargada de compras y almacén', entrevistador: 'Consultor' });
    expect(fuente.texto.split('\n')).toHaveLength(4);
    expect(Object.values(turnos)).toEqual([2, 4]);

    const s = segmentar(fuente);
    expect(s.turnos).toHaveLength(4);
    const respuesta = s.oraciones.filter((o) => o.turno === 4);
    expect(respuesta.map((o) => o.texto)).toEqual(['Brevánez se tarda entre ocho y doce días.', 'Lo manda desde otro estado.']);
    expect(respuesta.every((o) => o.hablante === 'Encargada de compras' && !o.esEntrevistador)).toBe(true);
    expect(s.oraciones.filter((o) => o.turno === 1).every((o) => o.esEntrevistador)).toBe(true);
  });

  it('una respuesta con "Algo: texto" no abre un hablante nuevo', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    entrevistaHecha(ent, 'E2', 'Jefe de taller', [['desviacion.ocurre', 'Mire: el herraje llega tarde.']]);
    const s = segmentar(armarFuente(ent, 'E2').fuente);
    expect(s.turnos.map((t) => t.hablante)).toEqual(['Consultor', 'Jefe de taller']);
  });

  it('fijarTurnos liga cada turno de respuesta con la casilla de su pregunta', () => {
    const ent = entrevistaCompras();
    fijarTurnos(ent, armarFuente(ent, 'E3').turnos);
    expect(ent.preguntas.map((q) => q.turnoRespuesta)).toEqual([2, null, 4, null]);
    expect([...etiquetasPorTurno(ent)]).toEqual([['E3#2', 'es_no_es.cambio'], ['E3#4', 'ishikawa.materiales']]);
  });

  it('una fuente sin entrevista registrada es un error', () => {
    expect(() => armarFuente(crearEntrevista(ENCUADRE_TALLER), 'E9')).toThrow(/E9/);
  });

  it('señala datos concretos antes del análisis, sin calcular nivel', () => {
    expect(senalesDeRespuesta('Desde marzo, unas 11 veces al mes.').length).toBeGreaterThan(0);
    expect(senalesDeRespuesta('No sé, la verdad.')).toEqual([]);
  });
});
