import { describe, expect, it } from 'vitest';
import { vistaDe } from '../agente/estado';
import type { VistaAgente } from '../agente/tipos';
import { verificarPlan, indicadoresGuiados } from './carriles';
import { afirmacion, vistaTaller, vistaTallerN2 } from './fixture';
import { verificarFuerzas } from './fuerzas';
import { verificarPorques } from './porques';
import { verificarResumen } from './resumen';

// El taller con una opinión de la dueña (N1) además de la evidencia corroborada (N3).
function vista(): VistaAgente {
  const v = vistaTaller();
  const e = structuredClone(v.estado);
  e.afirmaciones.push(afirmacion({ id: 'E1-A02', tipo: 'opinion', cita: 'El taller es flojo', especificidad: [] }));
  return vistaDe(e, v.gasto);
}

const accion = (tipo: 'interina' | 'correctiva' | 'preventiva', punteros: string[], esfuerzo: 'bajo' | 'medio' | 'alto' = 'medio') => ({
  tipo, texto: `Acción ${tipo}`, responsable: 'Jefe de taller', plazo: 'dos_semanas' as const, esfuerzo, punteros,
});

describe('plan por carriles', () => {
  it('cada acción va al carril de su tipo, con su nivel y la prioridad del código', () => {
    const r = verificarPlan(vista(), 'C1', [accion('interina', ['E1-A01'], 'bajo'), accion('correctiva', ['E2-A01']), accion('correctiva', ['E1-A01'], 'alto'), accion('preventiva', ['E1-A01', 'E2-A01'])]);
    const p = r.plan!;
    expect(p.faltan).toEqual([]);
    expect(p.carriles.interina.map((a) => [a.id, a.nivel])).toEqual([['A1', 3]]);
    expect(p.carriles.correctiva.map((a) => a.prioridad.esfuerzo)).toEqual(['medio', 'alto']);
    expect(p.carriles.correctiva.map((a) => a.id)).toEqual(['A2', 'A3']);
    expect(r.rechazos).toEqual([]);
  });

  it('un tipo sin acción se declara en faltan y no se rellena', () => {
    const p = verificarPlan(vista(), 'C1', [accion('correctiva', ['E1-A01'])]).plan!;
    expect(p.faltan).toEqual(['interina', 'preventiva']);
  });

  it('una preventiva apoyada solo en una opinión pasa a verificar primero', () => {
    const p = verificarPlan(vista(), 'C1', [accion('preventiva', ['E1-A02'])]).plan!;
    expect(p.carriles.preventiva).toEqual([]);
    expect(p.verificarPrimero).toEqual([{ texto: 'Acción preventiva', nivel: 1, punteros: ['E1-A02'] }]);
    expect(p.faltan).toContain('preventiva');
  });

  it('sin punteros o con ids fuera de la entrada, la acción se rechaza', () => {
    const r = verificarPlan(vista(), 'C1', [accion('interina', []), accion('correctiva', ['E9-A01'])]);
    expect(r.rechazos.map((x) => x.motivo)).toEqual(['sin_punteros', 'puntero_inexistente']);
    expect(verificarPlan(vista(), 'C1', [accion('correctiva', ['E1-A01'])], new Set(['E2-A01'])).rechazos.map((x) => x.motivo)).toEqual(['puntero_inexistente']);
  });

  it('una causa que no admite intervención no tiene plan', () => {
    const r = verificarPlan(vistaTallerN2(), 'C1', [accion('correctiva', ['E1-A01'])]);
    expect(r.plan).toBeNull();
    expect(r.rechazos[0].motivo).toBe('causa_no_elegible_intervencion');
  });

  it('indicadores: como máximo uno por acción del plan más uno para "cuánto"', () => {
    const p = verificarPlan(vista(), 'C1', [accion('correctiva', ['E1-A01'])]).plan!;
    expect(indicadoresGuiados(p)).toBe(2);
    expect(indicadoresGuiados(null)).toBe(1);
  });
});

describe('cinco porqués', () => {
  const eslabon = (punteros: string[]) => ({ pregunta: '¿Por qué?', respuesta: 'Porque sí', punteros });

  it('cada eslabón lleva el nivel de su evidencia; N0–N2 queda por verificar', () => {
    const r = verificarPorques(vista(), 'C1', [eslabon(['E1-A01']), eslabon(['E1-A02'])]);
    expect(r.porques!.cadena.map((x) => [x.n, x.nivel, x.porVerificar])).toEqual([[1, 3, false], [2, 1, true]]);
    expect(r.porques!.cortadaEn).toBeNull();
  });

  it('se corta en el primer eslabón sin evidencia y no pasa de cinco', () => {
    const r = verificarPorques(vista(), 'C1', [eslabon(['E1-A01']), eslabon([]), eslabon(['E2-A01'])]);
    expect(r.porques!.cadena).toHaveLength(1);
    expect(r.porques!.cortadaEn).toBe(2);
    expect(r.rechazos[0].motivo).toBe('eslabon_sin_evidencia');
    expect(verificarPorques(vista(), 'C1', Array.from({ length: 7 }, () => eslabon(['E1-A01']))).porques!.cadena).toHaveLength(5);
  });

  it('sin ningún eslabón con evidencia no hay cadena', () => {
    expect(verificarPorques(vista(), 'C1', [eslabon([])]).porques).toBeNull();
  });
});

describe('campo de fuerzas', () => {
  it('cada fuerza necesita puntero; las que solo se apoyan en opiniones son creencias del rol', () => {
    const r = verificarFuerzas(vista(), 'Cambiar de proveedor', [
      { sentido: 'impulsa', texto: 'El plazo es medible', intensidad: 'alta', punteros: ['E2-A01'] },
      { sentido: 'frena', texto: 'La dueña culpa al taller', intensidad: 'media', punteros: ['E1-A02'] },
      { sentido: 'frena', texto: 'Sin apoyo', intensidad: 'baja', punteros: [] },
    ]);
    expect(r.fuerzas.fuerzas.map((x) => [x.sentido, x.creencia])).toEqual([['impulsa', null], ['frena', 'Dueña']]);
    expect(r.rechazos.map((x) => x.motivo)).toEqual(['sin_punteros']);
  });
});

describe('resumen para el cliente', () => {
  const ok = { queEncontramos: 'El proveedor de herraje tarda 9,4 días (C1).', queDescartamos: 'Que falte personal (C2).', queSigue: 'Acordar plazos con el proveedor.' };

  it('pasa si sus cifras salen de la evidencia de la causa', () => {
    expect(verificarResumen(vista(), 'C1', ok)).toEqual({ resumen: ok, rechazos: [] });
  });

  it('se rechaza con una cifra inventada, un id inexistente o certeza debajo de N4', () => {
    expect(verificarResumen(vista(), 'C1', { ...ok, queSigue: 'Bajar a 3 días.' }).rechazos[0].motivo).toBe('cifra_sin_origen');
    expect(verificarResumen(vista(), 'C1', { ...ok, queDescartamos: 'C7 no aplica.' }).rechazos[0].motivo).toBe('causa_inexistente');
    const r = verificarResumen(vista(), 'C1', { ...ok, queEncontramos: 'Está verificado que el proveedor tarda.' });
    expect(r).toMatchObject({ resumen: null, rechazos: [{ motivo: 'palabra_de_certeza' }] });
  });
});
