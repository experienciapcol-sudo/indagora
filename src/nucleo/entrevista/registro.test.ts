import { describe, expect, it } from 'vitest';
import { ENCUADRE_TALLER } from './fixture';
import { abrirEntrevista, cerrarEntrevista, crearEntrevista, etiquetaDeRol, registrarPregunta, resolverPregunta, rolDeFuente } from './registro';

const pregunta = (casilla: string) => ({ casilla, plantilla: `es:${casilla}`, texto: `¿${casilla}?`, origen: 'plantilla' as const });

describe('registro de la entrevista', () => {
  it('crea la entrevista en el paso inicial, sin preguntas ni entrevistas', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    expect(ent).toMatchObject({ version: 1, paso: 'inicial', modo: 'real', preguntas: [], entrevistas: [], entrevistaAbierta: null });
  });

  it('numera las preguntas por fuente y guarda el rol de cada entrevista', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    abrirEntrevista(ent, { fuente: 'E1', rol: 'Dueña' });
    const q1 = registrarPregunta(ent, pregunta('desviacion.ocurre'));
    resolverPregunta(ent, q1.id, { estado: 'respondida', respuesta: '  Ayer se atrasó un closet.  ' });
    const q2 = registrarPregunta(ent, pregunta('desviacion.esperado'));
    expect([q1.id, q2.id]).toEqual(['Q-E1-01', 'Q-E1-02']);
    expect(q1).toMatchObject({ estado: 'respondida', respuesta: 'Ayer se atrasó un closet.', turnoRespuesta: null });
    expect(rolDeFuente(ent, 'E1')).toBe('Dueña');
  });

  it('no deja abrir dos entrevistas a la vez ni repetir una fuente', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    abrirEntrevista(ent, { fuente: 'E1', rol: 'Dueña' });
    expect(() => abrirEntrevista(ent, { fuente: 'E2', rol: 'Jefe de taller' })).toThrow(/abierta/);
    const q = registrarPregunta(ent, pregunta('desviacion.ocurre'));
    resolverPregunta(ent, q.id, { estado: 'respondida', respuesta: 'Se atrasó.' });
    cerrarEntrevista(ent);
    expect(() => abrirEntrevista(ent, { fuente: 'E1', rol: 'Dueña' })).toThrow(/existe/);
  });

  it('no deja registrar otra pregunta mientras una sigue pendiente', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    abrirEntrevista(ent, { fuente: 'E1', rol: 'Dueña' });
    registrarPregunta(ent, pregunta('desviacion.ocurre'));
    expect(() => registrarPregunta(ent, pregunta('desviacion.esperado'))).toThrow(/sin resolver/);
  });

  it('una respuesta vacía se rechaza; saltada y "no se sabe" quedan sin respuesta', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    abrirEntrevista(ent, { fuente: 'E1', rol: 'Dueña' });
    const q1 = registrarPregunta(ent, pregunta('desviacion.ocurre'));
    expect(() => resolverPregunta(ent, q1.id, { estado: 'respondida', respuesta: '   ' })).toThrow(/vacía/);
    resolverPregunta(ent, q1.id, { estado: 'saltada' });
    const q2 = registrarPregunta(ent, pregunta('desviacion.esperado'));
    resolverPregunta(ent, q2.id, { estado: 'no_se_sabe' });
    expect(ent.preguntas.map((q) => [q.estado, q.respuesta])).toEqual([['saltada', null], ['no_se_sabe', null]]);
    expect(() => resolverPregunta(ent, q2.id, { estado: 'saltada' })).toThrow(/resuelta/);
  });

  it('no cierra con una pregunta pendiente ni sin ninguna respuesta', () => {
    const ent = crearEntrevista(ENCUADRE_TALLER);
    abrirEntrevista(ent, { fuente: 'E1', rol: 'Dueña' });
    const q = registrarPregunta(ent, pregunta('desviacion.ocurre'));
    expect(() => cerrarEntrevista(ent)).toThrow(/sin resolver/);
    resolverPregunta(ent, q.id, { estado: 'saltada' });
    expect(() => cerrarEntrevista(ent)).toThrow(/respuestas/);
  });

  it('la etiqueta de hablante cabe en el segmentador: hasta cuatro palabras, sin conector al final', () => {
    expect(etiquetaDeRol('Encargada de compras y almacén')).toBe('Encargada de compras');
    expect(etiquetaDeRol('Jefe de taller')).toBe('Jefe de taller');
    expect(etiquetaDeRol('Gerente: ventas')).toBe('Gerente ventas');
    expect(etiquetaDeRol('Consultora')).toBe('Entrevistado');
  });
});
