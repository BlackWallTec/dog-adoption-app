import { supabaseAdmin } from "../../../../config/supabaseClient.js";
import { instanciarError } from "@qarino/shared/errores.js";

// Un FCM envía como máximo 500 mensajes por lote (sendEach).
const MAX_TOKENS_POR_CLIENTE = 500;

// token_fcm es UNIQUE: cada token pertenece a un solo cliente.
export default class Dispositivo {
  // Upsert por token: si el token ya existía con otra cuenta, se reasigna a esta.
  // Cubre el teléfono compartido y el logout que no llegó a la API.
  static async registrar(idCliente, tokenFcm) {
    const { error } = await supabaseAdmin.from("dispositivo").upsert(
      {
        id_cliente: idCliente,
        token_fcm: tokenFcm,
        fecha_registro: new Date().toISOString(),
      },
      { onConflict: "token_fcm" },
    );

    if (error) instanciarError("Error al registrar el dispositivo", error.code);
  }

  // Sólo borra si el token pertenece a ese cliente; si no existe, no pasa nada.
  static async eliminar(idCliente, tokenFcm) {
    const { error } = await supabaseAdmin
      .from("dispositivo")
      .delete()
      .eq("token_fcm", tokenFcm)
      .eq("id_cliente", idCliente);

    if (error) instanciarError("Error al eliminar el dispositivo", error.code);
  }

  static async listarTokens(idCliente) {
    const { data, error } = await supabaseAdmin
      .from("dispositivo")
      .select("token_fcm")
      .eq("id_cliente", idCliente)
      .limit(MAX_TOKENS_POR_CLIENTE);

    if (error) instanciarError("Error al consultar los dispositivos", error.code);
    return (data ?? []).map((fila) => fila.token_fcm);
  }

  // Limpieza de tokens que FCM marcó como inválidos (app desinstalada, token revocado).
  static async eliminarPorTokens(tokens) {
    if (!tokens.length) return;

    const { error } = await supabaseAdmin.from("dispositivo").delete().in("token_fcm", tokens);

    if (error) instanciarError("Error al limpiar dispositivos inválidos", error.code);
  }
}
