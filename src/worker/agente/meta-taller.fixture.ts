// Solo para pruebas: API de Meta simulada para el caso del taller. Cada respuesta usa solo ids que
// están en el enum del esquema que manda el Worker (como el modelo real), así sirve a cualquier
// altura del caso: con una sola entrevista leída o con todas.
import { vi } from 'vitest';

type Cuerpo = { messages: { content: string }[]; response_format: { json_schema: { name: string; schema: unknown } } };

function idsDelEsquema(schema: unknown): Set<string> {
  const ids = new Set<string>();
  const recorrer = (n: unknown) => {
    if (n && typeof n === 'object') {
      const e = (n as { enum?: unknown }).enum;
      if (Array.isArray(e)) e.forEach((x) => typeof x === 'string' && ids.add(x));
      Object.values(n).forEach(recorrer);
    }
  };
  recorrer(schema);
  return ids;
}

const deAfirmaciones = (hay: Set<string>) => [...hay].filter((id) => /^[ED]\d-A\d{2}$/.test(id));

const responder = (datos: unknown) =>
  new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(datos) } }], usage: { prompt_tokens: 2000, completion_tokens: 500 } }), { status: 200 });

export function metaDelTaller(guion: object[] = [], otras: Record<string, unknown> = {}) {
  let n = 0;
  const f = vi.fn(async (_url: string, init: RequestInit) => {
    const cuerpo = JSON.parse(String(init.body)) as Cuerpo;
    const nombre = cuerpo.response_format.json_schema.name;
    const hay = idsDelEsquema(cuerpo.response_format.json_schema.schema);
    const texto = cuerpo.messages.map((m) => m.content).join('\n');
    // La primera de las preferidas que exista; si ninguna, sin evidencia (el código la vacía).
    const ev = (...preferidas: string[]) => preferidas.filter((id) => hay.has(id)).slice(0, 1);
    const c = (t: string, ...preferidas: string[]) => ({ texto: t, evidencia: ev(...preferidas) });
    if (nombre in otras) return responder(otras[nombre]);
    switch (nombre) {
      case 'analista': {
        const lineas = [...texto.matchAll(/^([ED]\d-\d{3}) \[T\d+ · [^\]]+\] (.+)$/gm)].slice(0, 3);
        return responder({
          afirmaciones: lineas.map(([, id, o]) => ({
            oraciones: [{ id, ancla: o.split(' ').slice(0, 4).join(' ') }],
            resumen: 'Resumen neutro.',
            tema: 'tema',
            tipo: 'testimonio_especifico',
            primera_mano: true,
            rasgos: [],
          })),
        });
      }
      case 'corroboracion': {
        // Relaciona la primera afirmación nueva con la primera de otra fuente, si la hay.
        const nuevas = [...hay].filter((id) => /^[ED]\d-A\d{2}$/.test(id));
        const a = texto.match(/\b([ED]\d-A\d{2})\b/g)?.at(-1) ?? nuevas[0];
        const b = nuevas.find((id) => id.slice(0, 2) !== a.slice(0, 2));
        return responder({ relaciones: b ? [{ a, b, tipo: 'corrobora' }] : [] });
      }
      case 'decision': {
        const d = guion[n++] ?? { accion: 'detenerse' };
        return responder({ fuentes: [], causa: 'ninguna', documento: '', justificacion: `Paso ${n}`, punteros: [], ...d });
      }
      case 'desviacion':
        return responder({
          esperado: c('Entregar a tiempo', 'E2-A01', 'E1-A01'),
          ocurre: c('Closets salen tarde', 'E2-A02', 'E1-A02'),
          desde_cuando: c('Desde marzo', 'E2-A01', 'E1-A02'),
          cuanto: c('Mucho'),
          contraste: c('Las mesas salen a tiempo', 'E3-A01', 'E2-A03'),
          ambito: 'operacion_fisica',
        });
      case 'es_no_es':
        return responder({
          filas: [
            { dimension: 'que', pregunta: 'Qué muebles', es: c('Closets', 'E2-A02'), no_es: c('Mesas', 'E3-A01', 'E2-A03'), distincion: c('Herraje', 'E3-A02', 'E2-A03'), cambio: c('Proveedor', 'D1-A03', 'E3-A03') },
            { dimension: 'cuando', pregunta: 'Desde cuándo', es: c('Desde marzo', 'E2-A01'), no_es: c('Antes', 'D1-A01', 'E2-A01'), distincion: c(''), cambio: c('') },
          ],
        });
      case 'causas':
        return responder({
          causas: [
            { enunciado: 'El herraje del proveedor nuevo tarda más', espina: 'materiales', origen: ['R1'], evidencia: ev('D1-A03', 'E3-A02') },
            { enunciado: 'El personal trabaja lento', espina: 'mano_de_obra', origen: [], evidencia: ev('E1-A01') },
          ],
        });
      case 'prueba':
        return responder({
          juicios: [
            { causa: 'C1', fila: 'R1', veredicto: 'explica', razon: 'Solo lo que lleva herraje', evidencia: ev('E3-A02', 'D1-A03') },
            { causa: 'C1', fila: 'R2', veredicto: 'explica', razon: 'Empieza con el cambio', evidencia: ev('D1-A03') },
            { causa: 'C2', fila: 'R1', veredicto: 'no_explica', razon: 'Las mesas salen', evidencia: ev('E3-A01', 'E2-A03') },
            { causa: 'C2', fila: 'R2', veredicto: 'explica', razon: 'Sin evidencia', evidencia: [] },
          ],
        });
      case 'sub_plan_carriles': {
        const ids = deAfirmaciones(hay);
        return responder({ acciones: (['interina', 'correctiva', 'preventiva'] as const).map((tipo, i) => ({ tipo, texto: `Acción ${tipo}`, responsable: 'otro', plazo: 'un_mes', esfuerzo: 'medio', punteros: ids.slice(i % ids.length, (i % ids.length) + 1) })) });
      }
      case 'sub_cinco_porques':
        return responder({ cadena: [{ pregunta: '¿Por qué?', respuesta: 'Porque el proveedor tarda', punteros: deAfirmaciones(hay).slice(0, 1) }] });
      case 'sub_campo_fuerzas':
        return responder({ fuerzas: [{ sentido: 'impulsa', texto: 'El registro mide el plazo', intensidad: 'alta', punteros: deAfirmaciones(hay).slice(0, 1) }] });
      case 'sub_indicadores':
        return responder({ indicadores: [{ nombre: 'Plazo de herraje', definicion: 'Días de entrega', formula: 'días / pedidos', unidad: 'días', linea_base: null, meta: 'Bajar el plazo en tres meses', plazo: 'tres meses', frecuencia: 'semanal', responsable: 'Compras', punteros: deAfirmaciones(hay).slice(0, 1) }] });
      case 'sub_resumen':
        return responder({ queEncontramos: 'El herraje del proveedor nuevo atrasa los muebles.', queDescartamos: 'Que el personal trabaje lento.', queSigue: 'Acordar plazos con el proveedor.' });
      case 'sub_verificacion_pdsa':
        return responder({ verificaciones: [] });
      default:
        throw new Error(`Esquema inesperado: ${nombre}`);
    }
  });
  vi.stubGlobal('fetch', f);
  return f;
}
