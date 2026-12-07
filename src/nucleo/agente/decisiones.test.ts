// Candado del núcleo protegido: lo que hoy deciden niveles, criterio y guardas, y las oraciones
// en español que ven el decisor y las grabaciones de DEMO_MODE, queda en una instantánea. Los
// cambios aditivos (claves para traducir) no pueden mover nada de esto.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { huellaDeEstado } from '../entregables/generar';
import { corpus, bateria } from './corpus';
import { criterioDeParo, esperaDelConsultor, evaluarCausas } from './criterio';
import { nivelesDe, vistaDe } from './estado';
import { revisarDecision, sinSalida } from './guardas';
import type { EstadoAgente } from './tipos';

function proyeccion(e: EstadoAgente) {
  const niveles = nivelesDe(e);
  const causas = evaluarCausas(e, niveles);
  const criterio = criterioDeParo(e, causas);
  return {
    niveles: Object.fromEntries([...niveles].map(([id, n]) => [id, { nivel: n.nivel, razones: n.razones, pendientes: n.pendientes, contradicha: n.contradicha }])),
    causas,
    criterio: { cumplido: criterio.cumplido, principal: criterio.principal, cumplidos: criterio.cumplidos, faltantes: criterio.faltantes },
    espera: esperaDelConsultor(e, causas, niveles, criterio),
    sinSalida: sinSalida(e, causas),
    guardas: bateria(e).map((d) => {
      const v = revisarDecision(e, d, causas);
      return { accion: d.accion, causa: d.causa, fuentes: d.fuentes, documento: d.documento, ...(v.ok ? { ok: true } : { ok: false, motivo: v.motivo, detalle: v.detalle }) };
    }),
    huella: createHash('sha256').update(huellaDeEstado(vistaDe(e, { sesionUsd: 0, globalUsd: 0, llamadasSesion: 0 }))).digest('hex'),
  };
}

describe('núcleo protegido', () => {
  it('las decisiones y sus oraciones no cambian', async () => {
    const todo = Object.fromEntries(corpus().map(([nombre, e]) => [nombre, proyeccion(e)]));
    await expect(JSON.stringify(todo, null, 1)).toMatchFileSnapshot('./__snapshots__/decisiones.json');
  });
});
