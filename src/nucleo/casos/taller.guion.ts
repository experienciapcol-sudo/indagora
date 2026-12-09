// Guion del taller (ficticio): a qué casilla de herramienta iba cada pregunta original de las
// entrevistas, en orden. 'extra.otra' marca preguntas que no llenan una casilla (cierre, de oídas).
import type { Encuadre, IdCasilla } from '../entrevista/tipos';

export const ENCUADRE_TALLER: Encuadre = {
  quienPide: 'Dueña',
  objeto: 'las entregas de muebles',
  decision: 'Decidir qué corregir primero para volver a entregar a tiempo',
  alcance: 'Taller y almacén, de enero a la fecha; ventas queda fuera',
  roles: ['Jefe de taller', 'Encargada de compras y almacén'],
  documentos: ['Registro de recepciones de herraje'],
};

export const GUION_TALLER: Record<string, IdCasilla[]> = {
  // Dueña
  E1: [
    'desviacion.ocurre', 'desviacion.desdeCuando', 'es_no_es.que.es', 'es_no_es.cambio', 'ishikawa.maquinaria',
    'ishikawa.metodo', 'extra.otra', 'desviacion.contraste', 'ishikawa.materiales', 'extra.expectativa', 'extra.otra',
  ],
  // Jefe de taller
  E2: [
    'desviacion.ocurre', 'es_no_es.cuando.no_es', 'es_no_es.donde.es', 'es_no_es.que.es', 'es_no_es.cuanto.es',
    'extra.documentos', 'es_no_es.que.no_es', 'es_no_es.que.no_es', 'ishikawa.maquinaria', 'ishikawa.mano_de_obra',
    'ishikawa.materiales', 'ishikawa.metodo', 'extra.otra',
  ],
  // Encargada de compras y almacén
  E3: [
    'extra.otra', 'ishikawa.metodo', 'ishikawa.materiales', 'es_no_es.cambio', 'es_no_es.cuanto.no_es',
    'es_no_es.cuanto.es', 'extra.documentos', 'es_no_es.donde.es', 'desviacion.contraste', 'extra.otra',
    'ishikawa.materiales', 'weisbord.relaciones', 'extra.otra',
  ],
};
