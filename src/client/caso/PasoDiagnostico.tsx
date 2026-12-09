// Paso 5 · Diagnóstico: el bucle de siempre (decisor + guardas) sigue desde lo que dejaron las
// entrevistas. Se cuenta en palabras; si el criterio no se cumple, se dice qué falta.
import { textoRazon } from '../../nucleo/entrevista/simple';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import type { EntregablesGuiados } from '../../nucleo/entregables/tipos';
import { idioma } from '../idioma';
import { Quien } from './Evidencia';
import { formatoUsd, pasosLegibles } from './logica';
import { ListaPasos } from './PuntosDeControl';
import { TEXTOS_CASO } from './textos';

interface Props {
  v: VistaCaso;
  ocupado: boolean;
  corriendo: boolean;
  generando: boolean;
  entregables: EntregablesGuiados | null;
  onCorrer: () => void;
  onDetener: () => void;
  onRoles: () => void;
  onResultados: () => void;
}

const SUBAGENTES = ['plan_carriles', 'cinco_porques', 'verificacion_pdsa', 'resumen', 'campo_fuerzas', 'indicadores'] as const;

export function PasoDiagnostico({ v, ocupado, corriendo, generando, entregables, onCorrer, onDetener, onRoles, onResultados }: Props) {
  const T = TEXTOS_CASO.diagnostico;
  const R = TEXTOS_CASO.resultados;
  const e = v.agente.estado;
  const criterio = v.agente.criterio;
  const empezado = e.traza.some((ev) => ev.tipo === 'decision' && ev.por !== 'codigo');
  const pasos = pasosLegibles(e.traza);
  const terminado = e.terminado;
  const faltas = new Map((entregables?.faltan ?? []).map((f) => [f.subagente, f]));

  return (
    <>
      <div className="tarjeta">
        <h1>{T.titulo}</h1>
        <p className="ayuda">
          <Quien q="modelo" />
          {T.ayuda1} <Quien q="codigo" />
          {T.ayuda2}
        </p>
        <div className="acciones">
          {corriendo ? (
            <>
              <span className="cargando">{T.corriendo}</span>
              <button type="button" className="boton sec" onClick={onDetener}>
                {T.detener}
              </button>
            </>
          ) : (
            !terminado && (
              <button type="button" className="boton" disabled={ocupado} onClick={onCorrer}>
                {empezado ? T.seguir : T.correr}
              </button>
            )
          )}
          {terminado && (
            <button type="button" className="boton" disabled={ocupado || generando} onClick={onResultados}>
              {T.verResultados}
            </button>
          )}
        </div>
        {terminado && (
          <div className={`aviso ${terminado.motivo === 'criterio' ? 'ok' : 'alerta'}`} role="status">
            {T.fin[terminado.motivo]}
          </div>
        )}
        <p className="micro">{R.gasto(formatoUsd(e.presupuesto.usd), e.presupuesto.pasos, e.presupuesto.pasosMax)}</p>
      </div>

      <div className="tarjeta">
        <h2>{T.criterio}</h2>
        {criterio.cumplidosClave.length > 0 && (
          <>
            <h3>{T.cumplidos}</h3>
            <ul className="sugeridos">
              {criterio.cumplidosClave.map((c, i) => (
                <li key={i}>✓ {textoRazon(c, idioma)}</li>
              ))}
            </ul>
          </>
        )}
        {criterio.faltantesClave.length > 0 && (
          <div className="aviso alerta">
            <b>{T.noSostiene}</b> {T.faltantes}:
            <ul>
              {criterio.faltantesClave.map((c, i) => (
                <li key={i}>{textoRazon(c, idioma)}</li>
              ))}
            </ul>
            {T.parcial}
            <div className="acciones">
              <button type="button" className="boton sec" disabled={ocupado} onClick={onRoles}>
                {T.volverRoles}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="tarjeta">
        <h2>{T.avance}</h2>
        {pasos.length ? <ListaPasos pasos={pasos} /> : <p className="micro">{T.sinPasos}</p>}
      </div>

      {(terminado || generando) && (
        <div className="tarjeta">
          <h3>{T.entregables}</h3>
          {generando && <p className="cargando">{T.generando}</p>}
          <div className="subag">
            {SUBAGENTES.map((s) => {
              const f = faltas.get(s);
              return (
                <div key={s}>
                  <b>{R.subagentes[s]}</b>
                  <div className="tope">{generando ? '…' : !entregables ? '—' : f ? `✕ ${R.motivosFalta[f.motivo]}` : '✓'}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
