// Punto de control al cerrar una entrevista o agregar un documento (diseño §4.2): el código dispara
// leer → enunciar si toca → especificar si toca. Cada acción pasa por las guardas con
// darPasoDirigido; la primera que se rechaza o falla corta la cadena.
import { debeEnunciar, debeEspecificar } from '../../nucleo/entrevista/puntos';
import { NOMBRE_HERRAMIENTA } from '../../nucleo/entrevista/simple';
import type { EstadoEntrevista } from '../../nucleo/entrevista/tipos';
import type { Decision, EstadoAgente, EventoTraza } from '../../nucleo/agente/tipos';
import type { ClaveTexto } from '../../nucleo/tipos';
import type { Dependencias } from '../meta/cliente';
import { darPasoDirigido } from './bucle';

const decision = (accion: Decision['accion'], justificacion: string, fuentes: string[] = []): Decision => ({
  accion,
  fuentes,
  causa: null,
  documento: '',
  justificacion,
  punteros: [],
});

export async function cerrarConPuntoDeControl(
  deps: Dependencias,
  sesion: string,
  e: EstadoAgente,
  ent: EstadoEntrevista,
  fuente: string,
): Promise<EventoTraza[]> {
  // Una fuente nueva puede cambiar lo que falta: el caso vuelve a estar abierto.
  if (e.terminado?.motivo === 'espera' || e.terminado?.motivo === 'criterio') e.terminado = null;
  const nuevos: EventoTraza[] = [];
  const paso = async (d: Decision, razon: ClaveTexto) => {
    const ev = await darPasoDirigido(deps, sesion, e, d, razon);
    nuevos.push(...ev);
    return ev.some((x) => x.tipo === 'resultado');
  };

  if (!(await paso(decision('leer_fuentes', `Punto de control: se cerró ${fuente}`, [fuente]), { clave: 'punto_leer', datos: { fuente } }))) return nuevos;
  let reenunciada = false;
  if (debeEnunciar(e)) {
    const habia = !!e.desviacion;
    if (!(await paso(decision('enunciar_desviacion', 'Punto de control: la desviación está incompleta o le falta fecha o contraste'), { clave: 'punto_enunciar' }))) return nuevos;
    reenunciada = habia;
  }
  const especificar = debeEspecificar(e, ent, fuente, reenunciada);
  if (especificar) {
    const herramienta = NOMBRE_HERRAMIENTA.es[especificar === 'especificar_es_no_es' ? 'es_no_es' : 'weisbord'];
    await paso(decision(especificar, `Punto de control: hay evidencia nueva para ${herramienta}`), { clave: 'punto_especificar', datos: { herramienta: especificar === 'especificar_es_no_es' ? 'es_no_es' : 'weisbord' } });
  }
  return nuevos;
}
