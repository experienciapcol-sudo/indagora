// Corpus de estados para las pruebas del núcleo protegido (solo pruebas, no se usa en producción):
// el taller en cada paso, variantes que tocan cada rama de las guardas y del criterio, y los
// siete casos recién creados. bateria(e) arma todas las decisiones que el decisor podría proponer.
import { VISTA_EJEMPLO, vistaEjemploHasta } from '../../client/agente/ejemplo';
import { CASO_CLINICA } from '../casos/evaluacion/clinica';
import { CASO_DESPACHO } from '../casos/evaluacion/despacho';
import { CASO_HOTEL } from '../casos/evaluacion/hotel';
import { CASO_IMPRENTA } from '../casos/evaluacion/imprenta';
import { CASO_PANADERIA } from '../casos/evaluacion/panaderia';
import { CASO_SOPORTE } from '../casos/evaluacion/soporte';
import { CASO_TALLER } from '../casos/taller';
import { vistaTaller, vistaTallerN2 } from '../entregables/fixture';
import { CASILLAS_WEISBORD, type Accion, type Decision, type EstadoAgente } from './tipos';
import { crearEstado } from './estado';

export const decision = (accion: Accion, extra: Partial<Decision> = {}): Decision => ({
  accion, fuentes: [], causa: null, documento: '', justificacion: '', punteros: [], ...extra,
});

export function bateria(e: EstadoAgente): Decision[] {
  const causas = [...e.causas.map((c) => c.id), 'C99'];
  return [
    decision('leer_fuentes'),
    decision('leer_fuentes', { fuentes: e.fuentes.map((f) => f.id) }),
    decision('leer_fuentes', { fuentes: ['E9'] }),
    ...e.fuentes.map((f) => decision('leer_fuentes', { fuentes: [f.id] })),
    decision('enunciar_desviacion'),
    decision('especificar_es_no_es'),
    decision('barrer_weisbord'),
    decision('generar_causas'),
    decision('probar_causas'),
    decision('disenar_verificacion'),
    decision('proponer_intervencion'),
    ...causas.flatMap((causa) => [decision('disenar_verificacion', { causa }), decision('proponer_intervencion', { causa })]),
    decision('solicitar_documento'),
    decision('solicitar_documento', { documento: 'Registro de recepciones de herraje' }),
    decision('solicitar_documento', { documento: 'Bitácora de mantenimiento' }),
    decision('detenerse'),
  ];
}

export function corpus(): [string, EstadoAgente][] {
  const lista: [string, EstadoAgente][] = [['ejemplo', structuredClone(VISTA_EJEMPLO.estado)]];
  for (let p = 0; p <= 9; p++) lista.push([`ejemplo-paso-${p}`, structuredClone(vistaEjemploHasta(p).estado)]);
  lista.push(['fixture-n3', vistaTaller().estado], ['fixture-n2', vistaTallerN2().estado]);

  const sinConfirmar = structuredClone(VISTA_EJEMPLO.estado);
  sinConfirmar.confirmadas = [];
  lista.push(['sin-confirmar', sinConfirmar]);

  const cronica = structuredClone(VISTA_EJEMPLO.estado);
  cronica.seleccion = { ...cronica.seleccion!, ruta: 'cronica', espinas: 'weisbord' };
  cronica.desviacion = { ...cronica.desviacion!, ambito: 'organizacional', contraste: { texto: '', evidencia: [] } };
  cronica.weisbord = CASILLAS_WEISBORD.map((casilla) =>
    casilla === 'estructura'
      ? { id: `W-${casilla}`, casilla, estado: 'brecha' as const, hallazgo: { texto: 'Compras decide sin consultar al taller', evidencia: ['E3-A02'] } }
      : { id: `W-${casilla}`, casilla, estado: 'sin_datos' as const, hallazgo: { texto: '', evidencia: [] } },
  );
  cronica.juicios = cronica.juicios.map((j) => ({ ...j, fila: 'W-estructura' }));
  lista.push(['cronica', cronica]);

  const sinWeisbord = structuredClone(cronica);
  sinWeisbord.weisbord = null;
  lista.push(['cronica-sin-barrido', sinWeisbord]);

  const contradicha = structuredClone(VISTA_EJEMPLO.estado);
  contradicha.afirmaciones = contradicha.afirmaciones.map((a) => (a.id === 'E3-A02' ? { ...a, contradice: ['E2-A03'] } : a));
  lista.push(['contradiccion', contradicha]);

  const sinDias = structuredClone(VISTA_EJEMPLO.estado);
  sinDias.presupuesto = { ...sinDias.presupuesto, dias: sinDias.presupuesto.diasMax };
  sinDias.solicitudes = [];
  lista.push(['dias-agotados', sinDias]);

  const casillaSinOracion = structuredClone(VISTA_EJEMPLO.estado);
  casillaSinOracion.desviacion = { ...casillaSinOracion.desviacion!, cuanto: { texto: 'Mucho', evidencia: [] } };
  lista.push(['casilla-sin-oracion', casillaSinOracion]);

  // C1 sostenida solo por un testimonio con corroboraciones sin confirmar: el criterio espera al consultor.
  const espera = structuredClone(VISTA_EJEMPLO.estado);
  espera.causas = espera.causas.map((c) => (c.id === 'C1' ? { ...c, evidencia: ['E2-A04'] } : c));
  espera.confirmadas = espera.confirmadas.filter((k) => !k.includes('E2-A04'));
  espera.intervenciones = [];
  lista.push(['espera-consultor', espera]);

  // Igual, y además C1 ya tiene verificación: ninguna acción de análisis queda admisible.
  const sinSalida = structuredClone(espera);
  sinSalida.verificaciones = [...sinSalida.verificaciones, { ...sinSalida.verificaciones[0], causa: 'C1' }];
  lista.push(['sin-salida', sinSalida]);

  for (const c of [CASO_TALLER, CASO_CLINICA, CASO_DESPACHO, CASO_HOTEL, CASO_IMPRENTA, CASO_PANADERIA, CASO_SOPORTE]) {
    lista.push([`caso-${c.id}`, crearEstado({ id: c.id, titulo: c.titulo, objetivo: c.objetivo, fuentes: c.fuentes })]);
  }
  return lista;
}
