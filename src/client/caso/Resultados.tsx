// Paso 6 · Entregables, primero el resultado (diseño §7.3): lo que encontramos y el plan en tres
// carriles; por qué lo creemos; lo que falta; y, plegado, cómo llegó el agente. Se imprime en
// tamaño Carta con @media print (§7.6): chips como [E2-021 · N3] y un anexo de citas al final.
import { TIPOS_ACCION } from '../../nucleo/entregables/tipos';
import { textoRazon } from '../../nucleo/entrevista/simple';
import type { Casilla, Causa, CausaEvaluada, Seleccion } from '../../nucleo/agente/tipos';
import { DIMENSIONES } from '../../nucleo/agente/tipos';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import { idioma } from '../idioma';
import type { RespuestaEntregables } from './api';
import { Chips, EtiquetaNivel } from './Evidencia';
import { causasPorEspina, compararIds, datoChip, formatoUsd, pasosLegibles, punterosDeResultados, rolesDe } from './logica';
import { ListaPasos } from './PuntosDeControl';
import { RevelacionPractica } from './RevelacionPractica';
import { TEXTOS_CASO } from './textos';

interface Props {
  v: VistaCaso;
  respuesta: RespuestaEntregables | null;
  generando: boolean;
  onRegenerar: () => void;
  onDiagnostico: () => void;
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString(idioma === 'en' ? 'en-US' : 'es-MX', { year: 'numeric', month: 'long', day: 'numeric' });

function CasillaTexto({ c }: { c: Casilla }) {
  if (!c.texto) return <span className="micro">—</span>;
  return (
    <>
      {c.texto} <Chips ids={c.evidencia} />
    </>
  );
}

export function Resultados({ v, respuesta, generando, onRegenerar, onDiagnostico }: Props) {
  const T = TEXTOS_CASO.resultados;
  const e = v.agente.estado;
  const ent = respuesta?.entregables ?? null;

  if (!ent)
    return (
      <>
        <div className="tarjeta">
        <h1>{T.titulo}</h1>
        {generando ? <p className="cargando">{TEXTOS_CASO.diagnostico.generando}</p> : <div className="aviso alerta">{T.noHay}</div>}
        {!generando && (
          <button type="button" className="boton" onClick={onDiagnostico}>
            {T.irDiagnostico}
          </button>
        )}
        </div>
        {v.entrevista.practica && e.terminado && <RevelacionPractica casoId={e.id} />}
      </>
    );

  const evaluadas = v.agente.causas;
  const principalEv = evaluadas.find((c) => c.principal) ?? null;
  const principal = principalEv ? (e.causas.find((c) => c.id === principalEv.id) ?? null) : null;
  const descartadas = evaluadas.filter((c) => c.estado === 'descartada');
  const roles = principal ? rolesDe(principal.evidencia, e.afirmaciones) : 0;
  const anexo = punterosDeResultados(v, ent);
  const porId = new Map(e.afirmaciones.map((a) => [a.id, a]));
  const filas = [...(e.esNoEs ?? [])].sort((a, b) => DIMENSIONES.indexOf(a.dimension) - DIMENSIONES.indexOf(b.dimension) || compararIds(a.id, b.id));
  const fuerzas = ent.fuerzas?.fuerzas ?? [];

  return (
    <>
      <div className="solo-impresion encabezado-impreso">
        <h1>Indagora · {e.titulo}</h1>
        <p>
          {T.impresoEncabezado(fecha(ent.generadoEn))}
          {v.entrevista.guion && ` · ${TEXTOS_CASO.casoFicticio}`}
        </p>
      </div>
      <div className="barra-res no-imprimir">
        <span className="micro">{T.generado}</span>
        <span className="acciones" style={{ marginTop: 0 }}>
          {respuesta?.desactualizado && (
            <button type="button" className="boton sec" disabled={generando} onClick={onRegenerar}>
              {T.regenerar}
            </button>
          )}
          <button type="button" className="boton" onClick={() => window.print()}>
            {T.imprimir}
          </button>
        </span>
      </div>
      {respuesta?.desactualizado && <div className="aviso alerta no-imprimir">{T.desactualizado}</div>}

      <section className="resumen-final" aria-labelledby="t-encontramos">
        <h2 id="t-encontramos">{T.encontramos}</h2>
        <p className="micro">{T.causaPrincipal}</p>
        <p className="causa">{ent.resumen?.queEncontramos ?? principal?.enunciado ?? T.sinPrincipal}</p>
        {principal && principalEv && (
          <div className="solidez">
            <EtiquetaNivel nivel={principalEv.nivel} corto />
            <span>{T.solidez(principalEv.nivel, roles)}</span>
            <span>
              <Chips ids={principal.evidencia} />
            </span>
          </div>
        )}
        {ent.resumen && (
          <div className="rejilla2" style={{ marginTop: 10 }}>
            <div>
              <h3>{T.descartamos}</h3>
              <p>{ent.resumen.queDescartamos}</p>
            </div>
            <div>
              <h3>{T.sigue}</h3>
              <p>{ent.resumen.queSigue}</p>
            </div>
          </div>
        )}
        {ent.plan && (
          <>
            <h2 style={{ marginTop: 14 }}>{T.carriles}</h2>
            <div className="carriles">
              {TIPOS_ACCION.map((tipo) => {
                const acciones = ent.plan!.carriles[tipo];
                return (
                  <div className="carril" key={tipo}>
                    <h3>{T.tipos[tipo]}</h3>
                    <div className="tipo">{T.tiposDetalle[tipo]}</div>
                    {acciones.length === 0 && <div className="micro">{T.sinAccion}</div>}
                    {acciones.map((a) => (
                      <div key={a.id} className="accion-carril">
                        <div className="acc">{a.texto}</div>
                        <div>
                          <Chips ids={a.punteros} />
                        </div>
                        <dl>
                          <dt>{T.responsable}</dt>
                          <dd>{a.responsable}</dd>
                          <dt>{T.plazo}</dt>
                          <dd>{T.plazos[a.plazo]}</dd>
                        </dl>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            {ent.plan.verificarPrimero.length > 0 && (
              <>
                <h3 style={{ marginTop: 12 }}>{T.verificarPrimero}</h3>
                <ul className="sugeridos">
                  {ent.plan.verificarPrimero.map((x, i) => (
                    <li key={i}>
                      {x.texto} <Chips ids={x.punteros} /> <span className="verif">{T.porVerificar}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>
      {v.entrevista.practica && <RevelacionPractica casoId={v.agente.estado.id} />}

      <div className="tarjeta" style={{ marginTop: 16 }}>
        <h2>{T.porQue}</h2>
        {filas.length > 0 && (
          <>
            <h3>
              {T.esNoEs} <span className="micro">Kepner y Tregoe (1965)</span>
            </h3>
            <div className="tabla-scroll">
              <table className="t">
                <thead>
                  <tr>
                    <th scope="col">{T.dimension}</th>
                    <th scope="col">{T.es}</th>
                    <th scope="col">{T.noEs}</th>
                    <th scope="col">{T.distincion}</th>
                    <th scope="col">{T.cambio}</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f) => (
                    <tr key={f.id}>
                      <th scope="row">
                        {TEXTOS_CASO.dimensiones[f.dimension]}
                        <div className="micro">{f.pregunta}</div>
                      </th>
                      <td>
                        <CasillaTexto c={f.es} />
                      </td>
                      <td>
                        <CasillaTexto c={f.noEs} />
                      </td>
                      <td>
                        <CasillaTexto c={f.distincion} />
                      </td>
                      <td>
                        <CasillaTexto c={f.cambio} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {e.causas.length > 0 && (
          <>
            <h3 style={{ marginTop: 18 }}>
              {T.ishikawa} <span className="micro">Ishikawa (1976) · {T.ishikawaLeyenda}</span>
            </h3>
            <IshikawaSvg causas={e.causas} evaluadas={evaluadas} espinas={e.seleccion?.espinas ?? 'seis_m'} cabeza={v.entrevista.encuadre.objeto} />
          </>
        )}
        <h3 style={{ marginTop: 18 }}>{T.descartadas}</h3>
        {descartadas.length === 0 ? (
          <p className="micro">{T.sinDescartadas}</p>
        ) : (
          <ul className="sugeridos">
            {descartadas.map((c) => (
              <li key={c.id}>
                <b>{c.id}</b> {e.causas.find((x) => x.id === c.id)?.enunciado} <span className="micro">({T.filas(c.filasExplicadas, c.filasTotales)})</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {ent.porques && ent.porques.cadena.length > 0 && (
        <div className="tarjeta">
          <h2>
            {T.porques} <span className="micro">Ohno (1988)</span>
          </h2>
          <ol className="porques">
            {ent.porques.cadena.map((x) => (
              <li key={x.n}>
                <b>{x.pregunta}</b>
                <div>
                  {x.respuesta} <Chips ids={x.punteros} /> {x.porVerificar && <span className="verif">{T.porVerificar}</span>}
                </div>
              </li>
            ))}
          </ol>
          {ent.porques.cortadaEn !== null && <p className="micro">{T.cortada(ent.porques.cortadaEn)}</p>}
        </div>
      )}

      {ent.fuerzas && fuerzas.length > 0 && (
        <div className="tarjeta">
          <h2>
            {T.fuerzas} <span className="micro">Lewin (1951)</span>
          </h2>
          <p className="ayuda">{ent.fuerzas.cambio}</p>
          <div className="fuerzas">
            {(['impulsa', 'frena'] as const).map((sentido) => (
              <div key={sentido}>
                <h3>{sentido === 'impulsa' ? T.impulsan : T.frenan}</h3>
                <ul>
                  {fuerzas
                    .filter((f) => f.sentido === sentido)
                    .map((f, i) => (
                      <li key={i}>
                        {f.texto} <span className="micro">({T.intensidad[f.intensidad]})</span> <Chips ids={f.punteros} />{' '}
                        {f.creencia && <span className="creencia">{T.creencia(f.creencia)}</span>}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="tarjeta">
        <h2>{T.falta}</h2>
        {ent.verificaciones.map((p) => (
          <div key={p.causa} className="bloque">
            <h3>
              {T.pdsa(p.causa)} <span className="micro">Deming (1993)</span>
            </h3>
            <dl className="ficha">
              <dt>{T.queRevisar}</dt>
              <dd>{p.queRevisar}</dd>
              <dt>{T.conQuien}</dt>
              <dd>{p.conQuien}</dd>
              <dt>{T.confirmaSi}</dt>
              <dd>{p.confirmaSi}</dd>
              <dt>{T.descartaSi}</dt>
              <dd>{p.descartaSi}</dd>
            </dl>
            <div className="tabla-scroll">
              <table className="t">
                <tbody>
                  {p.pasos.map((s) => (
                    <tr key={s.fase}>
                      <th scope="row">{T.fases[s.fase]}</th>
                      <td>
                        {s.texto} <Chips ids={s.punteros} />
                      </td>
                      <td>{s.responsable}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {ent.indicadores.length > 0 && (
          <div className="bloque">
            <h3>
              {T.indicadores} <span className="micro">Doran (1981)</span>
            </h3>
            <div className="tabla-scroll">
              <table className="t">
                <thead>
                  <tr>
                    <th scope="col">{T.indicador}</th>
                    <th scope="col">{T.formula}</th>
                    <th scope="col">{T.lineaBase}</th>
                    <th scope="col">{T.meta}</th>
                    <th scope="col">{T.responsable}</th>
                  </tr>
                </thead>
                <tbody>
                  {ent.indicadores.map((k) => (
                    <tr key={k.id}>
                      <th scope="row">
                        {k.nombre} <Chips ids={k.punteros} />
                        {!k.smart.completa && <div className="micro">{idioma === 'es' ? T.smartFalta(k.smart.faltan.join(', ')) : T.smartIncompleta}</div>}
                      </th>
                      <td>
                        {k.formula}
                        <div className="micro">
                          {T.frecuencia}: {T.frecuencias[k.frecuencia]}
                        </div>
                      </td>
                      <td>{k.lineaBase ?? <span className="micro">{T.sinLineaBase}</span>}</td>
                      <td>
                        {k.meta} · {k.plazo}
                      </td>
                      <td>{k.responsable}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="bloque">
          <h3>
            {T.pareto} <span className="micro">Juran (1951)</span>
          </h3>
          {ent.pareto ? (
            <div className="tabla-scroll">
              <table className="t pareto">
                <tbody>
                  {ent.pareto.barras.map((b) => (
                    <tr key={b.categoria}>
                      <th scope="row">{b.categoria}</th>
                      <td>
                        {b.valor} {b.unidad}
                      </td>
                      <td className="celda-barra">
                        <span className="barra">
                          <i style={{ width: `${b.porcentaje}%` }} />
                        </span>
                        {b.porcentaje} % · {b.acumulado} %
                      </td>
                      <td>
                        <Chips ids={b.afirmaciones} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="micro">{ent.motivoSinPareto ? T.sinPareto[ent.motivoSinPareto] : '—'}</p>
          )}
        </div>
        <div className="bloque">
          <h3>{T.faltaCriterio}</h3>
          {v.agente.criterio.faltantesClave.length ? (
            <ul className="sugeridos">
              {v.agente.criterio.faltantesClave.map((c, i) => (
                <li key={i}>{textoRazon(c, idioma)}</li>
              ))}
            </ul>
          ) : (
            <p className="micro">{T.criterioCompleto}</p>
          )}
          {v.sugerencias.roles.length > 0 && (
            <p>
              <b>{T.rolesSiguientes}:</b> {v.sugerencias.roles.join(' · ')}
            </p>
          )}
          {/* La guía la arma el código en español (entregables/guia.ts): solo se muestra en español. */}
          {idioma === 'es' && ent.guia.length > 0 && (
            <>
              <h3>{T.preguntas}</h3>
              <ul className="sugeridos">
                {ent.guia.map((g, i) => (
                  <li key={i}>
                    {g.pregunta} <span className="micro">{T.paraQuien}: {g.paraQuien}</span> <Chips ids={g.punteros} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        {ent.faltan.length > 0 && (
          <div className="bloque">
            <h3>{T.noSalio}</h3>
            <ul className="sugeridos">
              {ent.faltan.map((f) => (
                <li key={f.subagente}>
                  {T.subagentes[f.subagente]}: {T.motivosFalta[f.motivo]}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {anexo.length > 0 && (
        <div className="tarjeta anexo-tarjeta">
          <h2>{T.anexo}</h2>
          <p className="micro">{T.anexoAyuda}</p>
          <div className="anexo">
            {anexo.map((aid) => {
              const a = porId.get(aid)!;
              const d = datoChip(a, v.agente.niveles);
              return (
                <p key={aid}>
                  <b className="mono">
                    {d.id} · N{d.nivel}
                  </b>{' '}
                  “{d.cita}” <span className="micro">— {d.hablante}{d.turno !== null && `, ${TEXTOS_CASO.chip.turno} ${d.turno}`}</span>
                </p>
              );
            })}
          </div>
        </div>
      )}

      <details className="auditar">
        <summary>{T.auditar}</summary>
        <p className="micro">{T.auditarAyuda}</p>
        <h3>{TEXTOS_CASO.diagnostico.criterio}</h3>
        <ul className="sugeridos">
          {v.agente.criterio.cumplidosClave.map((c, i) => (
            <li key={`c${i}`}>✓ {textoRazon(c, idioma)}</li>
          ))}
          {v.agente.criterio.faltantesClave.map((c, i) => (
            <li key={`f${i}`}>✕ {textoRazon(c, idioma)}</li>
          ))}
        </ul>
        <p className="micro">
          {T.gasto(formatoUsd(e.presupuesto.usd), e.presupuesto.pasos, e.presupuesto.pasosMax)} · {T.gastoEntregables(formatoUsd(ent.costoUsd))}
        </p>
        <h3>{T.traza}</h3>
        <ListaPasos pasos={pasosLegibles(e.traza)} />
      </details>
    </>
  );
}

// Espina de pescado en SVG (escala a la página y se lee en blanco y negro): la cabeza a la
// derecha con el problema; tres familias arriba y tres abajo, cada una con sus causas.
function IshikawaSvg({ causas, evaluadas, espinas, cabeza }: { causas: readonly Causa[]; evaluadas: readonly CausaEvaluada[]; espinas: Seleccion['espinas']; cabeza: string }) {
  const T = TEXTOS_CASO.resultados;
  const grupos = causasPorEspina(causas, evaluadas, espinas);
  const xs = [90, 330, 570];
  const lineas = partir(cabeza, 18).slice(0, 3);
  return (
    <div className="ishikawa">
      <svg viewBox="0 0 860 300" role="img" aria-label={T.ishikawaEtiqueta}>
        <line x1="40" y1="150" x2="700" y2="150" stroke="currentColor" strokeWidth="2.5" />
        <rect x="702" y="104" width="150" height="92" rx="6" fill="none" stroke="currentColor" strokeWidth="2" />
        {lineas.map((l, i) => (
          <text key={i} x="777" y={150 - (lineas.length - 1) * 9 + i * 18 + 4} textAnchor="middle" fontSize="13" fontWeight="600">
            {l}
          </text>
        ))}
        {grupos.map((g, i) => {
          const arriba = i < 3;
          const x = xs[i % 3]!;
          const y0 = arriba ? 30 : 270;
          const visibles = g.causas.slice(0, 3);
          return (
            <g key={g.espina}>
              <line x1={x} y1={y0} x2={x + 110} y2={150} stroke="currentColor" strokeWidth="1.6" />
              <text x={x - 6} y={arriba ? 20 : 292} fontSize="13" fontWeight="600">
                {TEXTOS_CASO.espinas[g.espina]}
              </text>
              {visibles.length === 0 && (
                <text className="halo" x={x + 40} y={y0 + (150 - y0) * 0.45 + 4} fontSize="12">
                  —
                </text>
              )}
              {visibles.map((c, j) => {
                const f = 0.25 + j * 0.25;
                const px = x + 110 * f;
                const py = y0 + (150 - y0) * f;
                const marca = c.principal ? ' ★' : c.estado === 'descartada' ? ' ✕' : c.estado === 'explica_todo' ? '' : ' ?';
                const extra = j === 2 && g.causas.length > 3 ? ` +${g.causas.length - 3}` : '';
                return (
                  <g key={c.id}>
                    <line x1={px} y1={py} x2={px + 40} y2={py} stroke="currentColor" strokeWidth="1" />
                    <text className="halo" x={px + 44} y={py + 4} fontSize="12.5" fontWeight={c.principal ? 700 : 400}>
                      {`${c.id} · N${c.nivel}${marca}${extra}`}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      {/* En celular el SVG no se lee: la misma información como lista por familia. */}
      <ul className="ishikawa-lista">
        {grupos.map((g) => (
          <li key={g.espina}>
            <b>{TEXTOS_CASO.espinas[g.espina]}</b>
            {g.causas.length === 0 ? ' —' : g.causas.map((c) => ` · ${c.id} N${c.nivel}${c.principal ? ' ★' : c.estado === 'descartada' ? ' ✕' : c.estado === 'explica_todo' ? '' : ' ?'}`).join('')}
          </li>
        ))}
      </ul>
    </div>
  );
}

function partir(texto: string, ancho: number): string[] {
  const salida: string[] = [];
  let actual = '';
  for (const p of texto.split(/\s+/).filter(Boolean)) {
    if (actual && (actual + ' ' + p).length > ancho) {
      salida.push(actual);
      actual = p;
    } else actual = actual ? `${actual} ${p}` : p;
  }
  if (actual) salida.push(actual);
  return salida;
}
