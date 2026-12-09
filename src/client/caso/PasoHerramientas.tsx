// Paso 3 · Herramientas elegidas (Kepner y Tregoe 1965; Weisbord 1976). Lo decide una regla del
// código, visible, no el modelo. También sugiere a quién entrevistar después.
import { CATALOGO } from '../../nucleo/entrevista/catalogo';
import { NOMBRE_HERRAMIENTA, nombreCasilla, textoRazon } from '../../nucleo/entrevista/simple';
import type { EstadoHerramienta } from '../../nucleo/entrevista/tipos';
import type { VistaCaso } from '../../nucleo/entrevista/vista';
import { idioma } from '../idioma';
import { Quien } from './Evidencia';
import { TEXTOS_CASO } from './textos';

const EN_PANEL = new Set(CATALOGO.filter((h) => h.grupo !== 'motor').map((h) => h.id));

export function PasoHerramientas({ v, onRoles }: { v: VistaCaso; onRoles: () => void }) {
  const T = TEXTOS_CASO.herramientas;
  const estado = (h: string) => v.seleccion.find((s) => s.herramienta === h)?.estado;
  const ruta = estado('es_no_es') === 'elegida' ? T.rutaAguda : estado('weisbord') === 'elegida' ? T.rutaCronica : T.rutaPendiente;
  const grupo = (e: EstadoHerramienta, titulo: string) => {
    const hs = v.seleccion.filter((s) => s.estado === e && EN_PANEL.has(s.herramienta));
    if (hs.length === 0) return null;
    return (
      <>
        <h3>{titulo}</h3>
        <ul className="sugeridos">
          {hs.map((s) => (
            <li key={s.herramienta}>
              <b>{NOMBRE_HERRAMIENTA[idioma][s.herramienta]}</b>: {textoRazon(s.razon, idioma)}
            </li>
          ))}
        </ul>
      </>
    );
  };
  const casillas = (ids: readonly string[]) => ids.map((c) => nombreCasilla(c as never, idioma) ?? c).join(' · ');

  return (
    <>
      <div className="tarjeta">
        <h1>{T.titulo}</h1>
        <p className="ayuda">
          <Quien q="codigo" />
          {T.ayuda}
        </p>
        <div className="aviso">
          <b>{T.ruta}:</b> {ruta}
        </div>
        {grupo('elegida', T.elegidas)}
        {grupo('candidata', T.pendientes)}
        {grupo('no_aplica', T.noAplica)}
      </div>
      <div className="tarjeta">
        <h2>{T.aQuien}</h2>
        <p className="ayuda">
          <Quien q="codigo" />
          {T.aQuienAyuda}
        </p>
        {v.sugerencias.roles.length ? (
          <ol className="sugeridos">
            {v.sugerencias.roles.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        ) : (
          <p className="micro">{T.sinRoles}</p>
        )}
        {v.sugerencias.corroborables.length > 0 && (
          <p className="micro">
            <b>{T.corroborables}:</b> {casillas(v.sugerencias.corroborables)}
          </p>
        )}
        {v.sugerencias.documentos.length > 0 && (
          <p className="micro">
            <b>{T.documentos}:</b> {casillas(v.sugerencias.documentos)}
          </p>
        )}
        <div className="acciones">
          <button type="button" className="boton" onClick={onRoles}>
            {T.empezarRoles}
          </button>
        </div>
      </div>
    </>
  );
}
