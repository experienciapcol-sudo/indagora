// Panel de herramientas (diseño §7.2): todo el catálogo por grupo, con estado, autor, razón y, en
// las elegidas, sus casillas con nivel y chips. La casilla de la pregunta actual se resalta.
import { CATALOGO } from '../../nucleo/entrevista/catalogo';
import { NOMBRE_HERRAMIENTA, nombreCasilla, textoRazon } from '../../nucleo/entrevista/simple';
import type { IdCasilla } from '../../nucleo/entrevista/tipos';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import { idioma } from '../idioma';
import { Chip, Chips, EtiquetaNivel, Quien } from './Evidencia';
import { corroboracionesPendientes, listoParaDiagnosticar, type Corroboracion } from './logica';
import { TEXTOS_CASO } from './textos';

interface Props {
  v: VistaCaso | null;
  casillaActual: IdCasilla | null;
  ocupado: boolean;
  onConfirmar: (clave: string, confirmada: boolean) => void;
  onCerrar: () => void;
}

const GRUPOS = ['causa', 'decidir', 'medir'] as const;
const ICONO = { elegida: '✓', candidata: '?', no_aplica: '–' } as const;

export function Panel({ v, casillaActual, ocupado, onConfirmar, onCerrar }: Props) {
  const T = TEXTOS_CASO.panel;
  const listo = v ? listoParaDiagnosticar(v) : false;
  const pendientes = v ? corroboracionesPendientes(v.agente.niveles) : [];

  const tarjetaCorro = (p: Corroboracion) => (
    <div className="corro" key={p.clave}>
      <b>{T.corroTitulo}</b>
      <div>
        <Chip id={p.a} /> {T.corroY} <Chip id={p.b} />
      </div>
      <div className="micro">
        <Quien q="modelo" />
        {T.corroAyuda}
      </div>
      <div className="acciones">
        <button type="button" className="boton peq" disabled={ocupado} onClick={() => onConfirmar(p.clave, true)}>
          {T.confirmar}
        </button>
        <button type="button" className="boton sec peq" disabled={ocupado} onClick={() => onConfirmar(p.clave, false)}>
          {T.noConfirmar}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="panel-cab">
        <h2>
          {T.titulo}
          <button type="button" className="boton sec peq cerrar-panel" onClick={onCerrar}>
            {T.cerrar}
          </button>
        </h2>
        {v && <span className={`listo ${listo ? 'si' : 'no'}`}>{listo ? `✓ ${T.listoSi}` : T.listoNo}</span>}
        <div className="micro" style={{ marginTop: 6 }}>
          <Quien q="codigo" />
          {T.nota}
        </div>
      </div>
      {!v && <p className="fuera">{T.sinCaso}</p>}
      {pendientes.slice(0, 2).map(tarjetaCorro)}
      {pendientes.length > 2 && (
        <details className="fuera">
          <summary>{T.masCorro(pendientes.length - 2)}</summary>
          {pendientes.slice(2).map(tarjetaCorro)}
        </details>
      )}
      {v &&
        GRUPOS.map((g) => (
          <div className="grupo" key={g}>
            <h3>{T.grupos[g]}</h3>
            {CATALOGO.filter((h) => h.grupo === g).map((h) => {
              const sel = v.seleccion.find((s) => s.herramienta === h.id);
              const estado = sel?.estado ?? 'no_aplica';
              const comp = estado === 'elegida' ? v.completitud.find((c) => c.herramienta === h.id) : undefined;
              const pct = comp ? Math.round(comp.porcentaje * 100) : 0;
              const abierta = !!comp && comp.casillas.some((c) => c.id === casillaActual);
              return (
                <details className={`herr ${estado}`} key={h.id} open={abierta || undefined}>
                  <summary>
                    <span className="icono" aria-hidden="true">
                      {ICONO[estado]}
                    </span>
                    <span>
                      <span className="nombre">{NOMBRE_HERRAMIENTA[idioma][h.id]}</span>
                      <br />
                      <span className="autor">
                        {h.autores} ({h.anio})
                      </span>
                      {sel && <div className="razon">{textoRazon(sel.razon, idioma)}</div>}
                      {comp && (
                        <>
                          <div className="barra" role="img" aria-label={`${pct} % ${T.completa}`}>
                            <i style={{ width: `${pct}%` }} />
                          </div>
                          <div className="pct">
                            <span>
                              {pct} % {T.completa}
                            </span>
                            <span>{comp.minimo ? `✓ ${T.minimoSi}` : T.minimoNo}</span>
                          </div>
                        </>
                      )}
                    </span>
                    <span className="estado">{T.estados[estado]}</span>
                  </summary>
                  {comp && (
                    <div className="casillas">
                      {comp.casillas.map((c) => (
                        <div key={c.id} className={`casilla${c.id === casillaActual ? ' actual' : ''}${c.nivel === 0 ? ' vacia' : ''}`}>
                          <div className="cab">
                            <b>{nombreCasilla(c.id, idioma) ?? c.id}</b>
                            {c.porAnalizar ? (
                              <span className="por-analizar">{T.porAnalizar}</span>
                            ) : c.noSeSabe ? (
                              <span className="por-analizar">{T.noSeSabe}</span>
                            ) : (
                              <EtiquetaNivel nivel={c.nivel} corto />
                            )}
                          </div>
                          {c.evidencia.length > 0 && (
                            <div className="ev">
                              <Chips ids={c.evidencia} />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </details>
              );
            })}
          </div>
        ))}
    </>
  );
}
