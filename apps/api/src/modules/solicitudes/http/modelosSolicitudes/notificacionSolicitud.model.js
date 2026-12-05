import { supabaseAdmin } from "../../../../config/supabaseClient.js";

// Lo que la notificación necesita saber de la solicitud ANTES de resolverla: a quién avisar,
// en qué estado estaba y cómo se llama el perro. Va en una consulta aparte para no tocar
// la consulta de actualización de resolverSolicitud.
export async function leerContextoNotificacion(idSolicitud) {
  const { data, error } = await supabaseAdmin
    .from("solicitud_adopcion")
    .select(
      `
      id_usuario,
      id_estado,
      perro:perro!solicitud_adopcion_id_perro_fkey ( nombre )
    `,
    )
    .eq("id_solicitud", idSolicitud)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const perro = Array.isArray(data.perro) ? (data.perro[0] ?? null) : data.perro;

  return {
    idUsuario: data.id_usuario,
    idEstadoAnterior: data.id_estado,
    nombrePerro: perro?.nombre ?? null,
  };
}
