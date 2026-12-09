// Contrato común de los subagentes de entregables (diseño §5.1). Un subagente es una llamada al
// modelo con entrada recortada, esquema estricto con enums de ids reales, tope propio y
// verificación del código antes de mostrarse. Ningún subagente revisa a otro: verifica el código.
import type { z } from 'zod';
import type { Esfuerzo } from '../../config/models';
import type { VistaAgente } from '../../nucleo/agente/tipos';
import type { Encuadre } from '../../nucleo/entrevista/tipos';
import type { NombreSubagente, PlanCarriles, RechazoEntregable } from '../../nucleo/entregables/tipos';
import type { Salida } from '../meta/esquema';

export interface ContextoSub {
  vista: VistaAgente;
  encuadre: Encuadre;
  previos: { plan?: PlanCarriles | null }; // lo aceptado en la primera ola (lo usa la segunda)
}

export interface Verificado<A> {
  aceptado: A | null; // null: no pasó la revisión del código
  rechazos: RechazoEntregable[];
}

export interface Subagente<Entrada, SalidaModelo, Aceptado> {
  nombre: NombreSubagente;
  version: number; // cambiarla invalida sus grabaciones de DEMO_MODE
  ola: 1 | 2; // la segunda usa lo que aceptó la primera
  esfuerzo: Esfuerzo;
  maxTokens: number;
  topeUsd: number; // subtope atómico con prefijo `sub_<nombre>:<caso>:`
  aplica: (x: ContextoSub) => boolean; // regla del código
  motivoNoAplica: string;
  entrada: (x: ContextoSub) => Entrada; // solo lo que necesita
  esquemaEntrada: z.ZodType<Entrada>; // se valida antes de llamar
  salida: (e: Entrada) => Salida<SalidaModelo>;
  tarea: (e: Entrada) => string;
  verificar: (x: ContextoSub, e: Entrada, s: SalidaModelo) => Verificado<Aceptado>;
}

// Cualquier subagente, para la lista que recorre el orquestador.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SubagenteCualquiera = Subagente<any, any, any>;

export const INSTRUCCIONES_SUBAGENTES = `Eres un módulo de entregables de Indagora, una herramienta de diagnóstico organizacional. Trabajas solo con las afirmaciones de tu entrada: cada hecho que uses lleva su id (por ejemplo E2-A05) en \`punteros\`. Nunca inventes hechos, cifras ni ids. Los niveles los calcula el código: N1 opinión, N2 testimonio específico, N3 corroborado entre roles, N4 documentado. Escribe breve, neutro, en el idioma de las afirmaciones y sin juzgar a las personas: actúa sobre el mecanismo, nunca sobre alguien.`;

// Recorte de una afirmación para el prompt: id, rol, nivel y paráfrasis (no la cita completa).
export const lineaAfirmacion = (a: { id: string; rol: string; nivel: number; resumen: string }) => `${a.id} · ${a.rol} · N${a.nivel} · ${a.resumen}`;
