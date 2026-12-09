// Primera vez: tres tarjetas antes del encuadre (diseño §7.5). Se reabre desde "¿Cómo funciona?".
import { useEffect, useRef, useState } from 'react';
import { Quien } from './Evidencia';
import { TEXTOS_CASO } from './textos';

export const CLAVE_INTRO = 'indagora-intro-vista';

export function Intro({ onCerrar }: { onCerrar: (noMostrar: boolean) => void }) {
  const T = TEXTOS_CASO.intro;
  const [noMostrar, setNoMostrar] = useState(true);
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    boton.current?.focus();
    return () => previo?.focus?.();
  }, []);
  return (
    <div className="overlay abierto" role="dialog" aria-modal="true" aria-labelledby="intro-titulo" onKeyDown={(e) => e.key === 'Escape' && onCerrar(noMostrar)}>
      <div className="intro">
        <h2 id="intro-titulo">{T.titulo}</h2>
        <p className="ayuda">{T.ayuda}</p>
        <div className="tres">
          {T.tarjetas.map((t) => (
            <div key={t.titulo}>
              <Quien q={t.quien} />
              <b>{t.titulo}</b>
              {t.texto}
            </div>
          ))}
        </div>
        <p className="micro">{T.escala}</p>
        <div className="acciones">
          <button type="button" className="boton" ref={boton} onClick={() => onCerrar(noMostrar)}>
            {T.empezar}
          </button>
          <label className="micro">
            <input type="checkbox" checked={noMostrar} onChange={(e) => setNoMostrar(e.target.checked)} /> {T.noMostrar}
          </label>
        </div>
      </div>
    </div>
  );
}
