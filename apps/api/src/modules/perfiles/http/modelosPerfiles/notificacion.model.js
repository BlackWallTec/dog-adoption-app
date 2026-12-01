import { supabaseAdmin } from "../../../../config/supabaseClient.js";
import { instanciarError } from "@qarino/shared/errores.js";

// Avisos del cliente (bandeja de la app). Cada aviso es una fila NUEVA en `mensaje` y su fila en
// `notifica`: así la llave (id_cliente, id_mensaje) nunca se repite.
const LIMITE = 50;

export default class Notificacion {
  static async crear(idCliente, { tipo, titulo, texto }) {
    const { data, error } = await supabaseAdmin
      .from("mensaje")
      .insert({ tipo, titulo: titulo.slice(0, 100), texto: texto.slice(0, 500) })
      .select("id_mensaje")
      .single();
    if (error) instanciarError("Error al guardar el aviso", error.code);

    const { error: errorNotifica } = await supabaseAdmin
      .from("notifica")
      .insert({ id_cliente: idCliente, id_mensaje: data.id_mensaje });
    if (errorNotifica) instanciarError("Error al asignar el aviso", errorNotifica.code);
  }

  // Más nuevas primero, con la forma que espera la app.
  static async listar(idCliente) {
    const { data, error } = await supabaseAdmin
      .from("notifica")
      .select("leido, fecha_envio, mensaje ( id_mensaje, titulo, texto, tipo )")
      .eq("id_cliente", idCliente)
      .order("fecha_envio", { ascending: false })
      .limit(LIMITE);
    if (error) instanciarError("Error al consultar los avisos", error.code);
    return (data ?? []).map(({ leido, fecha_envio, mensaje }) => ({
      ...mensaje,
      fecha_envio,
      leido,
    }));
  }

  static async contarNoLeidas(idCliente) {
    const { count, error } = await supabaseAdmin
      .from("notifica")
      .select("id_mensaje", { count: "exact", head: true })
      .eq("id_cliente", idCliente)
      .eq("leido", false);
    if (error) instanciarError("Error al contar los avisos", error.code);
    return count ?? 0;
  }

  // Sólo marca si el aviso es de ese cliente. Devuelve false si no era suyo o no existe.
  static async marcarLeida(idCliente, idMensaje) {
    const { data, error } = await supabaseAdmin
      .from("notifica")
      .update({ leido: true })
      .eq("id_cliente", idCliente)
      .eq("id_mensaje", idMensaje)
      .select("id_mensaje");
    if (error) instanciarError("Error al marcar el aviso", error.code);
    return (data ?? []).length > 0;
  }
}
