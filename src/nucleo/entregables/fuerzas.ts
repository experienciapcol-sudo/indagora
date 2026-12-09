// Campo de fuerzas (Lewin): una opinión sí sirve aquí, porque prueba que alguien cree algo, y esa
// creencia empuja o frena el cambio. Se marca como creencia del rol, nunca como hecho.
import type { VistaAgente } from '../agente/tipos';
import { punterosDe, type Rechazos } from './revisar-sub';
import type { CampoFuerzas, Fuerza } from './tipos';

export function verificarFuerzas(
  vista: VistaAgente,
  cambio: string,
  propuestas: readonly Omit<Fuerza, 'creencia'>[],
  permitidos?: ReadonlySet<string>,
): { fuerzas: CampoFuerzas; rechazos: Rechazos } {
  const rechazos: Rechazos = [];
  const porId = new Map(vista.estado.afirmaciones.map((a) => [a.id, a]));
  const fuerzas: Fuerza[] = [];
  for (const p of propuestas) {
    const elemento = `Fuerza que ${p.sentido}: ${p.texto.trim().slice(0, 40)}`;
    if (!p.texto.trim()) continue;
    const punteros = punterosDe(vista, elemento, p.punteros, rechazos, permitidos);
    if (!punteros) continue;
    const afirmaciones = punteros.map((id) => porId.get(id)!);
    const soloOpinion = afirmaciones.every((a) => a.tipo === 'opinion');
    fuerzas.push({ sentido: p.sentido, texto: p.texto.trim(), intensidad: p.intensidad, creencia: soloOpinion ? afirmaciones[0].rol : null, punteros });
  }
  return { fuerzas: { cambio, fuerzas }, rechazos };
}
