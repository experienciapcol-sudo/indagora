// Las claves de traducción acompañan a cada oración del núcleo protegido, en el mismo orden.
import { describe, expect, it } from 'vitest';
import { bateria, corpus } from './corpus';
import { criterioDeParo, evaluarCausas } from './criterio';
import { nivelesDe } from './estado';
import { revisarDecision } from './guardas';
import { razonesClaveSeleccion, seleccionar } from './seleccion';

describe('claves aditivas del núcleo protegido', () => {
  const estados = corpus();

  it('cada razón de nivel tiene su clave, en el mismo orden', () => {
    for (const [nombre, e] of estados) {
      for (const [id, n] of nivelesDe(e)) {
        expect(n.razonesClave.length, `${nombre} ${id}`).toBe(n.razones.length);
        for (const k of n.razonesClave) expect(k.clave).toMatch(/^nivel\./);
      }
    }
  });

  it('cada cumplido y cada faltante del criterio tiene su clave, en el mismo orden', () => {
    for (const [nombre, e] of estados) {
      const c = criterioDeParo(e, evaluarCausas(e, nivelesDe(e)));
      expect(c.cumplidosClave.length, nombre).toBe(c.cumplidos.length);
      expect(c.faltantesClave.length, nombre).toBe(c.faltantes.length);
    }
  });

  it('todo rechazo de una guarda trae clave', () => {
    for (const [nombre, e] of estados) {
      const causas = evaluarCausas(e, nivelesDe(e));
      for (const d of bateria(e)) {
        const v = revisarDecision(e, d, causas);
        if (!v.ok) expect(v.clave, `${nombre} ${d.accion}`).toMatch(/^guarda\./);
      }
    }
  });

  it('las claves de la selección acompañan a sus razones', () => {
    for (const [, e] of estados) {
      if (!e.desviacion) continue;
      expect(razonesClaveSeleccion(e.desviacion)).toHaveLength(seleccionar(e.desviacion).razones.length);
    }
  });

  it('el mismo corte de una casilla cambia la oración y la clave a la par', () => {
    const e = estados.find(([n]) => n === 'espera-consultor')![1];
    const c = criterioDeParo(e, evaluarCausas(e, nivelesDe(e)));
    expect(c.faltantes).toEqual(['C1 tiene N2: falta corroborarla con otro rol (N3) o con un documento (N4)']);
    expect(c.faltantesClave).toEqual([{ clave: 'criterio.principal_nivel_bajo', datos: { causa: 'C1', nivel: 2 } }]);
  });
});
