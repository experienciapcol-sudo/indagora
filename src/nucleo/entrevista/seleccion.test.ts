import { describe, expect, it } from 'vitest';
import { VISTA_EJEMPLO } from '../../client/agente/ejemplo';
import type { CausaEvaluada } from '../agente/tipos';
import { calcularPareto } from '../entregables/pareto';
import { calcularNiveles } from '../niveles';
import { seleccionProgresiva, type EntradaSeleccion } from './seleccion';
import { RAZONES } from './simple';
import type { HerramientaSeleccionada } from './tipos';

const e = VISTA_EJEMPLO.estado;
const nivelesTaller = calcularNiveles(e.afirmaciones, new Set(e.confirmadas));
const sinPareto = { pareto: null, motivo: 'sin_cifras_en_citas' as const };
const estados = (s: HerramientaSeleccionada[]) => Object.fromEntries(s.map((x) => [x.herramienta, x.estado]));
const de = (s: HerramientaSeleccionada[], h: string) => s.find((x) => x.herramienta === h)!;
const causa = (c: Partial<CausaEvaluada> & { id: string }): CausaEvaluada => ({
  nivel: 2, estado: 'sin_probar', filasExplicadas: 0, filasTotales: 4, descartadaPor: [], contradicciones: [], verificacion: false, intervencion: false, principal: false, ...c,
});

const escenarios: Record<string, EntradaSeleccion> = {
  tallerCompleto: { desviacion: e.desviacion, niveles: nivelesTaller, rolesEntrevistados: 3, causas: VISTA_EJEMPLO.causas, pareto: calcularPareto(e.afirmaciones, nivelesTaller) },
  soloDuena: {
    desviacion: { ...e.desviacion!, desdeCuando: { texto: 'Desde marzo', evidencia: ['E1-A02'] }, contraste: { texto: 'Las mesas sí salen', evidencia: ['E1-A06'] } },
    niveles: calcularNiveles(e.afirmaciones.filter((a) => a.fuente === 'E1'), new Set()),
    rolesEntrevistados: 1, causas: [], pareto: sinPareto,
  },
  sinContraste: { desviacion: { ...e.desviacion!, contraste: { texto: '', evidencia: [] } }, niveles: nivelesTaller, rolesEntrevistados: 2, causas: [], pareto: sinPareto },
  sinDesviacion: { desviacion: null, niveles: new Map(), rolesEntrevistados: 0, causas: [], pareto: sinPareto },
  principalN2: { desviacion: e.desviacion, niveles: nivelesTaller, rolesEntrevistados: 2, causas: [causa({ id: 'C1', nivel: 2, estado: 'explica_todo', principal: true })], pareto: { pareto: null, motivo: 'una_sola_categoria' } },
};

describe('selección progresiva', () => {
  it('taller completo: Es/No Es elegida, Weisbord no aplica y plan con los tres tipos de acción', () => {
    const s = seleccionProgresiva(escenarios.tallerCompleto);
    expect(estados(s)).toMatchObject({
      desviacion: 'elegida', es_no_es: 'elegida', weisbord: 'no_aplica', ishikawa: 'elegida',
      tipos_accion: 'elegida', cinco_porques: 'elegida', campo_fuerzas: 'elegida',
      pdsa: 'elegida', smart: 'elegida', guia_incidente: 'elegida', informe: 'elegida',
    });
    expect(de(s, 'tipos_accion').razon).toEqual({ clave: 'causa_confirmada', datos: { causa: 'C1', nivel: 4 } });
    expect(de(s, 'pdsa').razon.datos).toEqual({ ids: ['C5'] });
    expect(de(s, 'ishikawa').razon.clave).toBe('ishikawa_6m');
    // Igual que en la corrida real del taller: las citas no traen cifras aptas para Pareto.
    expect(de(s, 'pareto')).toMatchObject({ estado: 'no_aplica', razon: { clave: 'pareto_sin_cifras' } });
  });

  it('solo con la dueña: el contraste es una opinión y Es/No Es queda candidata', () => {
    const s = seleccionProgresiva(escenarios.soloDuena);
    expect(de(s, 'es_no_es')).toMatchObject({ estado: 'candidata', razon: { clave: 'esnoes_solo_opinion' } });
    expect(de(s, 'weisbord').estado).toBe('candidata');
    expect(de(s, 'tipos_accion')).toMatchObject({ estado: 'no_aplica', razon: { clave: 'requiere_causa_confirmada' } });
    expect(de(s, 'pdsa').estado).toBe('no_aplica');
    expect(de(s, 'pareto')).toMatchObject({ estado: 'no_aplica', razon: { clave: 'pareto_sin_cifras' } });
  });

  it('con dos roles y sin contraste la ruta pasa a crónica: Weisbord elegida', () => {
    const s = seleccionProgresiva(escenarios.sinContraste);
    expect(de(s, 'es_no_es')).toMatchObject({ estado: 'no_aplica', razon: { clave: 'esnoes_sin_fecha_contraste' } });
    expect(de(s, 'weisbord')).toMatchObject({ estado: 'elegida', razon: { clave: 'weisbord_ruta_cronica' } });
  });

  it('sin desviación todavía: Es/No Es y Weisbord candidatas, Ishikawa con familias pendientes', () => {
    const s = seleccionProgresiva(escenarios.sinDesviacion);
    expect(de(s, 'es_no_es')).toMatchObject({ estado: 'candidata', razon: { clave: 'esnoes_falta_preguntar' } });
    expect(de(s, 'weisbord').estado).toBe('candidata');
    expect(de(s, 'ishikawa').razon.clave).toBe('ishikawa_pendiente');
  });

  it('una causa principal en N2 solo admite verificación', () => {
    const s = seleccionProgresiva(escenarios.principalN2);
    expect(de(s, 'tipos_accion').estado).toBe('no_aplica');
    expect(de(s, 'cinco_porques').estado).toBe('no_aplica');
    expect(de(s, 'pdsa')).toMatchObject({ estado: 'elegida', razon: { datos: { ids: ['C1'] } } });
    expect(de(s, 'pareto')).toMatchObject({ estado: 'candidata', razon: { clave: 'pareto_pocos_datos' } });
  });

  it('todas las razones que arma el código tienen texto en los dos idiomas', () => {
    for (const p of Object.values(escenarios)) {
      for (const x of seleccionProgresiva(p)) {
        expect(RAZONES.es[x.razon.clave], x.razon.clave).toBeTruthy();
        expect(RAZONES.en[x.razon.clave], x.razon.clave).toBeTruthy();
      }
    }
  });
});
