// Niveles de evidencia, calculados por código (regla del producto, editable):
// N1 opinión, de oídas o generalización sin dato concreto; N2 testimonio específico de primera mano;
// N3 dos testimonios N2 de fuentes y roles distintos que se corroboran; N4 documentado.
// El modelo solo propone corroboraciones; el consultor las confirma con un clic. Con una sola
// fuente nada pasa de N2.
import type { Afirmacion, ClaveTexto, Nivel, NivelCalculado } from './tipos';

export const NOMBRE_NIVEL: Record<Nivel, string> = {
  0: 'sin explorar',
  1: 'opinión',
  2: 'testimonio específico',
  3: 'corroborado entre roles',
  4: 'documentado',
};

export const clavePar = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

const normalRol = (r: string) => r.trim().toLowerCase().replace(/\s+/g, ' ');

// Cada razón va con su clave (razonesClave, mismo orden) para traducirla; la oración no cambia.
type Base = { nivel: Nivel; razones: string[]; razonesClave: ClaveTexto[] };
const base = (nivel: Nivel, razon: string, clave: ClaveTexto): Base => ({ nivel, razones: [razon], razonesClave: [clave] });

export function nivelBase(a: Afirmacion): Base {
  if (a.tipoFuente === 'documento') {
    // Un "documento" con apuntes del consultor o con un dicho de oídas no es un registro.
    const dicho = a.alertas.find((x) => x.tipo === 'de_oidas');
    if (dicho) return base(1, `documento con un dicho de oídas ("${dicho.marcador}")`, { clave: 'nivel.documento_de_oidas', datos: { marcador: dicho.marcador } });
    if (a.modalidad === 'notas' && a.tipo === 'testimonio_especifico' && a.especificidad.length > 0) {
      return base(2, 'apuntes del consultor sobre un documento, no literales: máximo N2', { clave: 'nivel.documento_notas' });
    }
    return a.tipo === 'testimonio_especifico' && a.especificidad.length > 0
      ? base(4, `registro documental con dato concreto (${a.especificidad.join(', ')})`, { clave: 'nivel.documento_con_dato', datos: { datos: a.especificidad } })
      : base(1, 'documento sin un dato concreto', { clave: 'nivel.documento_sin_dato' });
  }
  const oidas = a.alertas.find((x) => x.tipo === 'de_oidas');
  if (!a.primeraMano || oidas) {
    return oidas
      ? base(1, `de oídas ("${oidas.marcador}"): lo sabe por otros`, { clave: 'nivel.de_oidas', datos: { marcador: oidas.marcador } })
      : base(1, 'de oídas: no lo vivió de primera mano', { clave: 'nivel.no_primera_mano' });
  }
  if (a.tipo === 'opinion') return base(1, 'opinión: juicio general sin hechos narrados', { clave: 'nivel.opinion' });
  // "todos" y "todas" aparecen en testimonios concretos ("todos los closets esperan el herraje"): no bajan el nivel.
  const generaliza = a.alertas.find((x) => x.tipo === 'generalizacion' && !/^tod[oa]s$/i.test(x.marcador));
  if (generaliza && a.especificidad.length === 0) {
    return base(1, `generaliza ("${generaliza.marcador}") sin un dato concreto (cuándo, cuánto)`, { clave: 'nivel.generaliza', datos: { marcador: generaliza.marcador } });
  }
  const r = a.especificidad.length
    ? base(2, `testimonio de primera mano con dato concreto (${a.especificidad.join(', ')})`, { clave: 'nivel.testimonio_con_dato', datos: { datos: a.especificidad } })
    : base(2, 'testimonio de primera mano de un hecho concreto', { clave: 'nivel.testimonio' });
  if (a.modalidad === 'notas') {
    r.razones.push('notas del consultor, no literales: máximo N2');
    r.razonesClave.push({ clave: 'nivel.notas_maximo_n2' });
  }
  return r;
}

export function calcularNiveles(afirmaciones: readonly Afirmacion[], confirmadas: ReadonlySet<string>): Map<string, NivelCalculado> {
  const porId = new Map(afirmaciones.map((a) => [a.id, a]));
  const base = new Map(afirmaciones.map((a) => [a.id, nivelBase(a)]));
  const res = new Map<string, NivelCalculado>(
    afirmaciones.map((a) => {
      const b = base.get(a.id)!;
      return [a.id, { nivel: b.nivel, razones: [...b.razones], razonesClave: [...b.razonesClave], pendientes: [], contradicha: false }];
    }),
  );

  for (const [clave, [a, b]] of pares(afirmaciones, porId, 'corrobora')) {
    const na = base.get(a.id)!.nivel;
    const nb = base.get(b.id)!.nivel;
    // Sube solo el testimonio N2 de entrevista; a qué nivel, según la otra fuente.
    const destino = (x: Afirmacion, nx: Nivel, y: Afirmacion, ny: Nivel): Nivel | null => {
      // Las notas del consultor no son literales: nunca pasan de N2, ni siquiera corroboradas.
      if (x.tipoFuente !== 'entrevista' || x.modalidad === 'notas' || nx !== 2) return null;
      if (y.tipoFuente === 'documento') return ny === 4 ? 4 : null;
      return ny === 2 && x.fuente !== y.fuente && normalRol(x.rol) !== normalRol(y.rol) ? 3 : null;
    };
    const subeA = destino(a, na, b, nb);
    const subeB = destino(b, nb, a, na);
    if (subeA === null && subeB === null) continue;
    const confirmada = confirmadas.has(clave);
    for (const [x, y, sube] of [[a, b, subeA], [b, a, subeB]] as const) {
      const r = res.get(x.id)!;
      if (!confirmada) {
        r.pendientes.push(clave);
      } else if (sube !== null && sube > r.nivel) {
        r.nivel = sube;
        r.razones.push(sube === 4 ? `documentado por ${y.id} (confirmado por el consultor)` : `corroborado por ${y.id}, de otro rol (confirmado por el consultor)`);
        r.razonesClave.push({ clave: sube === 4 ? 'nivel.documentado_por' : 'nivel.corroborado_por', datos: { id: y.id } });
      }
    }
  }

  for (const [, [a, b]] of pares(afirmaciones, porId, 'contradice')) {
    for (const [x, y] of [[a, b], [b, a]] as const) {
      const r = res.get(x.id)!;
      r.contradicha = true;
      r.razones.push(`contradicha por ${y.id}`);
      r.razonesClave.push({ clave: 'nivel.contradicha_por', datos: { id: y.id } });
    }
  }

  for (const r of res.values()) {
    const n = r.pendientes.length;
    if (n === 1) {
      r.razones.push('1 corroboración propuesta espera la confirmación del consultor');
      r.razonesClave.push({ clave: 'nivel.una_pendiente' });
    }
    if (n > 1) {
      r.razones.push(`${n} corroboraciones propuestas esperan la confirmación del consultor`);
      r.razonesClave.push({ clave: 'nivel.varias_pendientes', datos: { n } });
    }
  }
  return res;
}

// Pares únicos (sin importar quién señaló a quién) entre afirmaciones que existen.
function pares(afirmaciones: readonly Afirmacion[], porId: Map<string, Afirmacion>, campo: 'corrobora' | 'contradice'): Map<string, [Afirmacion, Afirmacion]> {
  const salida = new Map<string, [Afirmacion, Afirmacion]>();
  for (const a of afirmaciones) {
    for (const id of a[campo]) {
      const b = porId.get(id);
      if (!b || b.id === a.id) continue;
      const clave = clavePar(a.id, b.id);
      if (!salida.has(clave)) salida.set(clave, a.id < b.id ? [a, b] : [b, a]);
    }
  }
  return salida;
}
