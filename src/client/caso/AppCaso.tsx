// Interfaz del caso guiado (diseño 15, §2 y §7): seis pasos arriba, el trabajo del paso a la
// izquierda y el panel de herramientas a la derecha (abajo en tableta, hoja deslizable en celular).
// Todo lo que se muestra lo calcula el servidor; aquí solo se pide y se dibuja.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EventoTraza } from '../../nucleo/agente/tipos';
import type { Encuadre, IdCasilla } from '../../nucleo/entrevista/tipos';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import { cambiarIdioma, idioma, type Idioma } from '../idioma';
import * as api from './api';
import { ContextoEvidencia, Cita, type EstadoCita } from './Evidencia';
import { CLAVE_INTRO, Intro } from './Intro';
import { IconoArriba, IconoCheck, IconoInfo, IconoMas } from './Iconos';
import { pasoAlCargar, pasoMaximo, pasosHechos, resumenMovil, type DatoChip, type NumPaso } from './logica';
import { Panel } from './Panel';
import { PasoDiagnostico } from './PasoDiagnostico';
import { PasoEncuadre } from './PasoEncuadre';
import { PasoEntrevista } from './PasoEntrevista';
import { PasoHerramientas } from './PasoHerramientas';
import { PasoRoles } from './PasoRoles';
import { Resultados } from './Resultados';
import { TEXTOS_CASO } from './textos';
import './caso.css';

const CLAVE_CASO = 'indagora-caso';
const MAX_PASOS_SEGUIDOS = 40;

function leer(almacen: 'local' | 'sesion', clave: string): string | null {
  try {
    return (almacen === 'local' ? window.localStorage : window.sessionStorage).getItem(clave);
  } catch {
    return null;
  }
}
function escribir(almacen: 'local' | 'sesion', clave: string, valor: string | null) {
  try {
    const a = almacen === 'local' ? window.localStorage : window.sessionStorage;
    if (valor === null) a.removeItem(clave);
    else a.setItem(clave, valor);
  } catch {
    // Sin almacenamiento: el caso dura lo que dure la página.
  }
}

export default function AppCaso() {
  const T = TEXTOS_CASO;
  const [v, setV] = useState<VistaCaso | null>(null);
  const [cargando, setCargando] = useState(() => !!leer('sesion', CLAVE_CASO));
  const [paso, setPaso] = useState<NumPaso>(1);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [puntos, setPuntos] = useState<EventoTraza[]>([]);
  const [ent, setEnt] = useState<api.RespuestaEntregables | null>(null);
  const [generando, setGenerando] = useState(false);
  const [corriendo, setCorriendo] = useState(false);
  const [casillaHover, setCasillaHover] = useState<IdCasilla | null>(null);
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [intro, setIntro] = useState(() => !leer('local', CLAVE_INTRO));
  const [cita, setCita] = useState<EstadoCita | null>(null);
  const control = useRef<AbortController | null>(null);
  const trabajo = useRef<HTMLElement>(null);

  const id = v?.agente.estado.id ?? null;

  const ir = useCallback((p: NumPaso) => {
    setPaso(p);
    setPuntos((x) => (p === 2 || p === 4 ? x : []));
    window.scrollTo({ top: 0 });
    trabajo.current?.focus({ preventScroll: true });
  }, []);

  // ---- carga ----
  useEffect(() => {
    document.documentElement.lang = idioma;
    const guardado = leer('sesion', CLAVE_CASO);
    if (!guardado) return;
    const c = new AbortController();
    api
      .leerCaso(guardado, c.signal)
      .then(async (r) => {
        setV(r.vista);
        setPaso(pasoAlCargar(r.vista));
        if (r.vista.agente.estado.terminado) setEnt(await api.leerEntregables(guardado, c.signal));
      })
      .catch((e: unknown) => {
        if (api.esAbortada(e)) return;
        if (e instanceof api.ErrorApi && e.estado === 404) escribir('sesion', CLAVE_CASO, null);
        else setError(e instanceof Error ? e.message : T.errores.sinConexion);
      })
      .finally(() => setCargando(false));
    return () => c.abort();
  }, [T]);

  // ---- cita flotante y hoja del panel ----
  const ocultar = useCallback(() => setCita(null), []);
  const mostrar = useCallback((el: HTMLElement, d: DatoChip) => {
    const r = el.getBoundingClientRect();
    setCita({ d, x: r.left, y: r.bottom + 6 });
  }, []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setCita(null);
      setPanelAbierto(false);
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('scroll', ocultar, { passive: true });
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('scroll', ocultar);
    };
  }, [ocultar]);
  useEffect(() => {
    document.body.classList.toggle('panel-abierto', panelAbierto);
  }, [panelAbierto]);
  // Al redibujar, el chip de la cita abierta puede desaparecer sin avisar: la cita se cierra.
  useEffect(() => setCita(null), [v, paso]);
  useEffect(() => {
    const fuera = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('.chip, .tooltip')) setCita(null);
    };
    window.addEventListener('pointerdown', fuera);
    return () => window.removeEventListener('pointerdown', fuera);
  }, []);

  const evidencia = useMemo<ContextoEvidencia>(
    () => ({ porId: new Map((v?.agente.estado.afirmaciones ?? []).map((a) => [a.id, a])), niveles: v?.agente.niveles ?? {}, mostrar, ocultar }),
    [v, mostrar, ocultar],
  );

  // ---- acciones ----
  async function ejecutar(mensaje: string, fn: () => Promise<api.RespuestaCaso>): Promise<api.RespuestaCaso | null> {
    setOcupado(mensaje);
    setError('');
    try {
      const r = await fn();
      setV(r.vista);
      return r;
    } catch (e) {
      setError(e instanceof Error ? e.message : T.errores.sinConexion);
      return null;
    } finally {
      setOcupado(null);
    }
  }

  async function iniciar(crear: () => Promise<api.RespuestaCaso>, quien: (v: VistaCaso) => { fuente: string } | { rol: string }) {
    const r = await ejecutar(T.cargando, async () => {
      const creado = await crear();
      escribir('sesion', CLAVE_CASO, creado.vista.agente.estado.id);
      setV(creado.vista);
      return api.abrirEntrevista(creado.vista.agente.estado.id, quien(creado.vista));
    });
    if (r) ir(2);
  }

  // Práctica: la persona simulada responde; la respuesta llena el campo y el consultor decide.
  async function simular(p: { casilla: string; texto: string }) {
    if (!id) return null;
    setError('');
    try {
      return await api.simularRespuesta(id, p);
    } catch (e) {
      setError(e instanceof Error ? e.message : T.errores.sinConexion);
      return null;
    }
  }
  const onSimular = v?.entrevista.practica ? simular : undefined;

  async function terminarEntrevista() {
    if (!id) return;
    const r = await ejecutar(T.entrevista.analizando, () => api.cerrarEntrevista(id));
    if (r) setPuntos(r.nuevos);
  }

  async function documento(d: { fuente: string } | { titulo: string; texto: string }) {
    if (!id) return;
    const r = await ejecutar(T.entrevista.analizando, () => api.agregarDocumento(id, d));
    if (r) setPuntos(r.nuevos);
  }

  async function generar(casoId: string, regenerar = false) {
    setGenerando(true);
    setError('');
    try {
      setEnt(await api.generarEntregables(casoId, regenerar));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : T.errores.sinConexion);
      return false;
    } finally {
      setGenerando(false);
    }
  }

  async function correr() {
    if (!id) return;
    const c = new AbortController();
    control.current = c;
    setCorriendo(true);
    setError('');
    let terminado = false;
    try {
      for (let i = 0; i < MAX_PASOS_SEGUIDOS && !c.signal.aborted; i++) {
        const r = await api.pasoDiagnostico(id, c.signal);
        setV(r.vista);
        if (r.vista.agente.estado.terminado) {
          terminado = true;
          break;
        }
      }
    } catch (e) {
      if (!api.esAbortada(e)) setError(e instanceof Error ? e.message : T.errores.sinConexion);
    } finally {
      setCorriendo(false);
      control.current = null;
    }
    // Los entregables corren solos al terminar, sin segundo clic, y la página va al resultado.
    if (terminado && (await generar(id))) ir(6);
  }

  async function verResultados() {
    if (!id) return;
    if (!ent && !(await generar(id))) return;
    ir(6);
  }

  function nuevoCaso() {
    if (!window.confirm(T.confirmarNuevo)) return;
    control.current?.abort();
    escribir('sesion', CLAVE_CASO, null);
    setV(null);
    setEnt(null);
    setPuntos([]);
    setError('');
    ir(1);
  }

  function cerrarIntro(noMostrar: boolean) {
    if (noMostrar) escribir('local', CLAVE_INTRO, '1');
    setIntro(false);
  }

  // ---- dibujo ----
  const max = pasoMaximo(v);
  const hechos = pasosHechos(v, !!ent);
  // En el caso grabado no hay pregunta en curso: solo se resalta la casilla de la pregunta señalada.
  const casillaActual = casillaHover ?? ((paso === 2 || paso === 4) && v?.entrevista.entrevistaAbierta && !v.entrevista.guion ? (v.siguiente?.casilla ?? null) : null);
  const movil = v ? resumenMovil(v) : { elegidas: 0, porcentaje: 0 };
  const inicial = v?.entrevista.entrevistas[0];
  const ocupadoB = !!ocupado || corriendo || generando;

  let pantalla: React.ReactNode = null;
  if (cargando) pantalla = <p className="cargando">{T.cargando}</p>;
  else if (paso === 1 || !v)
    pantalla = (
      <PasoEncuadre
        encuadre={v?.entrevista.encuadre ?? null}
        ocupado={ocupadoB}
        onEmpezar={(e: Encuadre) => void iniciar(() => api.crearCaso(e), () => ({ rol: e.quienPide }))}
        onTaller={() => void iniciar(api.crearCasoTaller, () => ({ fuente: 'E1' }))}
        onPractica={(practica) => void iniciar(() => api.crearPractica(practica), (nv) => ({ rol: nv.entrevista.encuadre.quienPide }))}
      />
    );
  else if (paso === 2 && inicial)
    pantalla = (
      <PasoEntrevista
        v={v}
        fuente={inicial.fuente}
        ocupado={ocupadoB}
        puntos={puntos}
        onResponder={(p) => void ejecutar(T.cargando, () => api.enviarPregunta(id!, p))}
        onTerminar={() => void terminarEntrevista()}
        onCasilla={setCasillaHover}
        continuar={{ texto: T.herramientas.titulo, onClick: () => ir(3) }}
        onSimular={onSimular}
      />
    );
  else if (paso === 3) pantalla = <PasoHerramientas v={v} onRoles={() => ir(4)} />;
  else if (paso === 4)
    pantalla = (
      <PasoRoles
        v={v}
        ocupado={ocupadoB}
        puntos={puntos}
        onAbrir={(q) => {
          setPuntos([]);
          void ejecutar(T.cargando, () => api.abrirEntrevista(id!, q));
        }}
        onDocumento={(d) => void documento(d)}
        onResponder={(p) => void ejecutar(T.cargando, () => api.enviarPregunta(id!, p))}
        onTerminar={() => void terminarEntrevista()}
        onCasilla={setCasillaHover}
        onDiagnostico={() => ir(5)}
        onSimular={onSimular}
      />
    );
  else if (paso === 5)
    pantalla = (
      <PasoDiagnostico
        v={v}
        ocupado={ocupadoB}
        corriendo={corriendo}
        generando={generando}
        entregables={ent?.entregables ?? null}
        onCorrer={() => void correr()}
        onDetener={() => control.current?.abort()}
        onRoles={() => ir(4)}
        onResultados={() => void verResultados()}
      />
    );
  else if (paso === 6)
    pantalla = (
      <Resultados
        v={v}
        respuesta={ent}
        generando={generando}
        onRegenerar={() => id && void generar(id, true)}
        onDiagnostico={() => ir(5)}
      />
    );

  return (
    <ContextoEvidencia.Provider value={evidencia}>
      <a className="solo-lectores" href="#trabajo">
        {T.saltar}
      </a>
      <div className="app">
        <aside className="lateral" aria-label={T.lateral.menu}>
          <div className="marca">
            <span className="logo" aria-hidden="true">
              I
            </span>
            <span>Indagora</span>
          </div>
          <p className="grupo-lat">{T.lateral.caso}</p>
          <nav className="pasos" aria-label={T.pasos.etiqueta}>
            {T.pasos.nombres.map((nombre, i) => {
              const p = (i + 1) as NumPaso;
              const hecho = hechos.has(p) && p !== paso;
              return (
                <button
                  key={p}
                  type="button"
                  className={`paso${hecho ? ' hecho' : ''}`}
                  aria-current={p === paso ? 'step' : undefined}
                  disabled={p > max || cargando}
                  onClick={() => (p === 6 ? void verResultados() : ir(p))}
                >
                  <span className="num" aria-hidden="true">
                    {hecho ? <IconoCheck /> : p}
                  </span>
                  <span className="nombre-paso">{nombre}</span>
                </button>
              );
            })}
          </nav>
          <p className="grupo-lat">{T.lateral.ayuda}</p>
          <div className="enlaces-lat">
            <button type="button" className="item-lat" onClick={() => setIntro(true)}>
              <IconoInfo />
              {T.comoFunciona}
            </button>
            {v && (
              <button type="button" className="item-lat" onClick={nuevoCaso}>
                <IconoMas />
                {T.nuevoCaso}
              </button>
            )}
          </div>
          <div className="pie-lat">
            <span className="segmentado" role="group" aria-label={T.idioma}>
              {(['es', 'en'] as Idioma[]).map((x) => (
                <button key={x} type="button" lang={x} aria-pressed={idioma === x} onClick={() => idioma !== x && cambiarIdioma(x)}>
                  {x.toUpperCase()}
                </button>
              ))}
            </span>
            <span className="lema">{T.lema}</span>
          </div>
        </aside>
        <div className="contenido">
          <header className="barra-sup">
            <span className="migas">
              <span className="caso-nombre">{v?.agente.estado.titulo ?? T.lateral.sinCaso}</span>
              <span className="sep" aria-hidden="true">
                /
              </span>
              <span className="actual">{T.pasos.nombres[paso - 1]}</span>
            </span>
            {v?.entrevista.guion && <span className="insignia">{T.casoFicticio}</span>}
            {v?.entrevista.practica && <span className="insignia">{T.practicaInsignia}</span>}
          </header>
      <div className="diseno">
        <main id="trabajo" tabIndex={-1} ref={trabajo}>
          {error && (
            <div className="aviso alerta" role="alert">
              {error}
            </div>
          )}
          {ocupado && (
            <div className="aviso no-imprimir" role="status">
              <span className="cargando">{ocupado}</span>
            </div>
          )}
          {pantalla}
          {(v?.entrevista.guion || v?.entrevista.practica) && <p className="micro no-imprimir">{T.idiomaFuentes}</p>}
        </main>
        <aside className="panel" id="panel" aria-label={T.panel.titulo}>
          <Panel
            v={v}
            casillaActual={casillaActual}
            ocupado={ocupadoB}
            onConfirmar={(clave, conf) => id && void ejecutar(T.cargando, () => api.confirmarPar(id, clave, conf))}
            onCerrar={() => setPanelAbierto(false)}
          />
        </aside>
      </div>
        </div>
      </div>
      <div className="barra-movil">
        <button type="button" aria-controls="panel" aria-expanded={panelAbierto} aria-label={T.panel.abrir} onClick={() => setPanelAbierto(true)}>
          <span>{T.panel.movil(movil.elegidas, movil.porcentaje)}</span>
          <IconoArriba />
        </button>
      </div>
      <Cita estado={cita} />
      {intro && <Intro onCerrar={cerrarIntro} />}
    </ContextoEvidencia.Provider>
  );
}
