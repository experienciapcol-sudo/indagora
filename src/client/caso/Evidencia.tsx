// Chips de evidencia con su cita: al pasar el cursor, al llevar el foco con el teclado o al tocar.
// El servidor reconstruye cada cita; aquí solo se muestra.
import { createContext, useContext, useEffect, useRef } from 'react';
import type { Afirmacion, Nivel, NivelCalculado } from '../../nucleo/tipos';
import { datoChip, type DatoChip } from './logica';
import { TEXTOS_CASO } from './textos';

export interface ContextoEvidencia {
  porId: ReadonlyMap<string, Afirmacion>;
  niveles: Record<string, NivelCalculado>;
  mostrar: (el: HTMLElement, d: DatoChip) => void;
  ocultar: () => void;
}

export const ContextoEvidencia = createContext<ContextoEvidencia>({ porId: new Map(), niveles: {}, mostrar: () => undefined, ocultar: () => undefined });

export function Chip({ id }: { id: string }) {
  const { porId, niveles, mostrar, ocultar } = useContext(ContextoEvidencia);
  const a = porId.get(id);
  if (!a) return <span className="chip n0">{id}</span>;
  const d = datoChip(a, niveles);
  const abrir = (e: { currentTarget: HTMLElement }) => mostrar(e.currentTarget, d);
  return (
    <button
      type="button"
      className={`chip n${d.nivel}`}
      aria-label={TEXTOS_CASO.chip.etiqueta(d.id, TEXTOS_CASO.niveles[d.nivel])}
      onMouseEnter={abrir}
      onMouseLeave={ocultar}
      onFocus={abrir}
      onBlur={ocultar}
      onClick={abrir}
    >
      {d.id}
      <span className="cn">N{d.nivel}</span>
    </button>
  );
}

export function Chips({ ids }: { ids: readonly string[] }) {
  if (ids.length === 0) return null;
  return (
    <>
      {ids.map((id) => (
        <Chip key={id} id={id} />
      ))}
    </>
  );
}

export function EtiquetaNivel({ nivel, corto = false }: { nivel: Nivel; corto?: boolean }) {
  return (
    <span className={`nivel n${nivel}`} title={TEXTOS_CASO.niveles[nivel]}>
      N{nivel} · {corto ? TEXTOS_CASO.nivelesCortos[nivel] : TEXTOS_CASO.niveles[nivel]}
    </span>
  );
}

export function Quien({ q }: { q: 'tu' | 'codigo' | 'modelo' }) {
  return <span className={`quien ${q}`}>{TEXTOS_CASO.quien[q]}</span>;
}

export interface EstadoCita {
  d: DatoChip;
  x: number;
  y: number;
}

// Tarjeta flotante con la cita. Se recoloca para no salirse de la ventana.
export function Cita({ estado }: { estado: EstadoCita | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !estado) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const x = Math.min(window.innerWidth - w - 8, Math.max(8, estado.x));
    const y = estado.y + h > window.innerHeight - 8 ? estado.y - h - 32 : estado.y;
    el.style.left = `${x}px`;
    el.style.top = `${Math.max(8, y)}px`;
  }, [estado]);
  if (!estado) return null;
  const { d } = estado;
  return (
    <div className="tooltip" role="tooltip" ref={ref} style={{ display: 'block', left: estado.x, top: estado.y }}>
      <div className="meta">
        {d.id} · {d.hablante}
        {d.turno !== null && ` · ${TEXTOS_CASO.chip.turno} ${d.turno}`}
      </div>
      <div className="cita">“{d.cita}”</div>
      <EtiquetaNivel nivel={d.nivel} />
    </div>
  );
}
