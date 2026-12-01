import Notificacion from "./http/modelosPerfiles/notificacion.model.js";
// Exporta el router definido
export { default as router } from "./http/auth.router.js";
export { default as ROLES } from "../../config/roles.js";
// Envío de push (FCM) a los dispositivos de un cliente; lo usan otros módulos, p. ej. solicitudes.
export { enviarPushAUsuario } from "./services/push.service.js";
// Guarda un aviso en la bandeja de la app del cliente; lo usa utils/avisos.js.
export const crearNotificacion = (idCliente, aviso) => Notificacion.crear(idCliente, aviso);
// Bandeja de avisos de la app; app.js la monta en /api/notificaciones (la ruta que usa Android).
export { default as notificacionesRouter } from "./http/notificaciones.router.js";
