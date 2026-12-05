import { crearNotificacion, enviarPushAUsuario } from "../modules/perfiles/index.js";

/*
Aviso a un cliente: único punto por donde los módulos de la API mandan avisos "de negocio"
(resolución de solicitudes, cancelación de un programa, recordatorios...).

1. Lo guarda en su bandeja de la app (mensaje + notifica).
2. Le manda la push (FCM).

`detalle` es el texto de la bandeja cuando debe decir más que la push (p. ej. el comentario de un
rechazo, que no debe verse en la pantalla bloqueada). Sin `detalle`, se guarda el mismo `cuerpo`.

enviarAviso NUNCA lanza y cada paso falla por separado: si no se guarda, igual se manda la push.
*/

export async function enviarAviso(idCliente, { titulo, cuerpo, detalle, tipo = "Notificación" }) {
  let guardado = true;
  try {
    await crearNotificacion(idCliente, { tipo, titulo, texto: detalle ?? cuerpo });
  } catch {
    guardado = false;
    console.error("No se pudo guardar el aviso.");
  }

  // enviarPushAUsuario nunca lanza.
  await enviarPushAUsuario(idCliente, { titulo, cuerpo });
  return guardado;
}
