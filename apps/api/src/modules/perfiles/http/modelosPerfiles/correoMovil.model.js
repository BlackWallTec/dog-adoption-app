import { supabaseAdmin } from "../../../../config/supabaseClient.js";
import { instanciarError } from "@qarino/shared/errores.js";

// Cada operación es una función SQL que resuelve
// plazos, intentos y consumo en una sola transacción.
async function rpc(funcion, args, mensaje) {
  const { data, error } = await supabaseAdmin.rpc(funcion, args);
  if (error) instanciarError(mensaje, error.code);
  return data;
}

export default class DesafioCorreo {
  // Devuelve "ok", "espera" o "invalido".
  static emitir(id, tipo, hashCodigo) {
    return rpc(
      "emitir_desafio_correo",
      { p_id: id, p_tipo: tipo, p_hash: hashCodigo },
      "Error al emitir el código de correo",
    );
  }

  static async confirmar(id, hashCodigo) {
    const ok = await rpc(
      "confirmar_correo_con_codigo",
      { p_id: id, p_hash: hashCodigo },
      "Error al confirmar el correo",
    );
    return ok === true;
  }

  static async restablecer(id, hashCodigo, hashContrasena) {
    const ok = await rpc(
      "restablecer_contrasena_cliente",
      { p_id: id, p_hash_codigo: hashCodigo, p_hash_contrasena: hashContrasena },
      "Error al restablecer la contraseña",
    );
    return ok === true;
  }
}
