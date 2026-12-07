import { describe, expect, it } from 'vitest';
import { CASILLAS_WEISBORD } from '../agente/tipos';
import { CATALOGO, casillasDe, herramientaDe, SECUENCIA_INICIAL } from './catalogo';
import { IDS_HERRAMIENTA } from './tipos';

const peso = (id: string) => CATALOGO.flatMap((h) => h.casillas).find((c) => c.id === id)!.peso;

describe('catálogo de herramientas', () => {
  it('tiene una entrada por herramienta, en el orden de IDS_HERRAMIENTA', () => {
    expect(CATALOGO.map((h) => h.id)).toEqual([...IDS_HERRAMIENTA]);
  });

  it('cada herramienta tiene autor, obra y año publicados', () => {
    for (const h of CATALOGO) {
      expect(h.autores.length).toBeGreaterThan(0);
      expect(h.obra.length).toBeGreaterThan(0);
      expect(h.anio).toBeGreaterThan(1900);
    }
  });

  it('no repite ids de casilla y cada id empieza con su herramienta', () => {
    const ids = CATALOGO.flatMap((h) => h.casillas.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const h of CATALOGO) for (const c of h.casillas) expect(c.id.startsWith(`${h.id}.`)).toBe(true);
  });

  it('quita el lienzo y las cuatro acciones, y no incluye FODA', () => {
    const ids: string[] = CATALOGO.map((h) => h.id);
    for (const fuera of ['lienzo', 'cuatro_acciones', 'foda']) expect(ids).not.toContain(fuera);
  });

  it('pesos de Kepner y Tregoe: 3 para lo que decide la ruta, 1 para cobertura', () => {
    expect(peso('desviacion.ocurre')).toBe(3);
    expect(peso('desviacion.contraste')).toBe(3);
    expect(peso('es_no_es.cambio')).toBe(3);
    expect(peso('desviacion.cuanto')).toBe(2);
    expect(peso('es_no_es.que.no_es')).toBe(2);
    expect(peso('weisbord.liderazgo')).toBe(2);
    expect(peso('es_no_es.donde.es')).toBe(1);
    expect(peso('ishikawa.materiales')).toBe(1);
    expect(peso('pareto.conteos')).toBe(1);
  });

  it('el Ishikawa usa las 6M en operación física y las casillas de Weisbord si es organizacional', () => {
    expect(casillasDe('ishikawa', 'seis_m').map((c) => c.id)).toContain('ishikawa.materiales');
    expect(casillasDe('ishikawa', 'weisbord').map((c) => c.id)).toEqual(CASILLAS_WEISBORD.map((k) => `ishikawa.${k}`));
  });

  it('la entrevista inicial sigue el orden de Kepner y Tregoe y cierra con Block', () => {
    expect(SECUENCIA_INICIAL).toHaveLength(8);
    expect(SECUENCIA_INICIAL[0]).toBe('desviacion.ocurre');
    expect(SECUENCIA_INICIAL.at(-1)).toBe('extra.expectativa');
  });

  it('solo las herramientas para encontrar la causa se llenan durante la entrevista', () => {
    expect(CATALOGO.filter((h) => h.enEntrevista).map((h) => h.id)).toEqual(['desviacion', 'es_no_es', 'weisbord', 'ishikawa', 'pareto']);
    expect(herramientaDe('cinco_porques').enEntrevista).toBe(false);
  });
});
