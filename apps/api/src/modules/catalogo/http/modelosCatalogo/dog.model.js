import { supabase, supabaseAdmin } from "../../../../config/supabaseClient.js";

const FICHA_ADMIN = `
  id_perro, nombre, sexo, edad_aprox, tamano_medida, descripcion, cuidado_especial,
  esterilizado, vacunado, estado, fecha_ingreso,
  raza ( id_raza, nombre ),
  tamano ( id_tamano, nombre )
`;

// Ficha para el formulario de edición: lo anterior + fotos y carácter del perro.
const FICHA_ADMIN_DETALLE = `
  ${FICHA_ADMIN},
  multimedia ( id_multimedia, url, tipo, fecha_subida ),
  perro_tiene_caracter ( id_caracter )
`;

// Deja la tabla puente del perro con exactamente `ids`: quita los que sobran y agrega los que
// faltan, sin borrar y reinsertar los que no cambian. Usa la clave de servicio porque la ruta
// ya exige sesión de Administrador/Root y la clave anónima no puede borrar en estas tablas.
async function sincronizarRelacion({ tabla, columna, idPerro, ids, campo }) {
  const fallo = (error, accion) =>
    Object.assign(new Error(`Error al ${accion} ${campo}: ${error.message}`), {
      code: error.code,
      campo,
    });

  const { data: actuales, error: errorLectura } = await supabaseAdmin
    .from(tabla)
    .select(columna)
    .eq("id_perro", idPerro);
  if (errorLectura) throw fallo(errorLectura, "consultar");

  const yaTiene = new Set(actuales.map((fila) => String(fila[columna])));
  const deseados = new Set(ids);
  const quitar = [...yaTiene].filter((id) => !deseados.has(id));
  const agregar = [...deseados].filter((id) => !yaTiene.has(id));

  if (quitar.length > 0) {
    const { error } = await supabaseAdmin
      .from(tabla)
      .delete()
      .eq("id_perro", idPerro)
      .in(columna, quitar);
    if (error) throw fallo(error, "quitar");
  }

  if (agregar.length > 0) {
    const { error } = await supabaseAdmin
      .from(tabla)
      .insert(agregar.map((id) => ({ id_perro: idPerro, [columna]: id })));
    if (error) throw fallo(error, "agregar");
  }
}

class DogModel {
  // HU24: ids de los perros que tienen TODAS las características pedidas.
  // Nota: PostgREST devuelve máximo 1000 filas por consulta, de sobra para este catálogo.
  static async getDogIdsConTodosLosCaracteres(idsCaracter) {
    const { data, error } = await supabase
      .from("perro_tiene_caracter")
      .select("id_perro, id_caracter")
      .in("id_caracter", idsCaracter);

    if (error) {
      throw Object.assign(new Error(`Error en la consulta de perros: ${error.message}`), {
        code: error.code,
      });
    }

    const porPerro = new Map();
    for (const fila of data) {
      if (!porPerro.has(fila.id_perro)) porPerro.set(fila.id_perro, new Set());
      porPerro.get(fila.id_perro).add(String(fila.id_caracter));
    }

    return [...porPerro]
      .filter(([, caracteres]) => caracteres.size === idsCaracter.length)
      .map(([idPerro]) => idPerro);
  }

  // HU24: filtros opcionales { sexo, tamano, raza, edad: { min, max }, caracteres }.
  // Sin filtros devuelve exactamente lo mismo que antes.
  static async getDogs(filtros = {}, from, to) {
    const { sexo, tamano, raza, edad, caracteres } = filtros;

    // Si se filtra por una relación, tiene que ser obligatoria (!inner); si no, queda igual que antes.
    const relRaza = raza ? "raza!inner" : "raza";
    const relTamano = tamano ? "tamano!inner" : "tamano";

    let idsConCaracteres;
    if (caracteres?.length) {
      idsConCaracteres = await DogModel.getDogIdsConTodosLosCaracteres(caracteres);
      if (idsConCaracteres.length === 0) return [];
    }

    let consulta = supabase
      .from("perro")
      .select(`
        id_perro,
        nombre,
        sexo,
        edad_aprox,
        tamano_medida,
        descripcion,
        esterilizado,
        vacunado,
        estado,
        fecha_ingreso,
        ${relRaza} (
            id_raza,
            nombre
        ),
        ${relTamano} (
            id_tamano,
            nombre
        ),
        multimedia(
            id_multimedia,
            url,
            tipo,
            fecha_subida
        )
    `)
      .eq("activo", true)
      .eq("multimedia.tipo", "imagen")
      .neq("estado", "Adoptado")
      .order("fecha_subida", { referencedTable: "multimedia", ascending: true })
      .limit(1, { foreignTable: "multimedia" });

    if (from !== undefined && to !== undefined) {
      consulta = consulta.range(from, to);
    }

    if (sexo) consulta = consulta.eq("sexo", sexo);
    if (tamano) consulta = consulta.eq("tamano.id_tamano", tamano);
    if (raza) consulta = consulta.eq("raza.id_raza", raza);
    if (edad) {
      consulta = consulta.gte("edad_aprox", edad.min);
      if (edad.max !== null) consulta = consulta.lte("edad_aprox", edad.max);
    }
    if (idsConCaracteres) consulta = consulta.in("id_perro", idsConCaracteres);

    const { data, error } = await consulta.order("fecha_ingreso", { ascending: false });

    if (error) {
      throw Object.assign(new Error(`Error en la consulta de perros: ${error.message}`), {
        code: error.code,
      });
    }

    return data;
  }

  static async getDogById(id) {
    const { data, error } = await supabase
      .from("perro")
      .select(`
        id_perro,
        nombre,
        sexo,
        edad_aprox,
        tamano_medida,
        descripcion,
        cuidado_especial,
        esterilizado,
        vacunado,
        estado,
        fecha_ingreso,
        activo,
        raza (
            id_raza,
            nombre,
            descripcion
        ),
        tamano (
            id_tamano,
            nombre,
            descripcion
        )
    `)
      .eq("id_perro", id)
      .eq("activo", true);

    if (error) {
      throw new Error(`Error en la consulta de perros: ${error.message}`);
    }

    return data;
  }

  // HU19C: ficha completa para el formulario de edición (admin), con fotos y carácter.
  // Devuelve null si no existe.
  static async getDogAdminById(id) {
    const { data, error } = await supabaseAdmin
      .from("perro")
      .select(FICHA_ADMIN_DETALLE)
      .eq("id_perro", id)
      .maybeSingle();

    if (error) {
      throw Object.assign(new Error(`Error en la consulta del perro: ${error.message}`), {
        code: error.code,
      });
    }

    return data;
  }

  // HU19C: actualiza solo los campos recibidos. Devuelve la ficha actualizada o null si no existe.
  static async updateDog(id, valores) {
    const { data, error } = await supabaseAdmin
      .from("perro")
      .update(valores)
      .eq("id_perro", id)
      .select(FICHA_ADMIN)
      .maybeSingle();

    if (error) {
      throw Object.assign(new Error(`Error al actualizar el perro: ${error.message}`), {
        code: error.code,
      });
    }

    return data;
  }

  // HU19C: deja al perro con exactamente estas características (ids de `caracter`).
  static async setDogCaracteres(idPerro, ids) {
    return sincronizarRelacion({
      tabla: "perro_tiene_caracter",
      columna: "id_caracter",
      campo: "caracteres",
      idPerro,
      ids,
    });
  }

  static async createFullDog(dogData) {
    const { data, error } = await supabaseAdmin.rpc("insert_full_dog", { payload: dogData });

    if (error) {
      throw new Error(`Error al crear el perro: ${error.message}`);
    }

    return data[0]; // Retorna el primer elemento del array de datos insertados
  }

  // guarda todos los perros del lote en una sola transacción (todo o nada).
  static async createDogsLote(perros) {
    const { data, error } = await supabaseAdmin.rpc("insert_perros_lote", { payload: perros });

    if (error) {
      throw new Error(`Error al crear el lote: ${error.message}`);
    }

    return data ?? [];
  }

  static async desactivarPerro(id) {
    const { data, error } = await supabaseAdmin
      .from("perro")
      .update({ activo: false })
      .eq("id_perro", id)
      .select("id_perro, nombre, activo")
      .maybeSingle();

    if (error) {
      throw new Error(`Error al desactivar el perro: ${error.message}`);
    }

    if (data) return data;

    const { data: existente, error: errorConsulta } = await supabaseAdmin
      .from("perro")
      .select("id_perro")
      .eq("id_perro", id)
      .maybeSingle();

    if (errorConsulta) {
      throw new Error(`Error al desactivar el perro: ${errorConsulta.message}`);
    }

    if (existente) {
      throw new Error(
        "Supabase no aplicó el cambio. La política de la tabla perro no permite actualizar activo con la clave anónima.",
      );
    }

    return null;
  }

  static async activarPerroBulk(idList, action) {
    const { data, error } = await supabaseAdmin
      .from("perro")
      .update({ activo: action })
      .in("id_perro", idList);

    if (error) {
      console.error("Error en desactivarPerroBulk:", error.message);
      throw new Error(`No se pudieron desactivar los registros: ${error.message}`);
    }

    return data;
  }

  static async getDogsAdmin() {
    const { data, error } = await supabase
      .from("perro")
      .select(`
      id_perro,
      nombre,
      sexo,
      edad_aprox,
      tamano_medida,
      descripcion,
      esterilizado,
      vacunado,
      estado,
      fecha_ingreso,
      activo,
      raza ( id_raza, nombre ),
      tamano ( id_tamano, nombre ),
      multimedia(
        id_multimedia,
        url,
        tipo,
        fecha_subida
        )
      `)
      .order("activo", { ascending: false })
      .order("fecha_ingreso", { ascending: false });

    if (error) {
      throw Object.assign(new Error(`Error en la consulta de perros: ${error.message}`), {
        code: error.code,
      });
    }

    return data;
  }
}

export default DogModel;
