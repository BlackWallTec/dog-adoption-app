import Dispositivo from "./modelosPerfiles/dispositivo.model.js";
import { ERROR_CODES, errorBody, errorResponse } from "@qarino/shared/errores.js";

/*
Dispositivos del cliente (token de FCM), sólo para la app móvil.

POST   /api/perfiles/dispositivos   body { token_fcm }  → 204
DELETE /api/perfiles/dispositivos   body { token_fcm }  → 204 (aunque no exista)

El id del cliente sale SIEMPRE del JWT (req.user.uuid), nunca del body: así nadie puede
registrar o borrar el teléfono de otra cuenta.
*/

const MAX_LARGO_TOKEN = 1024;

function leerToken(req) {
  const token = req.body?.token_fcm;
  if (typeof token !== "string") return null;
  const limpio = token.trim();
  return limpio && limpio.length <= MAX_LARGO_TOKEN ? limpio : null;
}

const tokenInvalido = (res) =>
  res.status(422).json(
    errorBody(ERROR_CODES.VALIDATION, "Error de validación en los datos", {
      token_fcm: `El token FCM es obligatorio (texto de hasta ${MAX_LARGO_TOKEN} caracteres).`,
    }),
  );

const atender = (mensajeLog, operacion) => async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const token = leerToken(req);
    if (!token) return tokenInvalido(res);

    await operacion(req.user.uuid, token);
    return res.status(204).end();
  } catch (error) {
    const respuesta = errorResponse(error);
    if (respuesta.status >= 500) console.error(mensajeLog);
    return res.status(respuesta.status).json(respuesta.body);
  }
};

export const postDispositivo = atender("No se pudo registrar el dispositivo.", (idCliente, token) =>
  Dispositivo.registrar(idCliente, token),
);

export const deleteDispositivo = atender(
  "No se pudo eliminar el dispositivo.",
  (idCliente, token) => Dispositivo.eliminar(idCliente, token),
);
