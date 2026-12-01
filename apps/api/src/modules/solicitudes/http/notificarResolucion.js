import { enviarPushAUsuario } from "../../perfiles/index.js";

/*
Aviso por push cuando el admin resuelve una solicitud de adopción (HU07).

Reglas:
- Notifican: periodo_prueba, aprobada, rechazada. "Actualizar solicitud" es rechazada con
  puede_editar: true, así que recibe la misma push.
- No notifican: en_revision (se guarda como "Pendiente de Revisión"), ni Borrador.
- Sólo si el estado cambió: se compara el id_estado de antes con el de después, sin UUIDs
  fijos ni descripciones. Si el admin guarda el mismo estado, no se envía nada.
- El texto es genérico a propósito: nunca lleva motivo de rechazo ni datos sensibles.
- notificarResolucion NUNCA lanza: el estado ya quedó guardado y el admin recibe su respuesta
  normal aunque FCM falle.
*/

const ESTADOS_QUE_NOTIFICAN = new Set(["periodo_prueba", "aprobada", "rechazada"]);

const TITULO = "Qariño Animal";
const TEXTO_SIN_PERRO = "Actualización de tu solicitud";
const MAX_NOMBRE = 50;

export function debeNotificar({ state, idEstadoAnterior, idEstadoNuevo }) {
  return (
    ESTADOS_QUE_NOTIFICAN.has(state) &&
    Boolean(idEstadoAnterior) &&
    Boolean(idEstadoNuevo) &&
    idEstadoAnterior !== idEstadoNuevo
  );
}

export function armarMensaje(nombrePerro) {
  const nombre = typeof nombrePerro === "string" ? nombrePerro.trim().slice(0, MAX_NOMBRE) : "";
  return {
    titulo: TITULO,
    cuerpo: nombre ? `Actualización de solicitud de ${nombre}` : TEXTO_SIN_PERRO,
  };
}

/**
 * @param {{ contexto: {idUsuario: string, idEstadoAnterior: string, nombrePerro: string|null}|null,
 *           state: string, idEstadoNuevo: string }} datos
 * @returns {Promise<boolean>} true si se intentó enviar
 */
export async function notificarResolucion({ contexto, state, idEstadoNuevo }) {
  try {
    if (!contexto) return false;
    if (!debeNotificar({ state, idEstadoAnterior: contexto.idEstadoAnterior, idEstadoNuevo })) {
      return false;
    }

    await enviarPushAUsuario(contexto.idUsuario, armarMensaje(contexto.nombrePerro));
    return true;
  } catch {
    console.error("No se pudo enviar la notificación de la solicitud.");
    return false;
  }
}
