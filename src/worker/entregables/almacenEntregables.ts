// Persistencia de entregables en D1: una fila por agente, con huella, costo y marca demo.
import type { EntregablesCaso, EntregablesGuiados } from '../../nucleo/entregables/tipos';

export async function guardarEntregables(db: D1Database, e: EntregablesCaso | EntregablesGuiados): Promise<void> {
  await db
    .prepare(
      `INSERT INTO entregables (agente_id, huella, contenido, costo_usd, demo, generado_en)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(agente_id) DO UPDATE SET huella = excluded.huella, contenido = excluded.contenido,
         costo_usd = excluded.costo_usd, demo = excluded.demo, generado_en = excluded.generado_en`,
    )
    .bind(e.agenteId, e.huellaEstado, JSON.stringify(e), e.costoUsd, e.demo ? 1 : 0, e.generadoEn)
    .run();
}

export async function leerEntregables(db: D1Database, agenteId: string): Promise<EntregablesCaso | null> {
  const fila = await db.prepare('SELECT contenido FROM entregables WHERE agente_id = ?1').bind(agenteId).first<{ contenido: string }>();
  if (!fila) return null;
  try {
    const e = JSON.parse(fila.contenido) as EntregablesCaso | EntregablesGuiados;
    // Los del caso guiado (versión 2) tienen otra forma: este lector solo devuelve los de /api/agente.
    return e.version === 1 ? e : null;
  } catch {
    return null;
  }
}

export async function leerEntregablesGuiados(db: D1Database, agenteId: string): Promise<EntregablesGuiados | null> {
  const fila = await db.prepare('SELECT contenido FROM entregables WHERE agente_id = ?1').bind(agenteId).first<{ contenido: string }>();
  if (!fila) return null;
  try {
    const e = JSON.parse(fila.contenido) as EntregablesCaso | EntregablesGuiados;
    return e.version === 2 ? e : null;
  } catch {
    return null;
  }
}
