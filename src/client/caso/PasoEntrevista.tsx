// Una entrevista (pasos 2 y 4): la pregunta que propone el código, con su porqué y su casilla; la
// respuesta escrita o grabada; la lista de lo ya preguntado. En el caso del taller la entrevista
// es una transcripción grabada y se muestra completa, cada pregunta con la casilla que llena.
import { useState } from 'react';
import type { EventoTraza } from '../../nucleo/agente/tipos';
import { nombreCasilla, textoRazon } from '../../nucleo/entrevista/simple';
import type { IdCasilla, PreguntaRegistrada } from '../../nucleo/entrevista/tipos';
import type { SiguientePregunta, VistaCaso } from '../../nucleo/entrevista/vista';
import { idioma } from '../idioma';
import { GrabadoraVoz } from '../laboratorio/GrabadoraVoz';
import { transcribirAudio } from '../laboratorio/api';
import type { PreguntaEnviada, RespuestaSimulada } from './api';
import { Quien } from './Evidencia';
import { PuntosDeControl } from './PuntosDeControl';
import { TEXTOS_CASO } from './textos';

interface Props {
  v: VistaCaso;
  fuente: string;
  ocupado: boolean;
  puntos: readonly EventoTraza[];
  onResponder: (p: PreguntaEnviada) => void;
  onTerminar: () => void;
  onCasilla: (c: IdCasilla | null) => void;
  continuar?: { texto: string; onClick: () => void };
  // Solo en la práctica: la persona simulada responde la pregunta (null si falló).
  onSimular?: (p: { casilla: string; texto: string }) => Promise<RespuestaSimulada | null>;
}

export function PasoEntrevista({ v, fuente, ocupado, puntos, onResponder, onTerminar, onCasilla, continuar, onSimular }: Props) {
  const T = TEXTOS_CASO.entrevista;
  const ent = v.entrevista.entrevistas.find((x) => x.fuente === fuente);
  const inicial = v.entrevista.entrevistas[0]?.fuente === fuente;
  const preguntas = v.entrevista.preguntas.filter((q) => q.fuente === fuente);
  const abierta = v.entrevista.entrevistaAbierta === fuente;
  const grabada = !!v.entrevista.guion;
  const rol = ent?.rol ?? '';

  return (
    <>
      <div className="tarjeta">
        <h1>{inicial ? T.tituloInicial(rol) : T.tituloRol(rol)}</h1>
        <p className="ayuda">{inicial ? T.ayudaInicial : T.ayudaRol}</p>
        {abierta && !grabada && v.siguiente && (
          <TarjetaPregunta key={`${v.siguiente.casilla}-${preguntas.length}`} s={v.siguiente} ocupado={ocupado} onResponder={onResponder} onSimular={onSimular} />
        )}
        {abierta && grabada && (
          <div className="aviso">
            <b>{T.grabada}.</b> {T.grabadaAyuda(preguntas.length)}
          </div>
        )}
        {abierta && !grabada && !v.siguiente && <div className="aviso">{T.sinMasPreguntas}</div>}
        {abierta && (
          <div className="acciones">
            <button type="button" className={`boton${!grabada && v.siguiente ? ' sec' : ''}`} disabled={ocupado} onClick={onTerminar}>
              {T.terminar}
            </button>
          </div>
        )}
        {!abierta && puntos.length > 0 && <PuntosDeControl eventos={puntos} />}
        {!abierta && continuar && (
          <div className="acciones">
            <button type="button" className="boton" disabled={ocupado} onClick={continuar.onClick}>
              {continuar.texto}
            </button>
          </div>
        )}
      </div>
      {preguntas.length > 0 && <ListaPreguntas preguntas={preguntas} onCasilla={onCasilla} />}
    </>
  );
}

function TarjetaPregunta({ s, ocupado, onResponder, onSimular }: { s: SiguientePregunta; ocupado: boolean; onResponder: (p: PreguntaEnviada) => void; onSimular?: Props['onSimular'] }) {
  const T = TEXTOS_CASO.entrevista;
  const [texto, setTexto] = useState(s.texto);
  const [editando, setEditando] = useState(false);
  const [respuesta, setRespuesta] = useState('');
  const [transcribiendo, setTranscribiendo] = useState(false);
  const [errorVoz, setErrorVoz] = useState('');
  const [simulando, setSimulando] = useState(false);
  const [simulada, setSimulada] = useState<RespuestaSimulada | null>(null);
  const editada = texto.trim() !== s.texto;
  const base = { casilla: s.casilla, plantilla: s.plantilla, texto: texto.trim() || s.texto, editada };

  async function transcribir(audio: Blob) {
    setTranscribiendo(true);
    setErrorVoz('');
    try {
      const r = await transcribirAudio(audio);
      setRespuesta((previa) => [previa.trim(), r.texto.trim()].filter(Boolean).join(' '));
    } catch (e) {
      setErrorVoz(e instanceof Error ? e.message : TEXTOS_CASO.errores.sinConexion);
    } finally {
      setTranscribiendo(false);
    }
  }

  async function preguntarSimulada() {
    if (!onSimular) return;
    setSimulando(true);
    const r = await onSimular({ casilla: s.casilla, texto: texto.trim() || s.texto });
    setSimulando(false);
    if (!r) return;
    setSimulada(r);
    setRespuesta(r.respuesta);
  }

  return (
    <div className="pregunta">
      <div className="micro">
        {T.preguntaSugerida} · {T.casilla}: <b>{nombreCasilla(s.casilla, idioma) ?? s.casilla}</b>
      </div>
      {editando ? (
        <label className="campo" style={{ marginTop: 6 }}>
          <span className="solo-lectores">{T.editar}</span>
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} maxLength={500} autoFocus />
        </label>
      ) : (
        <p className="texto-p">{texto}</p>
      )}
      <div className="porque">
        <b>{T.porQue}:</b> <Quien q="codigo" />
        {s.razon ? textoRazon(s.razon, idioma) : T.porQueInicial}
      </div>
      <label className="respuesta campo">
        <span>{T.respuesta}</span>
        <textarea value={respuesta} onChange={(e) => setRespuesta(e.target.value)} placeholder={T.respuestaAyuda} maxLength={4000} />
      </label>
      {onSimular && (
        <div className="simulada">
          <button type="button" className="boton sec" disabled={ocupado || simulando} onClick={() => void preguntarSimulada()}>
            {T.simular}
          </button>
          {simulando && <span className="cargando">{T.simulando}</span>}
          {simulada && !simulando && (
            <p className="micro" role="status">
              {T.simuladaNota} {simulada.sinModelo && T.simuladaSinModelo}
            </p>
          )}
        </div>
      )}
      {!onSimular && (
        <details className="grabar-detalle">
          <summary>{T.grabar}</summary>
          <p className="micro">{T.grabarAyuda}</p>
          <GrabadoraVoz ocupado={transcribiendo || ocupado} onListo={(a) => void transcribir(a)} />
          {transcribiendo && <p className="cargando">{T.transcribiendo}</p>}
          {errorVoz && (
            <p className="aviso alerta" role="alert">
              {errorVoz}
            </p>
          )}
        </details>
      )}
      <div className="acciones">
        <button type="button" className="boton" disabled={ocupado || !respuesta.trim()} onClick={() => onResponder({ ...base, estado: 'respondida', respuesta: respuesta.trim() })}>
          {T.guardar}
        </button>
        <button type="button" className="boton sec" disabled={ocupado} onClick={() => onResponder({ ...base, estado: 'saltada' })}>
          {T.saltar}
        </button>
        <button type="button" className="boton sec" disabled={ocupado} onClick={() => onResponder({ ...base, estado: 'no_se_sabe' })}>
          {T.noSeSabe}
        </button>
        <button type="button" className="enlace-boton" onClick={() => setEditando(!editando)}>
          {editando ? T.listoEditar : T.editar}
        </button>
      </div>
    </div>
  );
}

function ListaPreguntas({ preguntas, onCasilla }: { preguntas: readonly PreguntaRegistrada[]; onCasilla: (c: IdCasilla | null) => void }) {
  const T = TEXTOS_CASO.entrevista;
  return (
    <div className="tarjeta">
      <h3>{T.lista}</h3>
      <ul className="lista-p">
        {preguntas.map((q) => (
          <li key={q.id} tabIndex={0} onMouseEnter={() => onCasilla(q.casilla)} onFocus={() => onCasilla(q.casilla)} onMouseLeave={() => onCasilla(null)} onBlur={() => onCasilla(null)}>
            <span className={`estado-p ${q.estado}`}>{T.estados[q.estado]}</span>
            <div>
              <div>
                {q.texto}
                <span className="senal">{nombreCasilla(q.casilla, idioma) ?? q.casilla}</span>
                {q.origen === 'editada' && <span className="senal">{T.editada}</span>}
              </div>
              {q.respuesta && <div className="resp-corta">{q.respuesta}</div>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
