import { describe, expect, it } from 'vitest';
import { CASO_TALLER } from '../casos/taller';
import { GUION_TALLER } from '../casos/taller.guion';
import { segmentar } from '../segmentar';
import { CATALOGO, casillasDe } from './catalogo';
import { ENCUADRE_TALLER } from './fixture';
import { etiquetasPorTurno } from './fuente';
import { cargarGuion } from './guion';
import { abrirEntrevista, cerrarEntrevista, crearEntrevista } from './registro';

const conocidas = new Set([
  ...CATALOGO.flatMap((h) => h.casillas.map((c) => c.id)),
  ...casillasDe('ishikawa', 'weisbord').map((c) => c.id),
  'extra.documentos', 'extra.expectativa', 'extra.otra',
]);

describe('guion del taller', () => {
  it('tiene una casilla conocida por cada pregunta original de las tres entrevistas', () => {
    for (const f of CASO_TALLER.fuentes.filter((x) => x.tipo === 'entrevista')) {
      const preguntas = segmentar(f).turnos.filter((t) => t.esEntrevistador).length;
      expect(GUION_TALLER[f.id], f.id).toHaveLength(preguntas);
      for (const c of GUION_TALLER[f.id]) expect(conocidas.has(c), c).toBe(true);
    }
  });

  it('carga cada pregunta con su respuesta original y el turno real de la respuesta', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    const e2 = CASO_TALLER.fuentes.find((f) => f.id === 'E2')!;
    abrirEntrevista(ent, { fuente: 'E2', rol: e2.rol });
    cargarGuion(ent, e2, GUION_TALLER.E2);
    cerrarEntrevista(ent);
    expect(ent.preguntas).toHaveLength(13);
    expect(ent.preguntas.every((q) => q.estado === 'respondida' && q.origen === 'grabada')).toBe(true);
    const q = ent.preguntas.find((x) => x.texto.includes('qué parte del proceso'))!;
    expect(q).toMatchObject({ casilla: 'es_no_es.donde.es', turnoRespuesta: 6 });
    expect(q.respuesta).toContain('herraje');
    expect(etiquetasPorTurno(ent).get('E2#6')).toBe('es_no_es.donde.es');
  });

  it('un guion que no coincide con la transcripción es un error', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    const e1 = CASO_TALLER.fuentes[0];
    abrirEntrevista(ent, { fuente: 'E1', rol: e1.rol });
    expect(() => cargarGuion(ent, e1, ['desviacion.ocurre'])).toThrow(/11/);
  });
});
