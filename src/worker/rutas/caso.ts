// Rutas del caso guiado por la entrevista. El navegador solo manda lo que hizo el consultor; el
// estado vive en D1 y solo lo cambia el Worker. Las acciones del método las dispara el código
// (puntos de control) o el decisor (diagnóstico), y todas pasan por las mismas guardas.
//   POST /api/caso                         crea un caso (encuadre propio o el guion del taller)
//   GET  /api/caso/:id                     vista completa (?idioma=es|en)
//   GET  /api/caso/:id/siguiente           siguiente pregunta y sugerencias
//   POST /api/caso/:id/entrevista          abre la siguiente entrevista
//   POST /api/caso/:id/pregunta            registra una pregunta con su respuesta
//   POST /api/caso/:id/cerrar-entrevista   cierra la entrevista y corre el punto de control
//   POST /api/caso/:id/documento           agrega un documento y corre el punto de control
//   POST /api/caso/:id/confirmar           confirma o retira una corroboración
//   POST /api/caso/:id/diagnostico/paso    un paso del diagnóstico (decide el modelo)
//   POST /api/caso/:id/entregables         corre los subagentes (o devuelve lo guardado si nada cambió)
//   GET  /api/caso/:id/entregables         lo guardado, con aviso si el caso cambió después
//   POST /api/caso/:id/simular             práctica: la persona simulada responde una pregunta
//   GET  /api/caso/:id/revelacion          práctica: la causa plantada, solo con el diagnóstico terminado
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { agregarFuente, crearEstado, PRESUPUESTO_CASO } from '../../nucleo/agente/estado';
import type { EventoTraza } from '../../nucleo/agente/tipos';
import { CASO_TALLER } from '../../nucleo/casos/taller';
import { ENCUADRE_TALLER, GUION_TALLER } from '../../nucleo/casos/taller.guion';
import { CATALOGO, casillasDe } from '../../nucleo/entrevista/catalogo';
import { armarFuente, etiquetasPorTurno, fijarTurnos } from '../../nucleo/entrevista/fuente';
import { cargarGuion } from '../../nucleo/entrevista/guion';
import { abrirEntrevista, cerrarEntrevista, crearEntrevista, registrarPregunta, resolverPregunta } from '../../nucleo/entrevista/registro';
import type { Idioma } from '../../nucleo/entrevista/tipos';
import { vistaCaso } from '../../nucleo/entrevista/vista';
import type { FuenteEntrada } from '../../nucleo/tipos';
import { crearCaso, existeAgente, guardarCaso, leerCaso, soltarCandado, tomarCandado, type FilaCaso } from '../agente/almacen';
import { darPaso } from '../agente/bucle';
import { aplicarConfirmacion } from '../agente/confirmar';
import { cerrarConPuntoDeControl } from '../agente/puntos';
import { guardarEntregables, leerEntregablesGuiados } from '../entregables/almacenEntregables';
import { correrSubagentes } from '../subagentes/correr';
import { vistaDe } from '../../nucleo/agente/estado';
import { huellaDeEstado } from '../../nucleo/entregables/generar';
import { resumen } from '../gasto/gasto';
import { dentroDelLimite } from '../gasto/limite';
import { publicarGrabaciones } from '../meta/cliente';
import { CASOS_PREPARADOS } from '../../nucleo/laboratorio/casos';
import { causaPrincipalDelAgente } from '../../nucleo/laboratorio/comparar';
import { fuenteDocumento } from '../../nucleo/laboratorio/entrevistas';
import type { CasoPreparado } from '../../nucleo/laboratorio/tipos';
import { encuadreDePractica, personaDeRol, respuestaSinModelo, revelacionDe, tipoDeCasilla } from '../../nucleo/practica/practica';
import { gastoLabSesion } from '../laboratorio/almacenLab';
import { responderComoPersona, SUBTOPE_LAB_USD } from '../laboratorio/simular';
import { ipDe, type Ambiente } from './sesion';

const LIMITE_CASOS = { llamadas: 10, periodoS: 60 };
const LIMITE_PASOS = { llamadas: 30, periodoS: 60 };
const LIMITE_PREGUNTAS = { llamadas: 60, periodoS: 60 };
const LIMITE_ENTREGABLES = { llamadas: 10, periodoS: 60 };
const MAX_ENTREVISTAS = 8;
const MAX_DOCUMENTOS = 4;
const ID = /^[0-9a-f-]{36}$/;

const CASILLAS = new Set([
  ...CATALOGO.flatMap((h) => h.casillas.map((c) => c.id)),
  ...casillasDe('ishikawa', 'weisbord').map((c) => c.id),
  'extra.documentos',
  'extra.expectativa',
  'extra.otra',
]);

const texto = (max: number) => z.string().trim().min(1).max(max);
const encuadreZ = z.object({
  quienPide: texto(80),
  objeto: texto(160),
  decision: texto(300),
  alcance: texto(300),
  roles: z.array(texto(80)).max(MAX_ENTREVISTAS),
  documentos: z.array(texto(120)).max(MAX_DOCUMENTOS),
});
const peticionCrear = z.union([
  z.object({ guion: z.literal('taller') }),
  z.object({ practica: z.string().max(60) }),
  z.object({ encuadre: encuadreZ, modo: z.enum(['real', 'practica']).optional() }),
]);
const peticionEntrevista = z.union([z.object({ fuente: z.string().regex(/^E\d$/) }), z.object({ rol: texto(80) })]);
const peticionPregunta = z
  .object({
    casilla: z.string().max(60).refine((c) => CASILLAS.has(c), 'casilla desconocida'),
    plantilla: z.string().max(80),
    texto: texto(500),
    editada: z.boolean(),
    estado: z.enum(['respondida', 'saltada', 'no_se_sabe']),
    respuesta: z.string().trim().max(4000).optional(),
  })
  .refine((p) => p.estado !== 'respondida' || !!p.respuesta, 'una pregunta respondida necesita su respuesta');
const peticionDocumento = z.union([z.object({ fuente: z.string().regex(/^D\d$/) }), z.object({ titulo: texto(120), texto: texto(60_000) })]);
const peticionConfirmar = z.object({ clave: z.string().max(40), confirmada: z.boolean() });
const peticionSimular = z.object({
  casilla: z.string().max(60).refine((c) => CASILLAS.has(c), 'casilla desconocida'),
  texto: texto(500),
});
const peticionPaso = z.object({ indicacion: z.string().max(300).nullable().optional() });

type C = Context<Ambiente>;

const idiomaDe = (c: C): Idioma => (c.req.query('idioma') === 'en' ? 'en' : 'es');
const cuerpoDe = (c: C) => c.req.json().catch(() => null);
const noExiste = (c: C) => c.json({ error: 'No existe ese caso en esta sesión.' }, 404);

async function vista(c: C, f: FilaCaso) {
  return vistaCaso(f.estado, f.entrevista, await resumen(c.env.DB, c.get('sesion')), idiomaDe(c));
}

// Toma el candado del caso, lo lee y, si `fn` no devolvió una respuesta, lo guarda y responde la vista.
async function conCaso(c: C, fn: (f: FilaCaso) => Promise<Response | EventoTraza[] | void>): Promise<Response> {
  const id = c.req.param('id') ?? '';
  const sesion = c.get('sesion');
  const db = c.env.DB;
  if (!ID.test(id)) return noExiste(c);
  if (!(await tomarCandado(db, id, sesion))) return (await existeAgente(db, id, sesion)) ? c.json({ error: 'Hay un paso en curso para este caso.' }, 409) : noExiste(c);
  try {
    const f = await leerCaso(db, id, sesion);
    if (!f) return noExiste(c);
    let r: Response | EventoTraza[] | void;
    try {
      r = await fn(f);
    } catch (err) {
      // Los errores de las reglas de la entrevista (pregunta sin resolver, entrevista vacía) son del consultor.
      if (err instanceof ErrorCaso) return c.json({ error: err.message }, 400);
      throw err;
    }
    if (r instanceof Response) return r;
    if (!(await guardarCaso(db, sesion, f))) return c.json({ error: 'El caso cambió; vuelve a cargarlo.' }, 409);
    return c.json({ vista: await vista(c, f), nuevos: r ?? [] });
  } finally {
    await soltarCandado(db, id, sesion);
  }
}

class ErrorCaso extends Error {}
const regla = <T>(fn: () => T): T => {
  try {
    return fn();
  } catch (err) {
    throw new ErrorCaso(err instanceof Error ? err.message : String(err));
  }
};

// Dependencias del modelo para un caso: una práctica va en vivo también en DEMO_MODE (decisión del 9 dic).
const depsDe = (c: C, f: FilaCaso) => ({ env: c.env, db: c.env.DB, enVivo: !!f.entrevista.practica });

const original = (id: string): FuenteEntrada | undefined => CASO_TALLER.fuentes.find((f) => f.id === id);
const preparado = (id: string | undefined): CasoPreparado | undefined => (id ? CASOS_PREPARADOS.find((x) => x.caso.id === id) : undefined);
const rolDeFuente = (ent: FilaCaso['entrevista'], fuente: string) => ent.entrevistas.find((x) => x.fuente === fuente)?.rol ?? '';

export const rutasCaso = new Hono<Ambiente>();

rutasCaso.post('/caso', async (c) => {
  const cuerpo = peticionCrear.safeParse(await cuerpoDe(c));
  if (!cuerpo.success) return c.json({ error: 'Petición inválida: indica el encuadre completo o el guion del taller.' }, 400);
  if (!(await dentroDelLimite(c.env.DB, `caso:${ipDe(c)}`, LIMITE_CASOS))) return c.json({ error: 'Demasiados casos seguidos; espera un minuto.' }, 429);
  const d = cuerpo.data;
  const guion = 'guion' in d;
  const practica = 'practica' in d ? preparado(d.practica) : undefined;
  if ('practica' in d && !practica) return c.json({ error: 'No existe esa empresa simulada.' }, 400);
  const encuadre = guion ? ENCUADRE_TALLER : practica ? encuadreDePractica(practica.caso) : (d as { encuadre: z.infer<typeof encuadreZ> }).encuadre;
  const e = crearEstado({
    id: crypto.randomUUID(),
    titulo: guion ? CASO_TALLER.titulo : practica ? `Práctica: ${practica.caso.empresa.nombre}` : `Diagnóstico: ${encuadre.objeto}`,
    objetivo: guion ? CASO_TALLER.objetivo : practica ? practica.caso.objetivo : encuadre.decision,
    fuentes: [],
  });
  e.presupuesto = { ...e.presupuesto, ...PRESUPUESTO_CASO };
  const ent = crearEntrevista(encuadre, practica ? 'practica' : 'modo' in d ? (d.modo ?? 'real') : 'real');
  if (guion) ent.guion = 'taller';
  if (practica) ent.practica = practica.caso.id;
  ent.paso = 'inicial';
  const f: FilaCaso = { estado: e, entrevista: ent, version: 1 };
  await crearCaso(c.env.DB, c.get('sesion'), e, ent);
  return c.json({ vista: await vista(c, f), nuevos: [] });
});

rutasCaso.get('/caso/:id', async (c) => {
  const id = c.req.param('id');
  const f = ID.test(id) ? await leerCaso(c.env.DB, id, c.get('sesion')) : null;
  return f ? c.json({ vista: await vista(c, f), nuevos: [] }) : noExiste(c);
});

rutasCaso.get('/caso/:id/siguiente', async (c) => {
  const id = c.req.param('id');
  const f = ID.test(id) ? await leerCaso(c.env.DB, id, c.get('sesion')) : null;
  if (!f) return noExiste(c);
  const v = await vista(c, f);
  return c.json({ siguiente: v.siguiente, sugerencias: v.sugerencias });
});

rutasCaso.post('/caso/:id/entrevista', async (c) => {
  const cuerpo = peticionEntrevista.safeParse(await cuerpoDe(c));
  if (!cuerpo.success) return c.json({ error: 'Indica el rol de la persona entrevistada.' }, 400);
  return conCaso(c, async ({ entrevista: ent }) => {
    const entrevistas = ent.entrevistas.length;
    if (entrevistas >= MAX_ENTREVISTAS) return c.json({ error: `El caso admite hasta ${MAX_ENTREVISTAS} entrevistas.` }, 400);
    if (ent.guion) {
      // Guion del taller: la entrevista original, con sus preguntas y respuestas ya registradas.
      const fuente = 'fuente' in cuerpo.data ? original(cuerpo.data.fuente) : undefined;
      if (!fuente || fuente.tipo !== 'entrevista') return c.json({ error: 'Esa entrevista no está en el caso del taller.' }, 400);
      regla(() => abrirEntrevista(ent, { fuente: fuente.id, rol: fuente.rol }));
      regla(() => cargarGuion(ent, fuente, GUION_TALLER[fuente.id]));
      return;
    }
    const d = cuerpo.data;
    if (!('rol' in d)) return c.json({ error: 'Indica el rol de la persona entrevistada.' }, 400);
    const practica = preparado(ent.practica);
    if (practica && !personaDeRol(practica.caso, d.rol)) return c.json({ error: 'Esa persona no trabaja en la empresa simulada.' }, 400);
    regla(() => abrirEntrevista(ent, { fuente: `E${entrevistas + 1}`, rol: d.rol }));
  });
});

rutasCaso.post('/caso/:id/pregunta', async (c) => {
  const cuerpo = peticionPregunta.safeParse(await cuerpoDe(c));
  if (!cuerpo.success) return c.json({ error: 'Pregunta inválida: casilla conocida, texto y, si se respondió, la respuesta.' }, 400);
  if (!(await dentroDelLimite(c.env.DB, `caso-pregunta:${ipDe(c)}`, LIMITE_PREGUNTAS))) return c.json({ error: 'Demasiadas preguntas seguidas; espera un minuto.' }, 429);
  return conCaso(c, async ({ entrevista: ent }) => {
    if (ent.guion) return c.json({ error: 'En el caso del taller las preguntas vienen de las entrevistas grabadas.' }, 409);
    const p = cuerpo.data;
    const q = regla(() => registrarPregunta(ent, { casilla: p.casilla, plantilla: p.plantilla, texto: p.texto, origen: p.editada ? 'editada' : 'plantilla' }));
    regla(() => resolverPregunta(ent, q.id, p.estado === 'respondida' ? { estado: 'respondida', respuesta: p.respuesta! } : { estado: p.estado }));
  });
});

rutasCaso.post('/caso/:id/cerrar-entrevista', async (c) => {
  if (!(await dentroDelLimite(c.env.DB, `caso-paso:${ipDe(c)}`, LIMITE_PASOS))) return c.json({ error: 'Demasiados pasos seguidos; espera un minuto.' }, 429);
  return conCaso(c, async (f) => {
    const ent = f.entrevista;
    const abierta = ent.entrevistaAbierta;
    if (!abierta) return c.json({ error: 'No hay una entrevista abierta.' }, 400);
    regla(() => cerrarEntrevista(ent));
    let fuente: FuenteEntrada;
    if (ent.guion) fuente = original(abierta)!;
    else {
      const armada = armarFuente(ent, abierta);
      fijarTurnos(ent, armada.turnos);
      fuente = armada.fuente;
      // El modelo ve a qué casilla respondía cada turno (corrida real del 10 dic: sin esto, el
      // Es/No Es dejaba fuera los "no es" que el consultor sí preguntó).
      f.estado.casillasPorTurno = Object.fromEntries(etiquetasPorTurno(ent));
    }
    agregarFuente(f.estado, fuente);
    if (ent.paso === 'inicial') ent.paso = 'roles';
    return cerrarConPuntoDeControl(depsDe(c, f), c.get('sesion'), f.estado, ent, abierta);
  });
});

rutasCaso.post('/caso/:id/documento', async (c) => {
  const cuerpo = peticionDocumento.safeParse(await cuerpoDe(c));
  if (!cuerpo.success) return c.json({ error: 'Documento inválido: título y texto (hasta 60,000 caracteres).' }, 400);
  if (!(await dentroDelLimite(c.env.DB, `caso-paso:${ipDe(c)}`, LIMITE_PASOS))) return c.json({ error: 'Demasiados pasos seguidos; espera un minuto.' }, 429);
  return conCaso(c, async (f) => {
    const ent = f.entrevista;
    if (ent.entrevistaAbierta) return c.json({ error: 'Cierra la entrevista abierta antes de agregar un documento.' }, 409);
    const documentos = f.estado.fuentes.filter((x) => x.tipo === 'documento').length;
    if (documentos >= MAX_DOCUMENTOS) return c.json({ error: `El caso admite hasta ${MAX_DOCUMENTOS} documentos.` }, 400);
    let fuente: FuenteEntrada | undefined;
    const practica = preparado(ent.practica);
    if (practica) {
      const pedido = 'fuente' in cuerpo.data ? cuerpo.data.fuente : '';
      const titulo = practica.caso.documentos.find((x) => x.id === pedido)?.titulo;
      if (!titulo) return c.json({ error: 'Ese documento no está en la empresa simulada.' }, 400);
      if (f.estado.fuentes.some((x) => x.tipo === 'documento' && x.titulo === titulo)) return c.json({ error: 'Ese documento ya está en el caso.' }, 400);
      fuente = fuenteDocumento(practica.caso, practica.verdad, pedido, documentos + 1) ?? undefined;
      if (!fuente) return c.json({ error: 'Ese documento no tiene contenido en la empresa simulada.' }, 400);
    } else if (ent.guion) {
      fuente = 'fuente' in cuerpo.data ? original(cuerpo.data.fuente) : undefined;
      if (!fuente || fuente.tipo !== 'documento') return c.json({ error: 'Ese documento no está en el caso del taller.' }, 400);
      if (f.estado.fuentes.some((x) => x.id === fuente!.id)) return c.json({ error: 'Ese documento ya está en el caso.' }, 400);
    } else {
      if (!('titulo' in cuerpo.data)) return c.json({ error: 'Indica el título y el texto del documento.' }, 400);
      const { titulo, texto: contenido } = cuerpo.data;
      fuente = { id: `D${documentos + 1}`, tipo: 'documento', rol: titulo, modalidad: 'transcripcion', titulo, entrevistador: null, texto: contenido };
    }
    agregarFuente(f.estado, fuente);
    return cerrarConPuntoDeControl(depsDe(c, f), c.get('sesion'), f.estado, ent, fuente.id);
  });
});

rutasCaso.post('/caso/:id/confirmar', async (c) => {
  const cuerpo = peticionConfirmar.safeParse(await cuerpoDe(c));
  if (!cuerpo.success) return c.json({ error: 'Petición inválida.' }, 400);
  return conCaso(c, async (f) => {
    const error = aplicarConfirmacion(f.estado, cuerpo.data.clave, cuerpo.data.confirmada);
    if (error) return c.json({ error }, 400);
  });
});

rutasCaso.post('/caso/:id/diagnostico/paso', async (c) => {
  const cuerpo = peticionPaso.safeParse((await cuerpoDe(c)) ?? {});
  if (!cuerpo.success) return c.json({ error: 'La indicación debe ser un texto de hasta 300 caracteres.' }, 400);
  if (!(await dentroDelLimite(c.env.DB, `caso-paso:${ipDe(c)}`, LIMITE_PASOS))) return c.json({ error: 'Demasiados pasos seguidos; espera un minuto.' }, 429);
  return conCaso(c, async (f) => {
    if (f.entrevista.entrevistaAbierta) return c.json({ error: 'Cierra la entrevista abierta antes de seguir con el diagnóstico.' }, 409);
    if (f.estado.fuentes.length === 0) return c.json({ error: 'Primero haz al menos una entrevista.' }, 409);
    f.entrevista.paso = 'diagnostico';
    const nuevos = await darPaso(depsDe(c, f), c.get('sesion'), f.estado, cuerpo.data.indicacion?.trim() || null);
    // Una corrida del guion que terminó bien se vuelve la grabación de DEMO_MODE.
    if (f.estado.terminado?.motivo === 'criterio' && nuevos.some((ev) => ev.tipo === 'fin')) await publicarGrabaciones(c.env.DB, f.estado.id);
    return nuevos;
  });
});

const huellaDe = async (c: C, f: FilaCaso) => huellaDeEstado(vistaDe(f.estado, await resumen(c.env.DB, c.get('sesion'))));

rutasCaso.post('/caso/:id/entregables', async (c) => {
  const id = c.req.param('id');
  const sesion = c.get('sesion');
  const db = c.env.DB;
  if (!ID.test(id)) return noExiste(c);
  if (!(await dentroDelLimite(db, `caso-entregables:${ipDe(c)}`, LIMITE_ENTREGABLES))) return c.json({ error: 'Demasiadas generaciones seguidas; espera un minuto.' }, 429);
  if (!(await tomarCandado(db, id, sesion))) return (await existeAgente(db, id, sesion)) ? c.json({ error: 'Hay un paso en curso para este caso.' }, 409) : noExiste(c);
  try {
    const f = await leerCaso(db, id, sesion);
    if (!f) return noExiste(c);
    if (!f.estado.terminado) return c.json({ error: 'El diagnóstico todavía no termina.' }, 409);
    const vistaAgente = vistaDe(f.estado, await resumen(db, sesion));
    const guardados = await leerEntregablesGuiados(db, id);
    if (guardados && guardados.huellaEstado === huellaDeEstado(vistaAgente) && c.req.query('regenerar') !== '1') return c.json({ entregables: guardados, desactualizado: false });
    const entregables = await correrSubagentes(depsDe(c, f), sesion, vistaAgente, f.entrevista.encuadre);
    await guardarEntregables(db, entregables);
    if (f.estado.terminado.motivo === 'criterio') await publicarGrabaciones(db, id);
    return c.json({ entregables, desactualizado: false });
  } finally {
    await soltarCandado(db, id, sesion);
  }
});

rutasCaso.get('/caso/:id/entregables', async (c) => {
  const id = c.req.param('id');
  const f = ID.test(id) ? await leerCaso(c.env.DB, id, c.get('sesion')) : null;
  if (!f) return noExiste(c);
  const entregables = await leerEntregablesGuiados(c.env.DB, id);
  if (!entregables) return c.json({ error: 'Todavía no hay entregables para este caso.' }, 404);
  return c.json({ entregables, desactualizado: entregables.huellaEstado !== (await huellaDe(c, f)) });
});

// Práctica: la persona de la entrevista abierta responde la pregunta. No guarda nada: la respuesta
// llena el campo y el consultor decide si la guarda. Va al modelo también en DEMO_MODE; con el
// subtope del Laboratorio agotado, o si el modelo fuga dos veces, responde con sus hechos autorizados.
rutasCaso.post('/caso/:id/simular', async (c) => {
  const cuerpo = peticionSimular.safeParse(await cuerpoDe(c));
  if (!cuerpo.success) return c.json({ error: 'Pregunta inválida: casilla conocida y texto.' }, 400);
  if (!(await dentroDelLimite(c.env.DB, `caso-simular:${ipDe(c)}`, LIMITE_PREGUNTAS))) return c.json({ error: 'Demasiadas preguntas seguidas; espera un minuto.' }, 429);
  const id = c.req.param('id');
  const sesion = c.get('sesion');
  const f = ID.test(id) ? await leerCaso(c.env.DB, id, sesion) : null;
  if (!f) return noExiste(c);
  const ent = f.entrevista;
  const practica = preparado(ent.practica);
  if (!practica) return c.json({ error: 'Este caso no es una práctica con empresa simulada.' }, 409);
  const abierta = ent.entrevistaAbierta;
  if (!abierta) return c.json({ error: 'No hay una entrevista abierta.' }, 409);
  const persona = personaDeRol(practica.caso, rolDeFuente(ent, abierta));
  if (!persona) return c.json({ error: 'Esa persona no trabaja en la empresa simulada.' }, 409);
  const tipo = tipoDeCasilla(cuerpo.data.casilla);
  const yaDichas = ent.preguntas.filter((q) => q.fuente === abierta && q.respuesta).map((q) => q.respuesta!);
  const sinModelo = () => c.json({ respuesta: respuestaSinModelo(practica.verdad, persona.id, tipo, yaDichas), tipo, sinModelo: true });
  if ((await gastoLabSesion(c.env.DB, sesion)) >= SUBTOPE_LAB_USD) return sinModelo();
  const n = ent.preguntas.filter((q) => q.fuente === abierta).length + 1;
  const r = await responderComoPersona(depsDe(c, f), sesion, practica.caso, practica.verdad, persona, tipo, cuerpo.data.texto, `practica:${f.estado.id}:${abierta}:${n}`);
  return r.respuesta === null ? sinModelo() : c.json({ respuesta: r.respuesta, tipo, sinModelo: false });
});

rutasCaso.get('/caso/:id/revelacion', async (c) => {
  const id = c.req.param('id');
  const sesion = c.get('sesion');
  const f = ID.test(id) ? await leerCaso(c.env.DB, id, sesion) : null;
  if (!f) return noExiste(c);
  const practica = preparado(f.entrevista.practica);
  if (!practica) return c.json({ error: 'Este caso no es una práctica con empresa simulada.' }, 409);
  if (!f.estado.terminado) return c.json({ error: 'La causa plantada se revela al terminar el diagnóstico.' }, 409);
  const vistaAgente = vistaDe(f.estado, await resumen(c.env.DB, sesion));
  const causa = causaPrincipalDelAgente(f.estado, vistaAgente);
  const evidencia = f.estado.afirmaciones.map((a) => `${a.cita} ${a.resumen}`);
  return c.json(revelacionDe(practica.verdad, causa, evidencia, f.estado.causas.map((x) => ({ id: x.id, enunciado: x.enunciado }))));
});
