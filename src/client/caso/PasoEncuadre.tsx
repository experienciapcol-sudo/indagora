// Paso 1 · Encuadre (Block 1981; Schein 1999). Formulario corto, sin modelo.
import { useState } from 'react';
import type { Encuadre } from '../../nucleo/entrevista/tipos';
import { CASOS_PREPARADOS_PUBLICOS } from '../../nucleo/laboratorio/casosPublicos';
import { Quien } from './Evidencia';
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
    <div className="tarjeta">
      <h1>{T.titulo}</h1>
      <p className="ayuda">
        <Quien q="tu" />
        {T.ayuda}
      </p>
      <div className="aviso">
        <div className="acciones" style={{ marginTop: 0 }}>
          <button type="button" className="boton" disabled={ocupado} onClick={onTaller}>
            {T.taller}
          </button>
        </div>
        <p className="micro" style={{ margin: '6px 0 0' }}>
          {T.tallerAyuda}
        </p>
      </div>
      <details className="aviso practica">
        <summary>
          <b>{T.practica}</b>
        </summary>
        <p className="micro">{T.practicaAyuda}</p>
        <ul className="lista-practica">
          {CASOS_PREPARADOS_PUBLICOS.map(({ caso }) => (
            <li key={caso.id}>
              <div>
                <b>{caso.empresa.nombre}</b>
                <div className="micro">{caso.empresa.descripcion}</div>
              </div>
              <button type="button" className="boton sec" disabled={ocupado} onClick={() => onPractica(caso.id)}>
                {T.practicar(caso.empresa.nombre)}
              </button>
            </li>
          ))}
        </ul>
      </details>
      <p className="micro">{T.o}</p>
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
    </div>
  );
}
