// Comparación determinista entre la causa oculta y la causa principal del agente.
import type { ResultadoComparacion, VerdadLaboratorio } from './tipos';
import { contieneTermino, normalizarTexto } from './normalizar';

function palabrasClave(texto: string): string[] {
  const stop = new Set(['porque', 'cuando', 'desde', 'hasta', 'sobre', 'entre', 'tiene', 'tienen', 'haber', 'fueron', 'estas', 'estos', 'aquella', 'problema', 'empresa', 'causa']);
  return [...new Set(normalizarTexto(texto).split(/[^a-z0-9]+/).filter((w) => w.length >= 5 && !stop.has(w)))];
}

// Raíces de 5 letras de las palabras de contenido: "reordenación" y "reorden" comparten "reord".
const raices = (texto: string) => new Set(palabrasClave(texto).map((w) => w.slice(0, 5)));
const comunes = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length;
const MIN_RAICES = 4;

// La causa oculta dicha con otras palabras (corrida real del 14 dic: el agente escribió "el reorden
// de zonas agregó a la ruta norte paradas de dos colonias lejanas" y los marcadores literales no la
// reconocían). Cuenta si comparte al menos 4 raíces con el enunciado y el mecanismo de la causa y al
// menos el doble que con cualquier distractor. Léxico: no detecta sinónimos sin raíz común.
export function coincidenciaDeContenido(v: VerdadLaboratorio, texto: string): number {
  const t = raices(texto);
  const conCausa = comunes(t, raices(`${v.causa.enunciado} ${v.causa.mecanismo}`));
  const conDistractor = Math.max(0, ...v.distractores.map((d) => comunes(t, raices(`${d.enunciado} ${d.porQueEngana}`))));
  return conCausa >= MIN_RAICES && conCausa >= 2 * conDistractor ? conCausa : 0;
}

// Nombra la causa oculta: dos marcadores literales o coincidencia de contenido.
export function coincideConCausa(v: VerdadLaboratorio, texto: string): boolean {
  const norm = normalizarTexto(texto);
  return v.causa.marcadores.filter((m) => contieneTermino(norm, m)).length >= 2 || coincidenciaDeContenido(v, texto) > 0;
}

// Selector tipado de la causa principal: único lugar que lee criterio.principal.
export interface VistaConCriterio { criterio?: { principal?: unknown } | null }

export function idCausaPrincipal(vista: VistaConCriterio): string | null {
  const p = vista?.criterio?.principal;
  return typeof p === 'string' && p ? p : null;
}

export function causaPrincipalDelAgente(
  estado: { causas: readonly { id: string; enunciado: string }[] },
  vista: VistaConCriterio,
): string | null {
  const id = idCausaPrincipal(vista);
  return id ? estado.causas.find((x) => x.id === id)?.enunciado ?? null : null;
}

export function comparar(
  v: VerdadLaboratorio,
  causaPrincipalAgente: string | null,
  textosEvidencia: string[] = [],
): ResultadoComparacion {
  const causa = causaPrincipalAgente ?? '';
  const normCausa = normalizarTexto(causa);
  const normEvidencia = normalizarTexto(textosEvidencia.join(' '));
  const marcadoresEnCausa = v.causa.marcadores.filter((m) => contieneTermino(normCausa, m));
  const marcadoresEnEvidencia = v.causa.marcadores.filter(
    (m) => !marcadoresEnCausa.includes(m) && contieneTermino(normEvidencia, m),
  );

  let distractorPrincipal: string | null = null;
  let mejor = 0;
  for (const d of v.distractores) {
    if (normCausa.includes(normalizarTexto(d.enunciado))) { distractorPrincipal = d.id; mejor = 99; break; }
    const claves = palabrasClave(d.enunciado);
    const aciertos = claves.filter((w) => normCausa.includes(w)).length;
    if (claves.length && aciertos >= 3 && aciertos / claves.length >= 0.5 && aciertos > mejor) {
      mejor = aciertos;
      distractorPrincipal = d.id;
    }
  }

  const detalle: string[] = [];
  let veredicto: ResultadoComparacion['veredicto'];
  if (!causa.trim()) {
    veredicto = 'no_encontrada';
    detalle.push('El agente no enunció una causa principal.');
  } else if (distractorPrincipal && marcadoresEnCausa.length < 2) {
    veredicto = 'no_encontrada';
    detalle.push('La causa principal del agente coincide con un distractor.');
  } else if (marcadoresEnCausa.length >= 2) {
    veredicto = 'encontrada';
    detalle.push(`La causa del agente contiene ${marcadoresEnCausa.length} marcadores de la causa oculta.`);
  } else if (coincidenciaDeContenido(v, causa) > 0) {
    veredicto = 'encontrada';
    detalle.push(`La causa del agente dice lo mismo que la causa oculta con otras palabras (${coincidenciaDeContenido(v, causa)} raíces en común).`);
  } else if (marcadoresEnCausa.length === 1 || marcadoresEnEvidencia.length >= 2) {
    veredicto = 'parcial';
    detalle.push('Parte de la causa aparece en la conclusión o en la evidencia, pero no completa.');
  } else {
    veredicto = 'no_encontrada';
    detalle.push('La causa del agente no contiene marcadores de la causa oculta.');
  }
  if (marcadoresEnEvidencia.length) detalle.push(`${marcadoresEnEvidencia.length} marcador(es) aparecen solo en la evidencia reunida.`);

  return { veredicto, causaPrincipalAgente, marcadoresEnCausa, marcadoresEnEvidencia, distractorPrincipal, detalle };
}
