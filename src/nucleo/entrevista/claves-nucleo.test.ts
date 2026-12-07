// Cobertura bilingüe de las claves del núcleo: cada clave que el código puede armar tiene texto en
// español y en inglés, y con los datos reales no queda ningún {…} sin llenar.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bateria, corpus } from '../agente/corpus';
import { criterioDeParo, evaluarCausas } from '../agente/criterio';
import { nivelesDe } from '../agente/estado';
import { revisarDecision } from '../agente/guardas';
import { razonesClaveSeleccion } from '../agente/seleccion';
import type { ClaveTexto } from '../tipos';
import { TEXTOS_NUCLEO } from './claves-nucleo';
import { textoRazon } from './simple';

const ARCHIVOS = ['../niveles.ts', '../agente/criterio.ts', '../agente/guardas.ts', '../agente/seleccion.ts'];
const enCodigo = [
  ...new Set(
    ARCHIVOS.flatMap((a) => [...readFileSync(fileURLToPath(new URL(a, import.meta.url).href), 'utf8').matchAll(/'((?:nivel|criterio|guarda|seleccion)\.[a-z_0-9]+)'/g)].map((m) => m[1])),
  ),
];

function clavesDelCorpus(): ClaveTexto[] {
  const salida: ClaveTexto[] = [];
  for (const [, e] of corpus()) {
    const niveles = nivelesDe(e);
    for (const n of niveles.values()) salida.push(...n.razonesClave);
    const causas = evaluarCausas(e, niveles);
    const c = criterioDeParo(e, causas);
    salida.push(...c.cumplidosClave, ...c.faltantesClave);
    for (const d of bateria(e)) {
      const v = revisarDecision(e, d, causas);
      if (!v.ok) salida.push({ clave: v.clave, datos: v.datos });
    }
    if (e.desviacion) salida.push(...razonesClaveSeleccion(e.desviacion));
  }
  return salida;
}

describe('textos de las claves del núcleo', () => {
  it('el barrido del código encuentra las claves de los cuatro archivos', () => {
    expect(enCodigo.length).toBeGreaterThan(60);
  });

  it('cada clave del código tiene texto en español y en inglés', () => {
    for (const k of enCodigo) {
      expect(TEXTOS_NUCLEO.es[k], `es:${k}`).toBeTruthy();
      expect(TEXTOS_NUCLEO.en[k], `en:${k}`).toBeTruthy();
    }
  });

  it('los dos idiomas tienen las mismas claves y ninguna sobra', () => {
    expect(Object.keys(TEXTOS_NUCLEO.en).sort()).toEqual(Object.keys(TEXTOS_NUCLEO.es).sort());
    expect(Object.keys(TEXTOS_NUCLEO.es).sort()).toEqual([...enCodigo].sort());
  });

  it('con los datos del corpus, ningún texto deja {…} sin llenar', () => {
    for (const k of clavesDelCorpus()) {
      for (const idioma of ['es', 'en'] as const) expect(textoRazon(k, idioma), `${idioma}:${k.clave}`).not.toMatch(/[{}]/);
    }
  });

  it('traduce un faltante real del criterio', () => {
    expect(textoRazon({ clave: 'criterio.principal_nivel_bajo', datos: { causa: 'C1', nivel: 2 } }, 'en')).toBe(
      'C1 is at N2: it needs another role to confirm it (N3) or a document (N4).',
    );
  });
});
