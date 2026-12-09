// Tipos de la entrevista guiada: encuadre, preguntas registradas, catálogo y casillas.
// Código puro: sin red, sin D1 y sin APIs del navegador.
import type { ClaveTexto, Nivel } from '../tipos';

export const IDS_HERRAMIENTA = [
  'desviacion', 'es_no_es', 'weisbord', 'ishikawa', 'pareto',
  'tipos_accion', 'cinco_porques', 'campo_fuerzas', 'pdsa', 'smart', 'guia_incidente', 'informe',
] as const;
export type IdHerramienta = (typeof IDS_HERRAMIENTA)[number];
export type GrupoHerramienta = 'causa' | 'decidir' | 'medir' | 'motor';

// `${herramienta}.${clave}`: 'desviacion.ocurre', 'es_no_es.que.no_es', 'ishikawa.materiales'.
// 'extra.*' son preguntas de la entrevista inicial que no llenan casillas de herramienta.
export type IdCasilla = string;
export type Peso = 1 | 2 | 3;
export type Espinas = 'seis_m' | 'weisbord';
export type Idioma = 'es' | 'en';

export interface CasillaCatalogo {
  id: IdCasilla;
  peso: Peso;
}

export interface HerramientaCatalogo {
  id: IdHerramienta;
  grupo: GrupoHerramienta;
  autores: string;
  obra: string;
  anio: number;
  // true: sus casillas se llenan con las entrevistas y cuentan para la siguiente pregunta.
  enEntrevista: boolean;
  casillas: CasillaCatalogo[];
}

// Texto que arma el código: una clave y sus datos. La interfaz lo traduce (simple.ts).
export type { ClaveTexto } from '../tipos';

export type EstadoHerramienta = 'elegida' | 'candidata' | 'no_aplica';

export interface HerramientaSeleccionada {
  herramienta: IdHerramienta;
  estado: EstadoHerramienta;
  razon: ClaveTexto;
}

// Block (1981), fase de contratación; Schein (1999), cliente de contacto y cliente principal.
export interface Encuadre {
  quienPide: string; // rol de quien pide el diagnóstico: es la persona de la entrevista inicial
  objeto: string; // "las entregas de muebles": se inserta en las plantillas
  decision: string; // qué quiere decidir el cliente con el diagnóstico
  alcance: string; // área, periodo y qué queda fuera
  roles: string[]; // personas con las que se puede hablar
  documentos: string[]; // registros que existen
}

export type EstadoPregunta = 'pendiente' | 'respondida' | 'saltada' | 'no_se_sabe';

export interface PreguntaRegistrada {
  id: string; // Q-E2-03
  fuente: string; // E2
  casilla: IdCasilla;
  plantilla: string; // 'es:desviacion.ocurre'
  texto: string; // la pregunta tal como se hizo
  estado: EstadoPregunta;
  respuesta: string | null; // solo en 'respondida'
  turnoRespuesta: number | null; // turno de la respuesta en la fuente armada
  origen: 'plantilla' | 'editada' | 'grabada'; // grabada: sale de una transcripción ya hecha (demo)
}

export interface EntrevistaRegistrada {
  fuente: string;
  rol: string;
  etiqueta: string; // etiqueta de hablante en la fuente: hasta 4 palabras (segmentar.ts)
  cerrada: boolean;
}

export type PasoFlujo = 'encuadre' | 'inicial' | 'herramientas' | 'roles' | 'diagnostico' | 'entregables';

export interface EstadoEntrevista {
  version: 1;
  encuadre: Encuadre;
  paso: PasoFlujo;
  entrevistas: EntrevistaRegistrada[];
  preguntas: PreguntaRegistrada[];
  entrevistaAbierta: string | null; // id de la fuente en curso
  modo: 'real' | 'practica';
  // Caso de demostración: cada entrevista se carga de la transcripción original del caso.
  guion?: 'taller';
  // Práctica con empresa simulada: id del caso preparado (público). La verdad nunca entra aquí.
  practica?: string;
}

export interface CasillaEvaluada {
  id: IdCasilla;
  peso: Peso;
  evidencia: string[]; // ids de afirmaciones
  nivel: Nivel; // el mayor nivel entre su evidencia
  puntos: 0 | 1 | 2 | 3;
  noSeSabe: boolean; // vacía y alguien contestó "no se sabe"
  porAnalizar: boolean; // hay una respuesta cuya fuente aún no se lee
  roles: string[]; // roles de los que viene la evidencia
}

export interface Completitud {
  herramienta: IdHerramienta;
  casillas: CasillaEvaluada[];
  porcentaje: number; // 0 a 1
  minimo: boolean; // tiene lo que el criterio de paro pide para usarla
}
