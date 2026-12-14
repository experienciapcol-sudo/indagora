// Paso 1 · Encuadre (Block 1981; Schein 1999). Formulario corto, sin modelo.
import { useState } from 'react';
import type { Encuadre } from '../../nucleo/entrevista/tipos';
import { CASOS_PREPARADOS_PUBLICOS } from '../../nucleo/laboratorio/casosPublicos';
import { TEXTOS_CASO } from './textos';

interface Props {
  encuadre: Encuadre | null; // el del caso en curso: se muestra sin editar
  ocupado: boolean;
  onEmpezar: (e: Encuadre) => void;
  onTaller: () => void;
  onPractica: (id: string) => void;
}

const lineas = (s: string) =>
  s
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

export function PasoEncuadre({ encuadre, ocupado, onEmpezar, onTaller, onPractica }: Props) {
  const T = TEXTOS_CASO.encuadre;
  const [f, setF] = useState({ quienPide: '', objeto: '', decision: '', alcance: '', roles: '', documentos: '' });
  const [aviso, setAviso] = useState('');
  const campo = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });

  if (encuadre) {
    const filas: [string, string][] = [
      [T.quienPide, encuadre.quienPide],
      [T.objeto, encuadre.objeto],
      [T.decision, encuadre.decision],
      [T.alcance, encuadre.alcance],
      [T.roles, encuadre.roles.join(' · ')],
      [T.documentos, encuadre.documentos.join(' · ')],
    ];
    return (
      <div className="tarjeta">
        <h1>{T.titulo}</h1>
        <h2>{T.resumen}</h2>
        <dl className="resumen-encuadre">
          {filas.map(([k, x]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{x || '—'}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }

  function enviar(ev: { preventDefault: () => void }) {
    ev.preventDefault();
    const e: Encuadre = {
      quienPide: f.quienPide.trim(),
      objeto: f.objeto.trim(),
      decision: f.decision.trim(),
      alcance: f.alcance.trim(),
      roles: lineas(f.roles),
      documentos: lineas(f.documentos),
    };
    if (!e.quienPide || !e.objeto || !e.decision || !e.alcance) return setAviso(T.faltan);
    setAviso('');
    onEmpezar(e);
  }

  return (
    <>
      <div className="encabezado-pagina">
        <h1>{T.titulo}</h1>
        <p className="ayuda">{T.ayuda}</p>
      </div>
      <section className="tarjeta lista" aria-labelledby="t-empezar">
        <div className="tarjeta-cab">
          <h2 id="t-empezar">{T.empezarTitulo}</h2>
          <p className="ayuda">{T.empezarAyuda}</p>
        </div>
        <ul className="filas">
          <li className="sub">{T.grupoEjemplo}</li>
          <li className="fila">
            <div>
              <b>{T.tallerTitulo}</b>
              <div className="micro">{T.tallerAyuda}</div>
            </div>
            <button type="button" className="boton" disabled={ocupado} onClick={onTaller} aria-label={T.taller}>
              {T.usar}
            </button>
          </li>
          <li className="sub">{T.practica}</li>
          {CASOS_PREPARADOS_PUBLICOS.map(({ caso }) => (
            <li className="fila" key={caso.id}>
              <div>
                <b>{caso.empresa.nombre}</b>
                <div className="micro">{caso.empresa.descripcion}</div>
              </div>
              <button type="button" className="boton sec" disabled={ocupado} onClick={() => onPractica(caso.id)} aria-label={T.practicar(caso.empresa.nombre)}>
                {T.practicarCorto}
              </button>
            </li>
          ))}
          <li className="pie-filas micro">{T.practicaAyuda}</li>
        </ul>
      </section>
      <section className="tarjeta" aria-labelledby="t-propio">
        <h2 id="t-propio">{T.propioTitulo}</h2>
        <p className="ayuda">{T.propioAyuda}</p>
      <form onSubmit={enviar} noValidate>
        <div className="rejilla2">
          <label className="campo">
            <span>{T.quienPide}</span>
            <input {...campo('quienPide')} maxLength={80} />
          </label>
          <label className="campo">
            <span>{T.objeto}</span>
            <input {...campo('objeto')} maxLength={160} placeholder={T.objetoEjemplo} />
          </label>
        </div>
        <label className="campo">
          <span>{T.decision}</span>
          <input {...campo('decision')} maxLength={300} />
        </label>
        <label className="campo">
          <span>{T.alcance}</span>
          <input {...campo('alcance')} maxLength={300} />
        </label>
        <div className="rejilla2">
          <label className="campo">
            <span>{T.roles}</span>
            <textarea {...campo('roles')} rows={3} />
          </label>
          <label className="campo">
            <span>{T.documentos}</span>
            <textarea {...campo('documentos')} rows={3} />
          </label>
        </div>
        {aviso && (
          <p className="aviso alerta" role="alert">
            {aviso}
          </p>
        )}
        <div className="acciones">
          <button type="submit" className="boton sec" disabled={ocupado}>
            {T.empezar}
          </button>
        </div>
      </form>
      </section>
    </>
  );
}
