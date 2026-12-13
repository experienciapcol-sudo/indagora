// Solo en la práctica con empresa simulada (diseño §7.5): al final se revela la causa plantada y
// el código la compara con la causa principal del diagnóstico (comparar.ts). El Worker no la
// entrega antes de que el diagnóstico termine.
import { useState } from 'react';
import type { Revelacion } from '../../nucleo/practica/practica';
import { leerRevelacion } from './api';
import { Quien } from './Evidencia';
import { TEXTOS_CASO } from './textos';

export function RevelacionPractica({ casoId }: { casoId: string }) {
  const T = TEXTOS_CASO.resultados.revelacion;
  const [r, setR] = useState<Revelacion | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  async function revelar() {
    setCargando(true);
    setError('');
    try {
      setR(await leerRevelacion(casoId));
    } catch (e) {
      setError(e instanceof Error ? e.message : TEXTOS_CASO.errores.sinConexion);
    } finally {
      setCargando(false);
    }
  }

  const veredicto = r?.comparacion.veredicto;
  return (
    <section className={`tarjeta revelacion${r ? '' : ' no-imprimir'}`} aria-labelledby="t-revelacion">
      <h2 id="t-revelacion">{T.titulo}</h2>
      <p className="ayuda">
        <Quien q="codigo" />
        {T.ayuda}
      </p>
      {!r && (
        <div className="acciones">
          <button type="button" className="boton" disabled={cargando} onClick={() => void revelar()}>
            {cargando ? T.cargando : T.boton}
          </button>
        </div>
      )}
      {error && (
        <p className="aviso alerta" role="alert">
          {error}
        </p>
      )}
      {r && veredicto && (
        <>
          <p className={`veredicto ${veredicto}`} role="status">
            {T.veredicto[veredicto]} {r.comparacion.distractorPrincipal && T.distractor}
          </p>
          {veredicto !== 'encontrada' && r.entreCandidatas && <p className="aviso">{T.entreCandidatas(r.entreCandidatas.id)}</p>}
          <div className="rejilla2">
            <div>
              <h3>{T.plantada}</h3>
              <p>{r.causa}</p>
              <p className="micro">
                <b>{T.mecanismo}:</b> {r.mecanismo}
              </p>
            </div>
            <div>
              <h3>{T.tuCausa}</h3>
              <p>{r.comparacion.causaPrincipalAgente ?? T.sinCausa}</p>
            </div>
          </div>
          {r.distractores.length > 0 && (
            <>
              <h3>{T.distractores}</h3>
              <ul>
                {r.distractores.map((d) => (
                  <li key={d.enunciado}>
                    {d.enunciado} <span className="micro">({d.porQueEngana})</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
