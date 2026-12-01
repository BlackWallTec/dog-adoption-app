import { enviarPushAUsuario } from "../modules/perfiles/index.js";

/*
Aviso a un cliente: único punto por donde los módulos de la API mandan avisos "de negocio"
(cancelación de un programa, recordatorios...).

Hoy sólo manda la push (FCM). Cuando exista `crearNotificacion` 

    await crearNotificacion(idCliente, tipo, titulo, cuerpo);

enviarAviso NUNCA lanza: un fallo al avisar no debe tumbar la acción principal.
*/

export async function enviarAviso(idCliente, { titulo, cuerpo }) {
  try {
    await enviarPushAUsuario(idCliente, { titulo, cuerpo });
    return true;
  } catch {
    console.error("No se pudo enviar el aviso.");
    return false;
  }
}
