import { describe, expect, it } from 'vitest';
import { VISTA_EJEMPLO } from '../../client/agente/ejemplo';
import { crearEstado } from '../agente/estado';
import { ENCUADRE_TALLER, entrevistaHecha } from './fixture';
import { abrirEntrevista, crearEntrevista } from './registro';
import { vistaCaso } from './vista';

const gasto = { sesionUsd: 0, globalUsd: 0, llamadasSesion: 0 };

describe('vista del caso guiado', () => {
  it('en la entrevista inicial propone la primera pregunta de Kepner y Tregoe, en el idioma pedido', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    abrirEntrevista(ent, { fuente: 'E1', rol: 'Dueña' });
    const e = crearEstado({ id: 'c', titulo: 't', objetivo: 'o', fuentes: [] });
    const es = vistaCaso(e, ent, gasto, 'es');
    expect(es.siguiente).toMatchObject({ casilla: 'desviacion.ocurre', herramienta: 'desviacion', razon: null });
    expect(es.siguiente!.texto).toContain('las entregas de muebles');
    expect(vistaCaso(e, ent, gasto, 'en').siguiente!.texto).toMatch(/^Tell me/);
    expect(es.completitud.map((c) => c.herramienta)).toEqual(['desviacion', 'es_no_es', 'weisbord', 'ishikawa', 'pareto']);
    expect(es.seleccion).toHaveLength(12);
  });

  it('por rol, el código elige el hueco y da la razón', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    entrevistaHecha(ent, 'E1', 'Dueña', [['desviacion.ocurre', 'Se atrasan.']]);
    abrirEntrevista(ent, { fuente: 'E4', rol: 'Encargada de compras y almacén' });
    const v = vistaCaso(structuredClone(VISTA_EJEMPLO.estado), ent, gasto, 'es');
    expect(v.siguiente).toMatchObject({ casilla: 'desviacion.ocurre', razon: { clave: 'hueco_corroborar' } });
    expect(v.agente.criterio.principal).toBe('C1');
  });

  it('sin entrevista abierta no hay siguiente pregunta', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    const e = crearEstado({ id: 'c', titulo: 't', objetivo: 'o', fuentes: [] });
    expect(vistaCaso(e, ent, gasto, 'es').siguiente).toBeNull();
  });
});
