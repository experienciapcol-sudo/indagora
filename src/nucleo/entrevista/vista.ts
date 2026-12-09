// Vista del caso guiado: lo que la interfaz necesita en una sola respuesta. Todo lo calcula el
// código; el texto de la siguiente pregunta sale de la plantilla en el idioma pedido.
import { vistaDe } from '../agente/estado';
import type { VistaAgente } from '../agente/tipos';
import { completitud, contextoDe, rolesLeidos } from './completitud';
import { CATALOGO } from './catalogo';
import { rolDeFuente } from './registro';
import { seleccionProgresiva } from './seleccion';
import { siguienteHueco, siguienteInicial, sugerencias, type Sugerencias } from './siguiente';
import { textoPregunta } from './plantillas';
import { IDS_HERRAMIENTA, type ClaveTexto, type Completitud, type EstadoEntrevista, type HerramientaSeleccionada, type IdCasilla, type IdHerramienta, type Idioma } from './tipos';
import type { EstadoAgente } from '../agente/tipos';

export interface SiguientePregunta {
  casilla: IdCasilla;
  herramienta: IdHerramienta | null;
  plantilla: string; // 'es:desviacion.ocurre'
  texto: string;
  razon: ClaveTexto | null; // null en la entrevista inicial: el orden es el de Kepner y Tregoe
}

export interface VistaCaso {
  agente: VistaAgente;
  entrevista: EstadoEntrevista;
  seleccion: HerramientaSeleccionada[];
  completitud: Completitud[];
  siguiente: SiguientePregunta | null;
  sugerencias: Sugerencias;
}

const herramientaDeCasilla = (c: IdCasilla): IdHerramienta | null => {
  const h = c.split('.')[0];
  return (IDS_HERRAMIENTA as readonly string[]).includes(h) ? (h as IdHerramienta) : null;
};

export function vistaCaso(e: EstadoAgente, ent: EstadoEntrevista, gasto: VistaAgente['gasto'], idioma: Idioma): VistaCaso {
  const agente = vistaDe(e, gasto);
  const ctx = contextoDe(e, ent);
  const seleccion = seleccionProgresiva({ desviacion: e.desviacion, niveles: ctx.niveles, rolesEntrevistados: rolesLeidos(e), causas: agente.causas, pareto: ctx.pareto });
  const abierta = ent.entrevistaAbierta;
  let siguiente: SiguientePregunta | null = null;
  if (abierta) {
    const inicial = ent.entrevistas[0]?.fuente === abierta ? siguienteInicial(ent) : null;
    const hueco = inicial ? null : siguienteHueco(ctx, seleccion, rolDeFuente(ent, abierta) ?? '');
    const casilla = inicial ?? hueco?.casilla ?? null;
    if (casilla) {
      siguiente = {
        casilla,
        herramienta: herramientaDeCasilla(casilla),
        plantilla: `${idioma}:${casilla}`,
        texto: textoPregunta(casilla, idioma, { objeto: ent.encuadre.objeto }),
        razon: hueco?.razon ?? null,
      };
    }
  }
  return {
    agente,
    entrevista: ent,
    seleccion,
    completitud: CATALOGO.filter((h) => h.enEntrevista).map((h) => completitud(h.id, ctx)),
    siguiente,
    sugerencias: sugerencias(ctx, seleccion),
  };
}
