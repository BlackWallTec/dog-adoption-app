import { supabase, supabaseAdmin } from "../../../../config/supabaseClient.js";
import { instanciarError } from "@qarino/shared/errores.js";

// Se parametrizan las consultas, para que se traten como dato y no
// como instrucción

// Inner join para filtrado de sólo las coincidencias entre tablas
export default class Usuario {
  // static permite llamar a un objeto desde la clase sin instanciar
  static async fetchByEmail(email) {
    const { data, error } = await supabaseAdmin
      .from("usuario")
      .select(
        `
      id_usuario,
      contrasena,
      rol,
      correo_pendiente_desde,
      datos_confidenciales!inner ( id_usuario )
      `,
      )
      .eq("datos_confidenciales.correo", email)
      .maybeSingle();

    // La IA me recomendó uso de maybeSingle() para garantizar
    // unicidad en resultados de la querie (lo que consideré
    // conveniente toda vez que sólo debe existir una cuenta
    // asociada a un email)

    if (error) instanciarError("Error al consultar usuario por email", error.code);

    if (!data) {
      return null;
    }

    const { id_usuario, contrasena, rol } = data;
    return {
      id_usuario,
      contrasena,
      rol,
      correo_pendiente_desde: data.correo_pendiente_desde ?? null,
    };
  }

  static async fetchEmailByUUID(id) {
    const { data, error } = await supabaseAdmin
      .from("datos_confidenciales")
      .select("correo")
      .eq("id_usuario", id)
      .maybeSingle();

    if (error) instanciarError("Error al consultar email por id", error.code);
    return data?.correo ?? null;
  }

  static async registerAccount(id, Registro, tabla) {
    const { _data, error } = await supabaseAdmin.from(tabla).insert({
      id_usuario: id,
      ...Registro,
    });

    if (error) instanciarError(`Error al crear cuenta (${error.code})`, error.code);
  }

  // Revierte un registro incompleto. Las FK con ON DELETE CASCADE
  // (cliente, admin, direcciones_fisicas y, vía cliente,
  // datos_confidenciales) se borran junto con el usuario.
  static async deleteAccount(id) {
    const { error } = await supabaseAdmin.from("usuario").delete().eq("id_usuario", id);

    if (error) instanciarError("Error al revertir la cuenta", error.code);
  }

  // La base decide si aún está dentro de las 72 horas y excluye la cuenta de la limpieza.
  static async confirmarCorreo(id) {
    const { data, error } = await supabaseAdmin.rpc("confirmar_correo_cliente", { p_id: id });
    if (error) instanciarError("Error al confirmar el correo", error.code);
    return data === true;
  }

  // La sesión solo sigue vigente mientras la fila exista.
  static async existe(id) {
    const { data, error } = await supabaseAdmin
      .from("usuario")
      .select("id_usuario")
      .eq("id_usuario", id)
      .maybeSingle();

    if (error) instanciarError("Error al comprobar la cuenta", error.code);
    return Boolean(data);
  }

  // La base decide si quien llama puede borrar esa cuenta y devuelve el resultado como texto.
  static async eliminarCuenta(actor, objetivo) {
    const { data, error } = await supabaseAdmin.rpc("eliminar_cuenta", {
      p_actor: actor,
      p_objetivo: objetivo,
    });
    if (error) instanciarError("Error al eliminar la cuenta", error.code);
    return data;
  }

  // Solo rol Administrador; `programas` avisa cuántos quedarán sin responsable.
  static async fetchAdministradores() {
    const { data, error } = await supabaseAdmin
      .from("usuario")
      .select(
        "id_usuario, nombre, apellidos, datos_confidenciales ( correo ), admin ( programa ( count ) )",
      )
      .eq("rol", "Administrador")
      .order("nombre");

    if (error) instanciarError("Error al consultar administradores", error.code);

    const uno = (valor) => (Array.isArray(valor) ? valor[0] : valor);
    return data.map((u) => ({
      id_usuario: u.id_usuario,
      nombre: u.nombre,
      apellidos: u.apellidos,
      correo: uno(u.datos_confidenciales)?.correo ?? null,
      programas: uno(uno(u.admin)?.programa)?.count ?? 0,
    }));
  }

  // La recuperación sólo sustituye el hash del usuario validado por el código de correo.
  static async updatePassword(id, contrasena) {
    const { error } = await supabaseAdmin
      .from("usuario")
      .update({ contrasena })
      .eq("id_usuario", id);
    if (error) instanciarError("Error al actualizar contraseña", error.code);
  }

  static async fetchProfileByUUID(id) {
    // Tres tablas distintas, se consultan en paralelo
    const [usuario, contacto, direccion] = await Promise.all([
      supabaseAdmin
        .from("usuario")
        .select("nombre, apellidos, fecha_nacimiento")
        .eq("id_usuario", id)
        .maybeSingle(),
      supabaseAdmin
        .from("datos_confidenciales")
        .select("telefono")
        .eq("id_usuario", id)
        .maybeSingle(),
      supabaseAdmin
        .from("direcciones_fisicas")
        .select("calle, numero_exterior, id_codigo_postal")
        .eq("id_usuario", id)
        .limit(1)
        .maybeSingle(),
    ]);

    for (const { error } of [usuario, contacto, direccion]) {
      if (error) instanciarError("Error al consultar perfil", error.code);
    }

    // Token válido pero la cuenta ya no existe
    if (!usuario.data) return null;

    // El perfil muestra el código postal, la dirección sólo guarda su id
    let codigo_postal = null;
    if (direccion.data?.id_codigo_postal) {
      const { data, error } = await supabaseAdmin
        .from("catalogo_de_cps")
        .select("codigo_postal")
        .eq("id_codigo_postal", direccion.data.id_codigo_postal)
        .maybeSingle();

      if (error) instanciarError("Error al consultar perfil", error.code);
      codigo_postal = data?.codigo_postal ?? null;
    }

    return {
      nombre: usuario.data.nombre,
      apellidos: usuario.data.apellidos,
      fecha_nacimiento: usuario.data.fecha_nacimiento,
      telefono: contacto.data?.telefono ?? null,
      calle: direccion.data?.calle ?? null,
      numero_exterior: direccion.data?.numero_exterior ?? null,
      codigo_postal,
    };
  }
}
