import { describe, expect, it } from 'vitest';
import { CATALOGO, casillasDe } from '../entrevista/catalogo';
import { CASOS_PREPARADOS } from '../laboratorio/casos';
import { hechosAutorizados, revisarRespuesta } from '../laboratorio/revelacion';
import { encuadreDePractica, personaDeRol, respuestaSinModelo, revelacionDe, tipoDeCasilla, YA_LO_CONTE } from './practica';

const TODAS = [...new Set([...CATALOGO.flatMap((h) => h.casillas.map((c) => c.id)), ...casillasDe('ishikawa', 'weisbord').map((c) => c.id), 'extra.documentos', 'extra.expectativa', 'extra.otra'])];
const dental = CASOS_PREPARADOS.find((c) => c.caso.id === 'lab-clinica-dental')!;

describe('tipoDeCasilla', () => {
  it('cada casilla del catálogo tiene un tipo de pregunta', () => {
    for (const c of TODAS) expect(['abierta', 'temporal', 'contraste', 'incidente', 'cuantitativa']).toContain(tipoDeCasilla(c));
  });
  it('sigue la tabla del diseño (§7.5)', () => {
    expect(tipoDeCasilla('desviacion.ocurre')).toBe('incidente');
    expect(tipoDeCasilla('desviacion.desdeCuando')).toBe('temporal');
    expect(tipoDeCasilla('desviacion.cuanto')).toBe('cuantitativa');
    expect(tipoDeCasilla('desviacion.contraste')).toBe('contraste');
    expect(tipoDeCasilla('es_no_es.que.no_es')).toBe('contraste');
    expect(tipoDeCasilla('es_no_es.cuando.es')).toBe('temporal');
    expect(tipoDeCasilla('es_no_es.cuanto.es')).toBe('cuantitativa');
    expect(tipoDeCasilla('es_no_es.cambio')).toBe('temporal');
    expect(tipoDeCasilla('pareto.conteos')).toBe('cuantitativa');
    expect(tipoDeCasilla('weisbord.liderazgo')).toBe('abierta');
    expect(tipoDeCasilla('extra.otra')).toBe('abierta');
  });
});

describe('encuadreDePractica y personaDeRol', () => {
  it('arma el encuadre con la primera persona como quien pide y las demás como roles', () => {
    const e = encuadreDePractica(dental.caso);
    expect(e.quienPide).toBe('Recepcionista');
    expect(e.roles).toEqual(['Coordinadora', 'Dentista titular', 'Administradora']);
    expect(e.documentos).toEqual(['Registro de citas y avisos de marzo']);
    expect(e.objeto).toBe('las citas de los pacientes');
    expect(e.decision).toBe(dental.caso.objetivo);
  });
  it('el encuadre no menciona la causa ni sus marcadores', () => {
    const texto = JSON.stringify(encuadreDePractica(dental.caso)).toLowerCase();
    for (const m of dental.verdad.causa.marcadores) expect(texto).not.toContain(m.toLowerCase());
  });
  it('encuentra a la persona por su rol, sin distinguir mayúsculas', () => {
    expect(personaDeRol(dental.caso, 'coordinadora')?.id).toBe('P2');
    expect(personaDeRol(dental.caso, 'Gerente')).toBeNull();
  });
});

describe('respuestaSinModelo', () => {
  it('responde con hechos autorizados, primero los del tipo pedido, a lo más dos', () => {
    const r = respuestaSinModelo(dental.verdad, 'P1', 'incidente', []);
    expect(r).toContain('Avisamed');
    expect(r.split('. ').length).toBeLessThanOrEqual(3);
  });
  it('no repite lo que la persona ya contó', () => {
    const primera = respuestaSinModelo(dental.verdad, 'P1', 'abierta', []);
    const segunda = respuestaSinModelo(dental.verdad, 'P1', 'abierta', [primera]);
    expect(segunda).not.toBe(primera);
  });
  it('cuando ya no queda nada nuevo lo dice, sin inventar', () => {
    const dichas: string[] = [];
    for (let i = 0; i < 10; i++) dichas.push(respuestaSinModelo(dental.verdad, 'P1', 'abierta', dichas));
    expect(dichas.at(-1)).toBe(YA_LO_CONTE);
  });
  it('sin hechos para esa pregunta usa la respuesta de respaldo', () => {
    expect(respuestaSinModelo({ ...dental.verdad, hechos: [] }, 'P4', 'contraste', [])).toMatch(/primera mano/);
  });
  it('cero fugas: ninguna persona de ningún caso cuenta lo que no le corresponde', () => {
    for (const { caso, verdad } of CASOS_PREPARADOS) {
      for (const persona of caso.personas) {
        for (const casilla of TODAS) {
          const tipo = tipoDeCasilla(casilla);
          const r = respuestaSinModelo(verdad, persona.id, tipo, []);
          const revision = revisarRespuesta(r, hechosAutorizados(verdad, persona.id, tipo), verdad.hechos, verdad.causa.marcadores);
          expect(revision, `${caso.id} ${persona.rol} ${casilla}`).toEqual({ ok: true });
        }
      }
    }
  });
});

describe('revelacionDe', () => {
  it('revela la causa, los distractores y compara con la causa del diagnóstico', () => {
    const r = revelacionDe(dental.verdad, 'Los avisos de la plataforma Avisamed salen al teléfono viejo de la ficha', []);
    expect(r.causa).toBe(dental.verdad.causa.enunciado);
    expect(r.distractores.length).toBe(dental.verdad.distractores.length);
    expect(r.comparacion.veredicto).toBe('encontrada');
  });
  it('dice si la causa plantada estaba entre las candidatas aunque no se confirmara (corrida del 10 dic)', () => {
    const candidatas = [
      { id: 'C1', enunciado: 'Los avisos de Avisamed se envían al teléfono viejo de la ficha y el paciente no recibe el recordatorio.' },
      { id: 'C2', enunciado: 'Desde marzo se apartan dos sillones extra contando con que alguien va a faltar.' },
    ];
    const r = revelacionDe(dental.verdad, null, [], candidatas);
    expect(r.comparacion.veredicto).toBe('no_encontrada');
    expect(r.entreCandidatas).toEqual(candidatas[0]);
    expect(revelacionDe(dental.verdad, null, [], [candidatas[1]]).entreCandidatas).toBeNull();
  });
  it('sin causa principal el veredicto es no encontrada', () => {
    expect(revelacionDe(dental.verdad, null, []).comparacion.veredicto).toBe('no_encontrada');
  });
});
