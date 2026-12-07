import { describe, expect, it } from 'vitest';
import { CATALOGO, casillasDe, SECUENCIA_INICIAL } from './catalogo';
import { plantillaDe, textoPregunta } from './plantillas';
import { ESTADO_SIMPLE, NIVEL_SIMPLE, NOMBRE_HERRAMIENTA, RAZONES, nombreCasilla, textoRazon } from './simple';
import type { Idioma } from './tipos';

const IDIOMAS: Idioma[] = ['es', 'en'];
const preguntables = [
  ...new Set([
    ...CATALOGO.filter((h) => h.enEntrevista).flatMap((h) => casillasDe(h.id, 'seis_m').map((c) => c.id)),
    ...casillasDe('ishikawa', 'weisbord').map((c) => c.id),
    ...SECUENCIA_INICIAL,
  ]),
];
const todas = [...new Set([...CATALOGO.flatMap((h) => h.casillas.map((c) => c.id)), ...preguntables])];

describe('plantillas de pregunta', () => {
  it('cada casilla que se pregunta tiene plantilla en español y en inglés', () => {
    for (const c of preguntables) for (const i of IDIOMAS) expect(plantillaDe(c, i), `${i}:${c}`).toBeTruthy();
  });

  it('son preguntas abiertas que no sugieren la respuesta (Kvale, 1996)', () => {
    for (const c of preguntables) {
      expect(plantillaDe(c, 'es')).toMatch(/\?/);
      expect(plantillaDe(c, 'en')).toMatch(/\?/);
      expect(plantillaDe(c, 'es')).not.toMatch(/^¿(Es cierto|No cree|Verdad|Acaso)/);
      expect(plantillaDe(c, 'en')).not.toMatch(/^(Isn't|Don't you|Is it true)/);
    }
  });

  it('llena {objeto} con las palabras del encuadre', () => {
    expect(textoPregunta('desviacion.ocurre', 'es', { objeto: 'las entregas de muebles' })).toBe(
      'Cuénteme la última vez que pasó algo con las entregas de muebles: ¿qué pasó exactamente?',
    );
    for (const c of preguntables) for (const i of IDIOMAS) expect(textoPregunta(c, i, { objeto: 'x' })).not.toMatch(/[{}]/);
  });

  it('una casilla sin plantilla es un error, no una pregunta vacía', () => {
    expect(() => textoPregunta('tipos_accion.interina', 'es', { objeto: 'x' })).toThrow();
  });
});

describe('palabras simples', () => {
  it('cada herramienta y cada casilla tiene nombre en los dos idiomas', () => {
    for (const h of CATALOGO) for (const i of IDIOMAS) expect(NOMBRE_HERRAMIENTA[i][h.id]).toBeTruthy();
    for (const c of todas) for (const i of IDIOMAS) expect(nombreCasilla(c, i), `${i}:${c}`).toBeTruthy();
  });

  it('las razones existen en los dos idiomas con las mismas claves', () => {
    expect(Object.keys(RAZONES.en).sort()).toEqual(Object.keys(RAZONES.es).sort());
  });

  it('textoRazon interpola los datos y une las listas', () => {
    expect(textoRazon({ clave: 'causa_confirmada', datos: { causa: 'C1', nivel: 4 } }, 'es')).toBe('La causa C1 está confirmada (N4).');
    expect(textoRazon({ clave: 'pdsa_causas_por_verificar', datos: { ids: ['C2', 'C5'] } }, 'en')).toContain('C2, C5');
  });

  it('los niveles en palabras nunca dicen "verificado"', () => {
    for (const i of IDIOMAS) for (const t of Object.values(NIVEL_SIMPLE[i])) expect(t).not.toMatch(/verificad|verified/i);
    expect(ESTADO_SIMPLE.en.candidata).toBe('Candidate');
  });
});
