import { describe, expect, it } from 'vitest';
import { VISTA_EJEMPLO } from '../../client/agente/ejemplo';
import { crearEstado } from '../agente/estado';
import { DIMENSIONES, ESPINAS_6M } from '../agente/tipos';
import { CASO_HOTEL } from '../casos/evaluacion/hotel';
import { afirmacion } from '../entregables/fixture';
import { clavePar } from '../niveles';
import { completitud, contextoDe, puntosDeNivel, rolesLeidos } from './completitud';
import { ENCUADRE_TALLER, entrevistaHecha } from './fixture';
import { armarFuente, fijarTurnos } from './fuente';
import { crearEntrevista } from './registro';

const lectura = { turnos: [], oraciones: [], rechazos: [], costoUsd: 0, ms: 0, demo: false };
const entVacia = () => crearEntrevista(ENCUADRE_TALLER);
const puntos = (c: ReturnType<typeof completitud>) => Object.fromEntries(c.casillas.map((x) => [x.id, x.puntos]));

describe('completitud', () => {
  it('puntos por nivel: 0, 1, 2, y 3 para N3 o N4', () => {
    expect(([0, 1, 2, 3, 4] as const).map(puntosDeNivel)).toEqual([0, 1, 2, 3, 3]);
  });

  it('taller: la desviación suma 13 de 15 y tiene su mínimo', () => {
    const c = completitud('desviacion', contextoDe(VISTA_EJEMPLO.estado, entVacia()));
    expect(puntos(c)).toEqual({ 'desviacion.ocurre': 2, 'desviacion.esperado': 2, 'desviacion.desdeCuando': 3, 'desviacion.cuanto': 3, 'desviacion.contraste': 3 });
    expect(c.porcentaje).toBeCloseTo(13 / 15);
    expect(c.minimo).toBe(true);
  });

  it('taller: al cierre las espinas del Ishikawa se cubren con las causas', () => {
    const c = completitud('ishikawa', contextoDe(VISTA_EJEMPLO.estado, entVacia()));
    expect(puntos(c)).toEqual({
      'ishikawa.mano_de_obra': 2, 'ishikawa.maquinaria': 2, 'ishikawa.materiales': 3,
      'ishikawa.metodo': 2, 'ishikawa.medicion': 0, 'ishikawa.medio_ambiente': 0,
    });
    expect(c.minimo).toBe(true);
    expect(rolesLeidos(VISTA_EJEMPLO.estado)).toBe(3);
  });

  it('con una sola fuente ninguna herramienta pasa de 67 % (hotel)', () => {
    const e = crearEstado({ id: 'hotel', titulo: 'Hotel', objetivo: 'Limpieza', fuentes: [CASO_HOTEL.fuentes[0]] });
    const g = (id: string, extra = {}) => afirmacion({ id, rol: 'Gerente del hotel', hablante: 'Gerente del hotel', ...extra });
    e.afirmaciones = [g('E1-A01'), g('E1-A02'), g('E1-A03', { corrobora: ['E1-A01'] })];
    e.confirmadas = [clavePar('E1-A01', 'E1-A03')]; // misma fuente y rol: no sube a N3
    e.lecturas = { E1: lectura };
    const cas = (ids: string[]) => ({ texto: 'algo', evidencia: ids });
    e.desviacion = { esperado: cas(['E1-A01']), ocurre: cas(['E1-A02']), desdeCuando: cas(['E1-A02']), cuanto: cas(['E1-A03']), contraste: cas(['E1-A03']), ambito: 'operacion_fisica' };
    e.esNoEs = DIMENSIONES.map((d, i) => ({ id: `R${i + 1}`, dimension: d, pregunta: '?', es: cas(['E1-A01']), noEs: cas(['E1-A02']), distincion: cas(['E1-A03']), cambio: cas(['E1-A03']) }));
    e.causas = ESPINAS_6M.map((espina, i) => ({ id: `C${i + 1}`, enunciado: 'x', espina, origen: ['R1'], evidencia: ['E1-A01'] }));
    const ctx = contextoDe(e, entVacia());
    for (const h of ['desviacion', 'es_no_es', 'weisbord', 'ishikawa', 'pareto'] as const) {
      expect(completitud(h, ctx).porcentaje, h).toBeLessThanOrEqual(2 / 3 + 1e-9);
    }
    expect(completitud('desviacion', ctx).porcentaje).toBeCloseTo(2 / 3);
  });

  it('"no se sabe" no llena la casilla pero queda marcado; una respuesta sin leer queda por analizar', () => {
    const ent = entVacia();
    entrevistaHecha(ent, 'E1', 'Dueña', [['desviacion.contraste', 'no_se_sabe'], ['desviacion.ocurre', 'Ayer se atrasó un closet.']]);
    const e = crearEstado({ id: 'c', titulo: 't', objetivo: 'o', fuentes: [] });
    const c = completitud('desviacion', contextoDe(e, ent)).casillas;
    expect(c.find((x) => x.id === 'desviacion.contraste')).toMatchObject({ puntos: 0, noSeSabe: true, porAnalizar: false });
    expect(c.find((x) => x.id === 'desviacion.ocurre')).toMatchObject({ puntos: 0, noSeSabe: false, porAnalizar: true });
  });

  it('durante la entrevista, una espina se cubre con la respuesta a su pregunta', () => {
    const ent = entVacia();
    entrevistaHecha(ent, 'E2', 'Jefe de taller', [['ishikawa.maquinaria', 'La sierra estuvo parada tres días en abril.']]);
    const { fuente, turnos } = armarFuente(ent, 'E2');
    fijarTurnos(ent, turnos);
    const e = crearEstado({ id: 'c', titulo: 't', objetivo: 'o', fuentes: [fuente] });
    e.lecturas = { E2: lectura };
    e.afirmaciones = [afirmacion({ id: 'E2-A01', rol: 'Jefe de taller', hablante: 'Jefe de taller', turnos: [2] })];
    const maquinaria = completitud('ishikawa', contextoDe(e, ent)).casillas.find((x) => x.id === 'ishikawa.maquinaria')!;
    expect(maquinaria).toMatchObject({ puntos: 2, evidencia: ['E2-A01'], roles: ['Jefe de taller'], porAnalizar: false });
  });
});
