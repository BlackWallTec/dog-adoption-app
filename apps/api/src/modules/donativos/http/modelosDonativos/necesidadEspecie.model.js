import { supabaseAdmin } from "../../../../config/supabaseClient.js";

const CAMPOS_NECESIDAD = "id_necesidad, nombre, descripcion, categoria, fecha_actualizacion";
const CAMPOS_CONTACTO = "telefono, whatsapp, direccion, fecha_actualizacion";

// La BD usa snake_case y la respuesta camelCase
const aNecesidad = (fila) => ({
  idNecesidad: fila.id_necesidad,
  nombre: fila.nombre,
  descripcion: fila.descripcion ?? null,
  categoria: fila.categoria,
  fechaActualizacion: fila.fecha_actualizacion ?? null,
});

const aContacto = (fila) => ({
  telefono: fila?.telefono ?? null,
  whatsapp: fila?.whatsapp ?? null,
  direccion: fila?.direccion ?? null,
  fechaActualizacion: fila?.fecha_actualizacion ?? null,
});

// HU43 y HU52 - lista de lo que necesita el refugio y datos para coordinar la entrega
class NecesidadEspecieModel {
  static async listar() {
    const { data, error } = await supabaseAdmin
      .from("necesidad_especie")
      .select(CAMPOS_NECESIDAD)
      .order("fecha_registro", { ascending: true });

    if (error) {
      throw new Error(`Error al consultar las necesidades en especie: ${error.message}`);
    }

    return (data ?? []).map(aNecesidad);
  }

  static async contar() {
    const { count, error } = await supabaseAdmin
      .from("necesidad_especie")
      .select("id_necesidad", { count: "exact", head: true });

    if (error) {
      throw new Error(`Error al contar las necesidades en especie: ${error.message}`);
    }

    return count ?? 0;
  }

  static async crear({ nombre, descripcion, categoria }) {
    const { data, error } = await supabaseAdmin
      .from("necesidad_especie")
      .insert({ nombre, descripcion, categoria })
      .select(CAMPOS_NECESIDAD)
      .single();

    if (error) {
      throw new Error(`Error al registrar la necesidad en especie: ${error.message}`);
    }

    return aNecesidad(data);
  }

  // Regresa null si el artículo no existe
  static async actualizar(idNecesidad, { nombre, descripcion, categoria }) {
    const { data, error } = await supabaseAdmin
      .from("necesidad_especie")
      .update({
        nombre,
        descripcion,
        categoria,
        fecha_actualizacion: new Date().toISOString(),
      })
      .eq("id_necesidad", idNecesidad)
      .select(CAMPOS_NECESIDAD)
      .maybeSingle();

    if (error) {
      throw new Error(`Error al actualizar la necesidad en especie: ${error.message}`);
    }

    return data ? aNecesidad(data) : null;
  }

  // Regresa false si el artículo no existe
  static async eliminar(idNecesidad) {
    const { data, error } = await supabaseAdmin
      .from("necesidad_especie")
      .delete()
      .eq("id_necesidad", idNecesidad)
      .select("id_necesidad")
      .maybeSingle();

    if (error) {
      throw new Error(`Error al eliminar la necesidad en especie: ${error.message}`);
    }

    return Boolean(data);
  }

  // Si no hay fila los tres datos van en null
  static async obtenerContacto() {
    const { data, error } = await supabaseAdmin
      .from("contacto_entrega_especie")
      .select(CAMPOS_CONTACTO)
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      throw new Error(`Error al consultar el contacto de entrega: ${error.message}`);
    }

    return aContacto(data);
  }

  // Siempre es la fila id = 1
  static async guardarContacto({ telefono, whatsapp, direccion }) {
    const { data, error } = await supabaseAdmin
      .from("contacto_entrega_especie")
      .upsert(
        {
          id: 1,
          telefono,
          whatsapp,
          direccion,
          fecha_actualizacion: new Date().toISOString(),
        },
        { onConflict: "id" },
      )
      .select(CAMPOS_CONTACTO)
      .single();

    if (error) {
      throw new Error(`Error al guardar el contacto de entrega: ${error.message}`);
    }

    return aContacto(data);
  }
}

export default NecesidadEspecieModel;
