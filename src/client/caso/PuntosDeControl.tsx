// Pasos del agente contados en palabras: qué se intentó, quién lo pidió y si el código lo aprobó.
// El texto que arma el código en español solo se muestra en español; en inglés va la razón
// traducida desde su clave (o, si no la hay, solo "rechazado").
import type { EventoTraza } from '../../nucleo/agente/tipos';
import { textoRazon } from '../../nucleo/entrevista/simple';
import { idioma } from '../idioma';
import { Quien } from './Evidencia';
import { pasosLegibles, type PasoLegible, type RechazoLegible } from './logica';
import { TEXTOS_CASO } from './textos';

const textoRechazo = (r: RechazoLegible) => (r.razon ? textoRazon(r.razon, idioma) : idioma === 'es' ? r.detalle : TEXTOS_CASO.diagnostico.rechazado);

export function ListaPasos({ pasos }: { pasos: readonly PasoLegible[] }) {
  const T = TEXTOS_CASO.diagnostico;
  return (
    <ul className="pasos-ag">
      {pasos.map((p) => {
        if (p.tipo === 'fin')
          return (
            <li key={p.n}>
              <span className={`marca-ok ${p.motivo === 'criterio' ? 'si' : 'esp'}`} aria-hidden="true">
                {p.motivo === 'criterio' ? '✓' : '■'}
              </span>
              <div>
                <b>{T.fin[p.motivo]}</b>
              </div>
            </li>
          );
        if (p.tipo === 'rechazo')
          return (
            <li key={p.n}>
              <span className="marca-ok no" aria-label={T.rechazado}>
                ✕
              </span>
              <div>
                <b>{p.accion ? TEXTOS_CASO.acciones[p.accion] : T.rechazado}</b> <Quien q="codigo" />
                <div className="resp-corta">{textoRechazo(p.rechazo)}</div>
              </div>
            </li>
          );
        const estado = p.aprobado === null ? 'esp' : p.aprobado ? 'si' : 'no';
        return (
          <li key={p.n}>
            <span className={`marca-ok ${estado}`} aria-label={p.aprobado === null ? T.corriendo : p.aprobado ? T.aprobado : T.rechazado}>
              {p.aprobado === null ? '…' : p.aprobado ? '✓' : '✕'}
            </span>
            <div>
              <b>{TEXTOS_CASO.acciones[p.accion]}</b> {p.porCodigo ? <Quien q="codigo" /> : <Quien q="modelo" />}
              <div className="resp-corta">{p.porCodigo && p.razon ? textoRazon(p.razon, idioma) : p.justificacion}</div>
              {p.rechazo && <div className="resp-corta rechazo">{textoRechazo(p.rechazo)}</div>}
              {p.aprobado && p.resumen && idioma === 'es' && <div className="resp-corta">{p.resumen}</div>}
              {p.notas.length > 0 && (
                <details className="notas">
                  <summary>{T.notas(p.notas.length)}</summary>
                  <ul>
                    {p.notas.map((x, i) => (
                      <li key={i}>{textoRechazo(x)}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function PuntosDeControl({ eventos }: { eventos: readonly EventoTraza[] }) {
  return (
    <div className="aviso ok">
      <h3>{TEXTOS_CASO.entrevista.puntos}</h3>
      <ListaPasos pasos={pasosLegibles(eventos)} />
    </div>
  );
}
