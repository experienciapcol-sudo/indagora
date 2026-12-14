import { describe, expect, it } from 'vitest';
import { CASOS_PREPARADOS } from './casos';
import { coincideConCausa, comparar } from './comparar';

describe('comparar', () => {
  const verdad = CASOS_PREPARADOS[0].verdad;
  it('causa con marcadores → encontrada', () => {
    const r = comparar(verdad, 'El aviso no llega porque la plataforma Avisamed usa el teléfono viejo de la ficha.');
    expect(r.veredicto).toBe('encontrada');
    expect(r.marcadoresEnCausa.length).toBe(3);
  });
  it('causa que es un distractor → no encontrada con distractorPrincipal', () => {
    const r = comparar(verdad, 'Los pacientes se volvieron irresponsables y ya no confirman.');
    expect(r.veredicto).toBe('no_encontrada');
    expect(r.distractorPrincipal).toBe('X1');
  });
  it('marcadores solo en la evidencia → parcial', () => {
    const r = comparar(verdad, 'Hay un problema con los avisos a los pacientes.', ['La plataforma Avisamed mandó al teléfono viejo de la ficha y el aviso no llega.']);
    expect(r.veredicto).toBe('parcial');
    expect(r.marcadoresEnEvidencia.length).toBeGreaterThanOrEqual(2);
  });
  it('sin causa del agente → no encontrada', () => {
    expect(comparar(verdad, null).veredicto).toBe('no_encontrada');
  });
});

// Corrida real del 14 dic (arnés guiado, mensajería): el agente concluyó la causa con otras palabras
// y el comparador por frases exactas la daba por no encontrada.
describe('comparar: coincidencia de contenido además de marcadores literales', () => {
  const mensajeria = CASOS_PREPARADOS.find((c) => c.caso.id === 'lab-mensajeria')!;
  const dental = CASOS_PREPARADOS.find((c) => c.caso.id === 'lab-clinica-dental')!;

  it('una paráfrasis fiel de la causa plantada cuenta como encontrada', () => {
    const r = comparar(mensajeria.verdad, 'El reorden de zonas de marzo agrego a la ruta norte paradas de dos colonias lejanas y alargo su recorrido, por lo que no cierra a tiempo.');
    expect(r.veredicto).toBe('encontrada');
  });
  it('las otras candidatas de esa corrida no cuentan', () => {
    expect(comparar(mensajeria.verdad, 'La carga diaria de paradas entre semana supera las que se alcanzan a entregar en la jornada, por eso quedan seis o siete paquetes y el sabado con menos paradas si cierra.').veredicto).not.toBe('encontrada');
    expect(comparar(mensajeria.verdad, 'La moto mas vieja asignada a la ruta presenta fallas y estuvo parada un dia en marzo, lo que reduce su capacidad de reparto.').veredicto).not.toBe('encontrada');
  });
  it('un distractor dicho con otras palabras sigue sin contar', () => {
    expect(comparar(mensajeria.verdad, 'Las motos ya están viejas y se descomponen seguido, por eso no se termina la ruta.').veredicto).not.toBe('encontrada');
    expect(comparar(dental.verdad, 'Los pacientes se volvieron irresponsables y apartan citas sin compromiso.').veredicto).not.toBe('encontrada');
  });
  it('coincideConCausa lo usa la revelación para las candidatas', () => {
    expect(coincideConCausa(mensajeria.verdad, 'El reorden de zonas de marzo agrego a la ruta norte paradas de dos colonias lejanas y alargo su recorrido.')).toBe(true);
    expect(coincideConCausa(mensajeria.verdad, 'El repartidor nuevo es lento.')).toBe(false);
  });
});
