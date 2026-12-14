// Arnés de entrevista guiada REAL (gasta créditos de Meta). Solo corre con GUIADA=1 y llave en .dev.vars:
//   $env:GUIADA="1"; $env:TOPE_GUIADA_USD="5.5"; $env:REPETICIONES="3"; npx vitest run --config vitest.eval.config.ts scripts/arnes/guiada.eval.ts
// EMPRESAS: ids separados por coma (por omisión, las tres del Laboratorio). PARES: ninguno | todos.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { leerDevVars } from './arnes';
import { correrGuiada, EMPRESAS } from './guiada';

const baseDeWrangler = () => /"META_API_BASE_URL"\s*:\s*"([^"]+)"/.exec(readFileSync('wrangler.jsonc', 'utf8'))?.[1] ?? '';
const v = leerDevVars();
const listo = process.env.GUIADA === '1' && !!v.META_API_KEY;

it.skipIf(!listo)('arnés: entrevista guiada con empresas simuladas', async () => {
  const topeUsd = Number(process.env.TOPE_GUIADA_USD);
  if (!Number.isFinite(topeUsd) || topeUsd <= 0) throw new Error('Falta TOPE_GUIADA_USD (USD aprobados para esta corrida)');
  const { corridas, tabla, gastadoUsd } = await correrGuiada({
    vars: { META_API_KEY: v.META_API_KEY, META_API_BASE_URL: v.META_API_BASE_URL || baseDeWrangler() },
    empresas: process.env.EMPRESAS ? process.env.EMPRESAS.split(',') : EMPRESAS,
    repeticiones: Math.max(1, Number(process.env.REPETICIONES ?? 3) || 3),
    pares: process.env.PARES === 'todos' ? 'todos' : 'ninguno',
    topeUsd,
  });
  console.log(tabla);
  console.log(`Gastado: ${gastadoUsd.toFixed(4)} USD de ${topeUsd}`);
  expect(corridas.length).toBeGreaterThan(0);
}, 6 * 3_600_000);
