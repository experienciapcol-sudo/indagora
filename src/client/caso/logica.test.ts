import { describe, expect, it } from 'vitest';
import type { EventoTraza } from '../../nucleo/agente/tipos';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import type { Afirmacion, NivelCalculado } from '../../nucleo/tipos';
import { CASO_TALLER } from '../../nucleo/casos/taller';
import {
  causasPorEspina,
  corroboracionesPendientes,
  datoChip,
  fuentesGuionPendientes,
  listoParaDiagnosticar,
  pasoAlCargar,
  pasoMaximo,
  pasosHechos,
  pasosLegibles,
  resumenMovil,
  rolesDe,
} from './logica';
import { TEXTOS_CASO_ES } from './textos';
import { TEXTOS_CASO_EN } from './textos.en';

function vista(p: {
  entrevistas?: { fuente: string; cerrada: boolean }[];
  abierta?: string | null;
  paso?: string;
  terminado?: boolean;
}): VistaCaso {
  return {
    agente: { estado: { terminado: p.terminado ? { motivo: 'criterio', detalle: '' } : null } },
    entrevista: { entrevistas: p.entrevistas ?? [], entrevistaAbierta: p.abierta ?? null, paso: p.paso ?? 'inicial' },
    seleccion: [],
    completitud: [],
  } as unknown as VistaCaso;
}

describe('pasos visibles', () => {
  it('sin caso solo el encuadre; con la entrevista inicial abierta, hasta el paso 2', () => {
    expect(pasoMaximo(null)).toBe(1);
    expect(pasoMaximo(vista({ entrevistas: [{ fuente: 'E1', cerrada: false }] }))).toBe(2);
    expect(pasoAlCargar(vista({ entrevistas: [{ fuente: 'E1', cerrada: false }] }))).toBe(2);
  });

  it('al cerrar la inicial abre herramientas, roles y diagnóstico; al terminar, entregables', () => {
    const una = vista({ entrevistas: [{ fuente: 'E1', cerrada: true }] });
    expect(pasoMaximo(una)).toBe(5);
    expect(pasoAlCargar(una)).toBe(3);
    expect(pasoAlCargar(vista({ entrevistas: [{ fuente: 'E1', cerrada: true }, { fuente: 'E2', cerrada: false }], abierta: 'E2' }))).toBe(4);
    expect(pasoAlCargar(vista({ entrevistas: [{ fuente: 'E1', cerrada: true }], paso: 'diagnostico' }))).toBe(5);
    expect(pasoAlCargar(vista({ entrevistas: [{ fuente: 'E1', cerrada: true }], terminado: true }))).toBe(6);
  });
});

describe('panel', () => {
  const v = {
    seleccion: [
      { herramienta: 'desviacion', estado: 'elegida' },
      { herramienta: 'es_no_es', estado: 'elegida' },
      { herramienta: 'weisbord', estado: 'no_aplica' },
      { herramienta: 'guia_incidente', estado: 'elegida' },
    ],
    completitud: [
      { herramienta: 'desviacion', porcentaje: 1, minimo: true },
      { herramienta: 'es_no_es', porcentaje: 0.5, minimo: false },
      { herramienta: 'weisbord', porcentaje: 0, minimo: false },
    ],
  } as unknown as VistaCaso;

  it('lista para diagnosticar solo si cada elegida tiene su mínimo', () => {
    expect(listoParaDiagnosticar(v)).toBe(false);
    const lista = { ...v, completitud: v.completitud.map((c) => ({ ...c, minimo: true })) };
    expect(listoParaDiagnosticar(lista)).toBe(true);
  });

  it('el resumen del celular cuenta solo herramientas del panel y promedia las elegidas', () => {
    expect(resumenMovil(v)).toEqual({ elegidas: 2, porcentaje: 75 });
  });

  it('las coincidencias pendientes salen una vez cada una, ordenadas', () => {
    const n = (pendientes: string[]) => ({ nivel: 2, razones: [], razonesClave: [], pendientes, contradicha: false }) as NivelCalculado;
    expect(corroboracionesPendientes({ 'E2-A01': n(['E1-A03|E2-A01']), 'E1-A03': n(['E1-A03|E2-A01']), 'E3-A02': n(['E2-A10|E3-A02']) })).toEqual([
      { clave: 'E1-A03|E2-A01', a: 'E1-A03', b: 'E2-A01' },
      { clave: 'E2-A10|E3-A02', a: 'E2-A10', b: 'E3-A02' },
    ]);
  });
});

describe('evidencia', () => {
  const af = (id: string, rol: string, tipoFuente: 'entrevista' | 'documento') =>
    ({ id, rol, tipoFuente, oraciones: [`${id.slice(0, 2)}-021`], cita: 'texto', hablante: rol, turnos: [7] }) as unknown as Afirmacion;

  it('el chip muestra la primera oración y su nivel; un documento no tiene turno', () => {
    const niveles = { 'E2-A05': { nivel: 3 } as NivelCalculado };
    expect(datoChip(af('E2-A05', 'Jefe de taller', 'entrevista'), niveles)).toMatchObject({ id: 'E2-021', nivel: 3, turno: 7 });
    expect(datoChip(af('D1-A01', 'Registro', 'documento'), {})).toMatchObject({ nivel: 0, turno: null, esDocumento: true });
  });

  it('cuenta roles distintos solo de entrevistas', () => {
    const afs = [af('E1-A01', 'Dueña', 'entrevista'), af('E2-A01', 'Jefe', 'entrevista'), af('E2-A02', 'Jefe', 'entrevista'), af('D1-A01', 'Registro', 'documento')];
    expect(rolesDe(['E1-A01', 'E2-A01', 'E2-A02', 'D1-A01'], afs)).toBe(2);
  });

  it('el guion del taller sugiere las fuentes que faltan en su orden', () => {
    expect(fuentesGuionPendientes(CASO_TALLER.fuentes, ['E1', 'E2']).map((f) => f.fuente)).toEqual(['E3', 'D1']);
  });
});

describe('diagnóstico', () => {
  it('junta cada decisión con su resultado o su rechazo', () => {
    const traza = [
      { n: 1, paso: 1, tipo: 'decision', accion: 'leer_fuentes', justificacion: 'j', punteros: [], parametros: '', por: 'codigo' },
      { n: 2, paso: 1, tipo: 'rechazo', origen: 'evidencia', accion: 'leer_fuentes', motivo: 'id_inexistente', detalle: 'casilla vacía' },
      { n: 21, paso: 1, tipo: 'resultado', accion: 'leer_fuentes', resumen: 'leídas', costoUsd: 0, ms: 1, demo: true },
      { n: 3, paso: 2, tipo: 'decision', accion: 'proponer_intervencion', justificacion: 'j2', punteros: [], parametros: '' },
      { n: 4, paso: 2, tipo: 'rechazo', origen: 'guarda', accion: 'proponer_intervencion', motivo: 'nivel_insuficiente', detalle: 'falta N3', clave: 'guarda.nivel_insuficiente', datos: { causa: 'C1' } },
      { n: 5, paso: 3, tipo: 'fin', motivo: 'criterio', detalle: '' },
    ] as EventoTraza[];
    expect(pasosLegibles(traza)).toEqual([
      { tipo: 'accion', n: 1, accion: 'leer_fuentes', porCodigo: true, aprobado: true, justificacion: 'j', resumen: 'leídas', rechazo: null, notas: [{ detalle: 'casilla vacía', razon: null }], razon: null },
      {
        tipo: 'accion', n: 3, accion: 'proponer_intervencion', porCodigo: false, aprobado: false, justificacion: 'j2', resumen: null, razon: null, notas: [],
        rechazo: { detalle: 'falta N3', razon: { clave: 'guarda.nivel_insuficiente', datos: { causa: 'C1' } } },
      },
      { tipo: 'fin', n: 5, motivo: 'criterio' },
    ]);
  });

  it('marca como hechos solo los pasos que ocurrieron', () => {
    const v = (p: Parameters<typeof vista>[0], docs = false) => {
      const x = vista(p);
      (x.agente.estado as unknown as { fuentes: unknown[] }).fuentes = docs ? [{ tipo: 'documento' }] : [];
      return x;
    };
    expect([...pasosHechos(null, false)]).toEqual([]);
    expect([...pasosHechos(v({ entrevistas: [{ fuente: 'E1', cerrada: true }] }), false)]).toEqual([1, 2, 3]);
    expect([...pasosHechos(v({ entrevistas: [{ fuente: 'E1', cerrada: true }, { fuente: 'E2', cerrada: true }], terminado: true }), true)]).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...pasosHechos(v({ entrevistas: [{ fuente: 'E1', cerrada: true }] }, true), false)]).toEqual([1, 2, 3, 4]);
  });

  it('ordena las causas en las seis familias', () => {
    const grupos = causasPorEspina(
      [{ id: 'C1', enunciado: '', espina: 'materiales', origen: [], evidencia: [] }],
      [{ id: 'C1', nivel: 4, estado: 'explica_todo', principal: true } as never],
      'seis_m',
    );
    expect(grupos).toHaveLength(6);
    expect(grupos.find((g) => g.espina === 'materiales')?.causas).toEqual([{ id: 'C1', nivel: 4, estado: 'explica_todo', principal: true }]);
  });
});

describe('textos', () => {
  // Recorre ambos idiomas: misma forma, sin cadenas vacías.
  function hojas(o: unknown, ruta: string, salida: Map<string, unknown>) {
    if (o && typeof o === 'object') for (const [k, x] of Object.entries(o)) hojas(x, `${ruta}.${k}`, salida);
    else salida.set(ruta, o);
    return salida;
  }

  it('español e inglés tienen las mismas claves y ninguna cadena vacía', () => {
    const es = hojas(TEXTOS_CASO_ES, '', new Map());
    const en = hojas(TEXTOS_CASO_EN, '', new Map());
    expect([...en.keys()].sort()).toEqual([...es.keys()].sort());
    for (const [ruta, x] of [...es, ...en]) if (typeof x === 'string') expect(x.trim(), ruta).not.toBe('');
  });
});
