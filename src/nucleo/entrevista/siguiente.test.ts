import { describe, expect, it } from 'vitest';
import { VISTA_EJEMPLO } from '../../client/agente/ejemplo';
import { crearEstado } from '../agente/estado';
import { contextoDe, rolesLeidos, type ContextoEntrevista } from './completitud';
import { ENCUADRE_TALLER, entrevistaHecha } from './fixture';
import { abrirEntrevista, crearEntrevista, registrarPregunta, resolverPregunta } from './registro';
import { seleccionProgresiva } from './seleccion';
import { huecos, siguienteHueco, siguienteInicial, sugerencias } from './siguiente';
import { RAZONES } from './simple';

const seleccionDe = (ctx: ContextoEntrevista) =>
  seleccionProgresiva({ desviacion: ctx.estado.desviacion, niveles: ctx.niveles, rolesEntrevistados: rolesLeidos(ctx.estado), causas: [], pareto: ctx.pareto });
const estadoVacio = () => crearEstado({ id: 'c', titulo: 't', objetivo: 'o', fuentes: [] });

describe('entrevista inicial', () => {
  it('propone las ocho preguntas en orden y salta lo ya resuelto', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    expect(siguienteInicial(ent)).toBeNull();
    abrirEntrevista(ent, { fuente: 'E1', rol: 'Dueña' });
    expect(siguienteInicial(ent)).toBe('desviacion.ocurre');
    const q = registrarPregunta(ent, { casilla: 'desviacion.ocurre', plantilla: 'es:desviacion.ocurre', texto: '¿Qué pasó?', origen: 'plantilla' });
    expect(siguienteInicial(ent)).toBe('desviacion.ocurre'); // pendiente: sigue siendo la actual
    resolverPregunta(ent, q.id, { estado: 'saltada' });
    expect(siguienteInicial(ent)).toBe('desviacion.esperado');
  });
});

describe('siguiente pregunta por rol', () => {
  it('sin evidencia, el código pide primero lo de peso 3 en el orden del catálogo', () => {
    const ctx = contextoDe(estadoVacio(), crearEntrevista(ENCUADRE_TALLER));
    const hs = huecos(ctx, seleccionDe(ctx), 'Jefe de taller');
    expect(hs[0]).toMatchObject({ casilla: 'desviacion.ocurre', puntaje: 9, razon: { clave: 'hueco_vacio' } });
    expect(hs.slice(0, 5).map((h) => h.casilla)).toEqual(['desviacion.ocurre', 'desviacion.esperado', 'desviacion.desdeCuando', 'desviacion.contraste', 'es_no_es.cambio']);
    expect(hs.map((h) => h.casilla)).not.toContain('pareto.conteos'); // Pareto no aplica sin cifras
  });

  it('taller: otro rol recibe un punto extra donde puede corroborar; lo completo no se vuelve a pedir', () => {
    const ctx = contextoDe(VISTA_EJEMPLO.estado, crearEntrevista(ENCUADRE_TALLER));
    const sel = seleccionDe(ctx);
    const compras = huecos(ctx, sel, 'Encargada de compras y almacén');
    expect(compras.find((h) => h.casilla === 'desviacion.esperado')).toMatchObject({ puntaje: 4, razon: { clave: 'hueco_corroborar' } });
    expect(compras.map((h) => h.casilla)).not.toContain('desviacion.cuanto'); // N4
    expect(compras.map((h) => h.casilla.split('.')[0])).not.toContain('weisbord'); // ruta aguda
    const jefe = huecos(ctx, sel, 'Jefe de taller');
    expect(jefe.find((h) => h.casilla === 'desviacion.esperado')).toMatchObject({ puntaje: 3, razon: { clave: 'hueco_mismo_rol' } });
  });

  it('lo que un rol saltó, no supo o ya contestó sale de su lista, pero sigue para otro rol', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    entrevistaHecha(ent, 'E1', 'Dueña', [['desviacion.ocurre', 'saltada'], ['desviacion.esperado', 'no_se_sabe'], ['desviacion.desdeCuando', 'Desde marzo.']]);
    const ctx = contextoDe(estadoVacio(), ent);
    const sel = seleccionDe(ctx);
    const duena = huecos(ctx, sel, 'Dueña').map((h) => h.casilla);
    for (const c of ['desviacion.ocurre', 'desviacion.esperado', 'desviacion.desdeCuando']) expect(duena).not.toContain(c);
    expect(siguienteHueco(ctx, sel, 'Jefe de taller')!.casilla).toBe('desviacion.ocurre');
  });

  it('cada razón de hueco tiene texto en los dos idiomas', () => {
    const ctx = contextoDe(VISTA_EJEMPLO.estado, crearEntrevista(ENCUADRE_TALLER));
    for (const rol of ['Dueña', 'Jefe de taller', 'Encargada de compras y almacén']) {
      for (const h of huecos(ctx, seleccionDe(ctx), rol)) {
        expect(RAZONES.es[h.razon.clave]).toBeTruthy();
        expect(RAZONES.en[h.razon.clave]).toBeTruthy();
      }
    }
  });
});

describe('muestreo teórico', () => {
  it('sugiere a quién falta entrevistar, qué puede corroborar y qué documento pedir', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    entrevistaHecha(ent, 'E1', 'Dueña', [['desviacion.ocurre', 'Se atrasó un closet.']]);
    const ctx = contextoDe(VISTA_EJEMPLO.estado, ent);
    const s = sugerencias(ctx, seleccionDe(ctx));
    expect(s.roles).toEqual(['Jefe de taller', 'Encargada de compras y almacén']);
    expect(s.corroborables).toEqual(expect.arrayContaining(['desviacion.ocurre', 'desviacion.esperado']));
    expect(s.documentos).toEqual(expect.arrayContaining(['desviacion.ocurre', 'desviacion.esperado']));
    expect(s.corroborables).not.toContain('desviacion.cuanto');
  });
});
