// Lo que ve el modelo del agente: cada afirmación de una entrevista guiada dice a qué casilla
// respondía, y la tarea del Es/No Es trae la desviación ya enunciada (corrida real del 10 dic:
// el contraste estaba en la desviación y el Es/No Es lo dejó fuera).
import { describe, expect, it } from 'vitest';
import { crearEstado } from '../../nucleo/agente/estado';
import type { Afirmacion } from '../../nucleo/tipos';
import { nombreCasilla } from '../../nucleo/entrevista/simple';
import { bloqueEvidencia, tareaEsNoEs, TAREA_ES_NO_ES } from './prompts';
import { TIMEOUT_PRUEBA_MS, timeoutDe } from './ejecutores';

const afirmacion = (id: string, fuente: string, turno: number, cita: string): Afirmacion =>
  ({ id, fuente, tipoFuente: 'entrevista', rol: 'Dentista titular', modalidad: 'transcripcion', hablante: 'Dentista', turnos: [turno], oraciones: [`${fuente}-00${turno}`], cita, resumen: cita, tema: 'citas', tipo: 'hecho', primeraMano: true, rasgos: [], alertas: [], especificidad: [] }) as unknown as Afirmacion;

function estado() {
  const e = crearEstado({ id: 'caso-1', titulo: 'Práctica', objetivo: 'Entender las faltas', fuentes: [] });
  e.afirmaciones = [afirmacion('E3-A04', 'E3', 4, 'Los pacientes en tratamiento casi nunca faltan.'), afirmacion('E3-A01', 'E3', 2, 'Encuentro dos o tres espacios vacíos.')];
  return e;
}

describe('bloqueEvidencia', () => {
  it('marca a qué casilla respondía cada afirmación de una entrevista guiada', () => {
    const e = estado();
    e.casillasPorTurno = { 'E3#4': 'es_no_es.que.no_es' };
    const b = bloqueEvidencia(e, new Map());
    const linea = b.split('\n').find((l) => l.startsWith('E3-A04'))!;
    expect(linea).toContain(`responde a: ${nombreCasilla('es_no_es.que.no_es', 'es')}`);
    expect(b.split('\n').find((l) => l.startsWith('E3-A01'))).not.toContain('responde a');
  });
  it('sin entrevistas guiadas no cambia (el caso del taller conserva sus claves de grabación)', () => {
    expect(bloqueEvidencia(estado(), new Map())).not.toContain('responde a');
  });
});

describe('tareaEsNoEs', () => {
  it('sin desviación es la tarea de siempre', () => {
    expect(tareaEsNoEs(estado())).toBe(TAREA_ES_NO_ES);
  });
  it('con desviación trae el contraste para usarlo como "no es"', () => {
    const e = estado();
    const vacia = { texto: '', evidencia: [] };
    e.desviacion = { esperado: vacia, ocurre: { texto: 'Huecos en la agenda', evidencia: ['E3-A01'] }, desdeCuando: vacia, cuanto: vacia, contraste: { texto: 'Los pacientes en tratamiento casi nunca faltan', evidencia: ['E3-A04'] }, ambito: 'organizacional' };
    const t = tareaEsNoEs(e);
    expect(t.startsWith(TAREA_ES_NO_ES)).toBe(true);
    expect(t).toContain('Los pacientes en tratamiento casi nunca faltan (E3-A04)');
    expect(t).toMatch(/no_es/);
  });
});

describe('timeoutDe', () => {
  it('probar causas espera 180 s; las demás llamadas usan el tiempo del cliente', () => {
    expect(timeoutDe('agente:prueba')).toBe(TIMEOUT_PRUEBA_MS);
    expect(TIMEOUT_PRUEBA_MS).toBe(180_000);
    expect(timeoutDe('agente:es_no_es')).toBeUndefined();
  });
});
