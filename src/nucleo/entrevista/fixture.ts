// Datos ficticios del taller para las pruebas de la entrevista guiada. No se usa en producción.
import { textoPregunta } from './plantillas';
import { abrirEntrevista, cerrarEntrevista, registrarPregunta, resolverPregunta } from './registro';
import type { Encuadre, EstadoEntrevista, IdCasilla } from './tipos';

export const ENCUADRE_TALLER: Encuadre = {
  quienPide: 'Dueña',
  objeto: 'las entregas de muebles',
  decision: 'Decidir qué corregir primero para volver a entregar a tiempo',
  alcance: 'Taller y almacén, de enero a la fecha; ventas queda fuera',
  roles: ['Jefe de taller', 'Encargada de compras y almacén'],
  documentos: ['Registro de recepciones de herraje'],
};

// Entrevista completa en una llamada: cada par es [casilla, respuesta | 'saltada' | 'no_se_sabe'].
export function entrevistaHecha(ent: EstadoEntrevista, fuente: string, rol: string, pares: [IdCasilla, string][]): void {
  abrirEntrevista(ent, { fuente, rol });
  for (const [casilla, r] of pares) {
    const q = registrarPregunta(ent, { casilla, plantilla: `es:${casilla}`, texto: textoPregunta(casilla, 'es', { objeto: ent.encuadre.objeto }), origen: 'plantilla' });
    resolverPregunta(ent, q.id, r === 'saltada' || r === 'no_se_sabe' ? { estado: r } : { estado: 'respondida', respuesta: r });
  }
  cerrarEntrevista(ent);
}
