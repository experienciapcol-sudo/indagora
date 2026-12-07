// Catálogo de herramientas: una herramienta solo existe si una regla del código puede elegirla
// y si tiene una fuente publicada. Los nombres en pantalla viven en simple.ts.
import { CASILLAS_WEISBORD, ESPINAS_6M } from '../agente/tipos';
import type { CasillaCatalogo, Espinas, HerramientaCatalogo, IdCasilla, IdHerramienta, Peso } from './tipos';

const casillas = (h: string, claves: readonly string[], peso: (clave: string) => Peso): CasillaCatalogo[] =>
  claves.map((k) => ({ id: `${h}.${k}`, peso: peso(k) }));
const fijo = (p: Peso) => () => p;

// Kepner y Tregoe: lo que decide la ruta y genera causas pesa 3; las distinciones que prueban
// causas, 2; lo que solo da cobertura, 1.
const PESO_DESVIACION: Record<string, Peso> = { ocurre: 3, esperado: 3, desdeCuando: 3, cuanto: 2, contraste: 3 };
const CLAVES_ES_NO_ES = ['que.es', 'que.no_es', 'donde.es', 'donde.no_es', 'cuando.es', 'cuando.no_es', 'cuanto.es', 'cuanto.no_es', 'cambio'];
const pesoEsNoEs = (k: string): Peso => (k === 'cambio' ? 3 : k.startsWith('donde.') ? 1 : 2);

export const CATALOGO: readonly HerramientaCatalogo[] = [
  { id: 'desviacion', grupo: 'causa', autores: 'Kepner & Tregoe', obra: 'The Rational Manager', anio: 1965, enEntrevista: true, casillas: casillas('desviacion', Object.keys(PESO_DESVIACION), (k) => PESO_DESVIACION[k]) },
  { id: 'es_no_es', grupo: 'causa', autores: 'Kepner & Tregoe', obra: 'The Rational Manager', anio: 1965, enEntrevista: true, casillas: casillas('es_no_es', CLAVES_ES_NO_ES, pesoEsNoEs) },
  { id: 'weisbord', grupo: 'causa', autores: 'Weisbord', obra: 'Organizational diagnosis: Six places to look for trouble with or without a theory (Group & Organization Studies 1[4])', anio: 1976, enEntrevista: true, casillas: casillas('weisbord', CASILLAS_WEISBORD, fijo(2)) },
  { id: 'ishikawa', grupo: 'causa', autores: 'Ishikawa', obra: 'Guide to Quality Control', anio: 1976, enEntrevista: true, casillas: casillas('ishikawa', ESPINAS_6M, fijo(1)) },
  { id: 'pareto', grupo: 'causa', autores: 'Juran', obra: 'Quality Control Handbook', anio: 1951, enEntrevista: true, casillas: casillas('pareto', ['conteos'], fijo(1)) },
  { id: 'tipos_accion', grupo: 'decidir', autores: 'Kepner & Tregoe', obra: 'The New Rational Manager', anio: 1981, enEntrevista: false, casillas: casillas('tipos_accion', ['interina', 'correctiva', 'preventiva'], fijo(1)) },
  { id: 'cinco_porques', grupo: 'decidir', autores: 'Ohno', obra: 'Toyota Production System', anio: 1988, enEntrevista: false, casillas: casillas('cinco_porques', ['porque_1', 'porque_2', 'porque_3', 'porque_4', 'porque_5'], fijo(1)) },
  { id: 'campo_fuerzas', grupo: 'decidir', autores: 'Lewin', obra: 'Field Theory in Social Science', anio: 1951, enEntrevista: false, casillas: casillas('campo_fuerzas', ['impulsan', 'frenan'], fijo(1)) },
  { id: 'pdsa', grupo: 'medir', autores: 'Deming', obra: 'The New Economics', anio: 1993, enEntrevista: false, casillas: casillas('pdsa', ['planear', 'hacer', 'estudiar', 'actuar'], fijo(1)) },
  { id: 'smart', grupo: 'medir', autores: 'Doran', obra: "There's a S.M.A.R.T. way to write management's goals and objectives (Management Review 70[11])", anio: 1981, enEntrevista: false, casillas: casillas('smart', ['especifico', 'medible', 'alcanzable', 'relevante', 'plazo'], fijo(1)) },
  { id: 'guia_incidente', grupo: 'motor', autores: 'Flanagan; Glaser & Strauss', obra: 'The critical incident technique (Psychological Bulletin 51[4]); The Discovery of Grounded Theory (1967)', anio: 1954, enEntrevista: false, casillas: [] },
  { id: 'informe', grupo: 'motor', autores: 'Block', obra: 'Flawless Consulting', anio: 1981, enEntrevista: false, casillas: [] },
];

export const herramientaDe = (id: IdHerramienta): HerramientaCatalogo => CATALOGO.find((h) => h.id === id)!;

// Casillas de una herramienta para este caso: el Ishikawa cambia de espinas según el ámbito.
export function casillasDe(id: IdHerramienta, espinas: Espinas): CasillaCatalogo[] {
  if (id === 'ishikawa' && espinas === 'weisbord') return casillas('ishikawa', CASILLAS_WEISBORD, fijo(1));
  return herramientaDe(id).casillas;
}

// Entrevista inicial, en orden: Kepner y Tregoe (1965) para la desviación y el cambio;
// Block (1981) para la expectativa del cliente.
export const SECUENCIA_INICIAL: readonly IdCasilla[] = [
  'desviacion.ocurre', 'desviacion.esperado', 'desviacion.desdeCuando', 'desviacion.cuanto', 'desviacion.contraste',
  'es_no_es.cambio', 'extra.documentos', 'extra.expectativa',
];
