// Paso 4 · Entrevistas por rol (Denzin 1978; Glaser y Strauss 1967) y documentos, la única vía a N4.
import { useState } from 'react';
import type { EventoTraza } from '../../nucleo/agente/tipos';
import { CASO_TALLER } from '../../nucleo/casos/taller';
import { CASOS_PREPARADOS_PUBLICOS } from '../../nucleo/laboratorio/casosPublicos';
import type { IdCasilla } from '../../nucleo/entrevista/tipos';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import type { PreguntaEnviada, RespuestaSimulada } from './api';
import { fuentesGuionPendientes, listoParaDiagnosticar } from './logica';
import { PasoEntrevista } from './PasoEntrevista';
import { PuntosDeControl } from './PuntosDeControl';
import { TEXTOS_CASO } from './textos';

interface Props {
  v: VistaCaso;
  ocupado: boolean;
  puntos: readonly EventoTraza[];
  onAbrir: (quien: { fuente: string } | { rol: string }) => void;
  onDocumento: (d: { fuente: string } | { titulo: string; texto: string }) => void;
  onResponder: (p: PreguntaEnviada) => void;
  onTerminar: () => void;
  onCasilla: (c: IdCasilla | null) => void;
  onDiagnostico: () => void;
  onSimular?: (p: { casilla: string; texto: string }) => Promise<RespuestaSimulada | null>;
}

export function PasoRoles({ v, ocupado, puntos, onAbrir, onDocumento, onResponder, onTerminar, onCasilla, onDiagnostico, onSimular }: Props) {
  const T = TEXTOS_CASO.roles;
  const abierta = v.entrevista.entrevistaAbierta;
  const [otro, setOtro] = useState('');
  const [doc, setDoc] = useState({ titulo: '', texto: '' });

  if (abierta) return <PasoEntrevista v={v} fuente={abierta} ocupado={ocupado} puntos={[]} onResponder={onResponder} onTerminar={onTerminar} onCasilla={onCasilla} onSimular={onSimular} />;

  const guion = !!v.entrevista.guion;
  const pendientes = guion ? fuentesGuionPendientes(CASO_TALLER.fuentes, v.agente.estado.fuentes.map((f) => f.id)) : [];
  const entrevistados = new Set(v.entrevista.entrevistas.map((x) => x.rol));
  const sugeridos = [...v.sugerencias.roles, ...v.entrevista.encuadre.roles].filter((r, i, xs) => !entrevistados.has(r) && xs.indexOf(r) === i);
  const listo = listoParaDiagnosticar(v);
  // Práctica: solo las personas y los documentos de la empresa simulada (el Worker rechaza otros).
  const practica = CASOS_PREPARADOS_PUBLICOS.find((x) => x.caso.id === v.entrevista.practica)?.caso ?? null;
  const titulosHechos = new Set(v.agente.estado.fuentes.filter((f) => f.tipo === 'documento').map((f) => f.titulo));
  const rolesPractica = practica ? practica.personas.map((p) => p.rol).filter((r) => !entrevistados.has(r)) : [];
  const docsPractica = practica ? practica.documentos.filter((d) => !titulosHechos.has(d.titulo)) : [];

  return (
    <>
      <div className="tarjeta">
        <h1>{T.titulo}</h1>
        <p className="ayuda">{TEXTOS_CASO.entrevista.ayudaRol}</p>
        {puntos.length > 0 && <PuntosDeControl eventos={puntos} />}
        <h3>{T.hechas}</h3>
        <div className="pestanas-rol">
          {v.entrevista.entrevistas.map((x) => (
            <span key={x.fuente} className="hecha etiqueta-rol">
              {x.fuente} · {x.rol}
            </span>
          ))}
          {v.agente.estado.fuentes
            .filter((f) => f.tipo === 'documento')
            .map((f) => (
              <span key={f.id} className="hecha etiqueta-rol">
                {f.id} · {f.titulo}
              </span>
            ))}
        </div>
        <h3 style={{ marginTop: 14 }}>{T.nueva}</h3>
        {guion ? (
          pendientes.length ? (
            <div className="acciones">
              {pendientes.map((f) => (
                <button
                  key={f.fuente}
                  type="button"
                  className="boton sec"
                  disabled={ocupado}
                  onClick={() => (f.tipo === 'documento' ? onDocumento({ fuente: f.fuente }) : onAbrir({ fuente: f.fuente }))}
                >
                  {f.tipo === 'documento' ? T.documentoTaller(f.titulo) : T.entrevistaTaller(f.rol)}
                </button>
              ))}
            </div>
          ) : (
            <p className="micro">{T.todasHechas}</p>
          )
        ) : practica ? (
          <>
            <p className="micro">{T.personasPractica}</p>
            <div className="acciones">
              {rolesPractica.map((r) => (
                <button key={r} type="button" className="boton sec" disabled={ocupado} onClick={() => onAbrir({ rol: r })}>
                  {r}
                </button>
              ))}
              {docsPractica.map((d) => (
                <button key={d.id} type="button" className="boton sec" disabled={ocupado} onClick={() => onDocumento({ fuente: d.id })}>
                  {T.documentoTaller(d.titulo)}
                </button>
              ))}
            </div>
            {!rolesPractica.length && !docsPractica.length && <p className="micro">{T.todasHechas}</p>}
          </>
        ) : (
          <>
            <div className="acciones">
              {sugeridos.map((r) => (
                <button key={r} type="button" className="boton sec" disabled={ocupado} onClick={() => onAbrir({ rol: r })}>
                  {r}
                </button>
              ))}
            </div>
            <form
              className="acciones"
              onSubmit={(e) => {
                e.preventDefault();
                if (otro.trim()) onAbrir({ rol: otro.trim() });
              }}
            >
              <label className="campo" style={{ flex: 1, minWidth: 200, marginBottom: 0 }}>
                <span>{T.otroRolEtiqueta}</span>
                <input value={otro} onChange={(e) => setOtro(e.target.value)} maxLength={80} />
              </label>
              <button type="submit" className="boton sec" disabled={ocupado || !otro.trim()} style={{ alignSelf: 'flex-end' }}>
                {T.abrir}
              </button>
            </form>
          </>
        )}
      </div>

      {!guion && !practica && (
        <div className="tarjeta">
          <h2>{T.documento}</h2>
          <p className="ayuda">{T.documentoAyuda}</p>
          <label className="campo">
            <span>{T.documentoTitulo}</span>
            <input value={doc.titulo} onChange={(e) => setDoc({ ...doc, titulo: e.target.value })} maxLength={120} />
          </label>
          <label className="campo">
            <span>{T.documentoTexto}</span>
            <textarea value={doc.texto} onChange={(e) => setDoc({ ...doc, texto: e.target.value })} rows={6} maxLength={60000} />
          </label>
          <button type="button" className="boton sec" disabled={ocupado || !doc.titulo.trim() || !doc.texto.trim()} onClick={() => onDocumento({ titulo: doc.titulo.trim(), texto: doc.texto.trim() })}>
            {T.agregar}
          </button>
        </div>
      )}

      <div className="tarjeta">
        <span className={`listo ${listo ? 'si' : 'no'}`}>{listo ? `✓ ${TEXTOS_CASO.panel.listoSi}` : TEXTOS_CASO.panel.listoNo}</span>
        {!listo && <p className="micro">{T.antesDeTiempo}</p>}
        <div className="acciones">
          <button type="button" className={`boton${listo ? '' : ' sec'}`} disabled={ocupado} onClick={onDiagnostico}>
            {T.irDiagnostico}
          </button>
        </div>
      </div>
    </>
  );
}
