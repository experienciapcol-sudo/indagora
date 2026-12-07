import { describe, expect, it } from 'vitest';
import { VISTA_EJEMPLO } from '../../client/agente/ejemplo';
import { vistaDe } from '../agente/estado';

describe('regresión del taller', () => {
  it('la vista de ejemplo, recalculada por el código, sigue llegando a C1 en N4', () => {
    const v = vistaDe(VISTA_EJEMPLO.estado, VISTA_EJEMPLO.gasto);
    expect(v.criterio.principal).toBe('C1');
    expect(v.causas.find((c) => c.id === 'C1')!.nivel).toBe(4);
  });
});
