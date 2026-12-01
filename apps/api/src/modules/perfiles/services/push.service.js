import Dispositivo from "../http/modelosPerfiles/dispositivo.model.js";

/*
Envío de notificaciones push (FCM) a todos los dispositivos de un cliente.

- La llave de la cuenta de servicio vive sólo en la variable FCM_SERVICE_ACCOUNT_JSON
  (Vercel). Nunca en el repo, y nunca se imprime en logs.
- enviarPushAUsuario NUNCA lanza: un fallo de FCM no debe cambiar la respuesta de quien
  la llama (por ejemplo, la resolución de una solicitud).
- Si la variable no existe, no se envía nada (útil en local y en CI).
- firebase-admin se importa de forma dinámica y dentro del try: si el paquete faltara o su
  inicialización fallara, sólo se pierde la push; la API (login, catálogo, etc.) arranca igual.
- El mensaje es sólo `notification` (título y cuerpo), sin `data`. Sin servicio de mensajería
  en Android, con la app en primer plano no se muestra nada.
*/

// Si FCM no responde, la resolución no debe quedarse esperando.
const TIEMPO_MAXIMO_MS = 5000;

// Tokens que ya no sirven: se borran. Otros errores (cuota, red, etc.) no borran nada.
const TOKEN_INVALIDO = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

let appFirebase = null;

async function obtenerApp() {
  if (appFirebase) return appFirebase;

  const crudo = process.env.FCM_SERVICE_ACCOUNT_JSON;
  if (!crudo) {
    console.warn("FCM_SERVICE_ACCOUNT_JSON no está definida: no se envían notificaciones push.");
    return null;
  }

  try {
    const cuenta = JSON.parse(crudo);
    // Al pegar la llave en variables de entorno, los saltos de línea a veces quedan escapados dos veces.
    if (typeof cuenta.private_key === "string") {
      cuenta.private_key = cuenta.private_key.replace(/\\n/g, "\n");
    }
    const { cert, getApps, initializeApp } = await import("firebase-admin/app");
    appFirebase =
      getApps().find((app) => app.name === "fcm") ??
      initializeApp({ credential: cert(cuenta) }, "fcm");
    return appFirebase;
  } catch {
    // No se registra el error: puede citar fragmentos de la llave.
    console.error("No se pudo inicializar Firebase: no se envían notificaciones push.");
    return null;
  }
}

function conTiempoLimite(promesa) {
  let temporizador;
  const limite = new Promise((_, reject) => {
    temporizador = setTimeout(() => reject(new Error("FCM tardó demasiado")), TIEMPO_MAXIMO_MS);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador));
}

/**
 * @param {string} idCliente  id_usuario del cliente destinatario
 * @param {{ titulo: string, cuerpo: string }} mensaje
 * @returns {Promise<{ enviados: number, eliminados: number }>}
 */
export async function enviarPushAUsuario(idCliente, { titulo, cuerpo }) {
  const resultado = { enviados: 0, eliminados: 0 };

  try {
    const app = await obtenerApp();
    if (!app) return resultado;

    const tokens = await Dispositivo.listarTokens(idCliente);
    if (tokens.length === 0) return resultado;

    const mensajes = tokens.map((token) => ({
      token,
      notification: { title: titulo, body: cuerpo },
      android: { priority: "high" },
    }));

    const { getMessaging } = await import("firebase-admin/messaging");
    const respuesta = await conTiempoLimite(getMessaging(app).sendEach(mensajes));

    const invalidos = [];
    respuesta.responses.forEach((envio, i) => {
      if (envio.success) return;
      const codigo = envio.error?.code;
      if (TOKEN_INVALIDO.has(codigo)) invalidos.push(tokens[i]);
      else console.error(`Falló un envío a FCM (${codigo ?? "sin código"}).`);
    });

    resultado.enviados = respuesta.successCount;

    if (invalidos.length) {
      await Dispositivo.eliminarPorTokens(invalidos);
      resultado.eliminados = invalidos.length;
    }
  } catch {
    // Sin detalle: el mensaje del error podría incluir datos del token o de la cuenta.
    console.error("No se completó el envío de la notificación push.");
  }

  return resultado;
}
