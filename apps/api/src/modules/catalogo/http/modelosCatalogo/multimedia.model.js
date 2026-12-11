import { supabase, supabaseAdmin } from "../../../../config/supabaseClient.js";
import { DeleteObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { r2Client, R2_BUCKET_NAME, R2_PUBLIC_URL } from "../../../../config/r2Client.js";
import { FORMATOS_MULTIMEDIA } from "../uploadValidation.js";

const errorMultimedia = (message, statusCode = 400, cause) =>
  Object.assign(new Error(message, cause ? { cause } : undefined), {
    campo: "multimedia_agregar",
    statusCode,
  });

// Ruta a URL pública de un objeto en el bucket. Devuelve null si la URL no es de nuestro bucket.
export function rutaEnR2(url) {
  if (typeof url !== "string") return null;

  const base = `${R2_PUBLIC_URL}/`;
  if (!url.startsWith(base)) return null;

  const parteCodificada = url.slice(base.length).split("?")[0];

  try {
    return decodeURIComponent(parteCodificada) || null;
  } catch {
    return null;
  }
}

class MultimediaModel {
  static async verificarObjetosSubidos(items) {
    if (!Array.isArray(items)) {
      throw errorMultimedia("La lista de archivos multimedia no es válida.");
    }

    const verificados = [];
    for (const item of items) {
      const key = rutaEnR2(item?.url);
      if (!key || !key.startsWith("perros/")) {
        throw errorMultimedia("La URL del archivo no corresponde a un objeto de R2.");
      }

      const extension = key.split(".").pop()?.toLowerCase() ?? "";
      const formato = Object.hasOwn(FORMATOS_MULTIMEDIA, extension)
        ? FORMATOS_MULTIMEDIA[extension]
        : null;
      if (!formato || item.tipo !== formato.tipo) {
        throw errorMultimedia("El tipo de multimedia no coincide con su formato permitido.");
      }

      let head;
      try {
        head = await r2Client.send(
          new HeadObjectCommand({
            Bucket: R2_BUCKET_NAME,
            Key: key,
          }),
        );
      } catch (error) {
        const statusCode = error?.$metadata?.httpStatusCode === 404 ? 400 : 502;
        throw errorMultimedia("No se pudo verificar el archivo subido en R2.", statusCode, error);
      }

      const bytesReales = head.ContentLength;
      if (!Number.isSafeInteger(bytesReales) || bytesReales <= 0) {
        throw errorMultimedia("R2 no devolvió un tamaño de archivo válido.", 502);
      }

      if (bytesReales > formato.maxBytes) {
        try {
          await r2Client.send(
            new DeleteObjectCommand({
              Bucket: R2_BUCKET_NAME,
              Key: key,
            }),
          );
        } catch (error) {
          throw errorMultimedia(
            "El archivo supera el límite y no se pudo borrar de R2.",
            502,
            error,
          );
        }

        throw errorMultimedia(
          `El archivo supera el límite de ${formato.maxBytes / (1024 * 1024)} MiB.`,
          413,
        );
      }

      if (head.ContentType && head.ContentType !== formato.mime) {
        try {
          await r2Client.send(
            new DeleteObjectCommand({
              Bucket: R2_BUCKET_NAME,
              Key: key,
            }),
          );
        } catch (error) {
          throw errorMultimedia(
            "El tipo del archivo no coincide y no se pudo borrar de R2.",
            502,
            error,
          );
        }

        throw errorMultimedia("El tipo declarado por el objeto no coincide con su formato.");
      }

      verificados.push({
        url: item.url,
        tipo: formato.tipo,
        tamano_bytes: bytesReales,
      });
    }

    return verificados;
  }

  static async getDogMultimediaById(id) {
    const { data, error } = await supabase
      .from("multimedia")
      .select(`
        id_multimedia,
        url,
      tipo,
      tamano_bytes,
      fecha_subida
    `)
      .eq("id_perro", id);

    if (error) {
      throw new Error(`Error en la consulta de multimedia: ${error.message}`);
    }

    return data;
  }

  //POST
  static async addDogMultimedia(id_perro, url, tipo, fecha_subida) {
    const [verificado] = await this.verificarObjetosSubidos([{ url, tipo }]);
    const { data, error } = await supabaseAdmin
      .from("multimedia")
      .insert([{ id_perro, ...verificado, fecha_subida }]);

    if (error) {
      throw new Error(`Error al agregar multimedia: ${error.message}`);
    }

    return data;
  }

  // HU19C: verifica en R2 el tamaño real y agrega `items` [{ url, tipo }].
  // Omite los que el perro ya tiene, así reenviar la misma edición tras un fallo parcial
  // no duplica fotos.
  static async addDogMultimediaBulk(id_perro, items) {
    const fallo = (error) =>
      Object.assign(new Error(`Error al agregar multimedia: ${error.message}`), {
        code: error.code,
        campo: "multimedia_agregar",
      });

    const { data: existentes, error: errorLectura } = await supabaseAdmin
      .from("multimedia")
      .select("url")
      .eq("id_perro", id_perro)
      .in(
        "url",
        items.map((item) => item.url),
      );
    if (errorLectura) throw fallo(errorLectura);

    const yaEstan = new Set((existentes ?? []).map((fila) => fila.url));
    const fecha_subida = new Date().toISOString();
    const nuevos = items.filter(({ url }) => !yaEstan.has(url));
    if (nuevos.length === 0) return;

    const verificados = await this.verificarObjetosSubidos(nuevos);
    const filas = verificados.map((item) => ({ id_perro, ...item, fecha_subida }));

    const { error } = await supabaseAdmin.from("multimedia").insert(filas);
    if (error) throw fallo(error);
  }

  // HU19C: conserva las filas hasta que R2 confirme los borrados, para permitir reintentos.
  static async removeDogMultimedia(id_perro, ids) {
    // Primero leemos y conservamos las URLs. Aún no borramos filas de la base.
    const { data: filas, error: errorLectura } = await supabaseAdmin
      .from("multimedia")
      .select("id_multimedia, url")
      .eq("id_perro", id_perro)
      .in("id_multimedia", ids);

    if (errorLectura) {
      throw Object.assign(
        new Error(`Error al consultar multimedia para eliminar: ${errorLectura.message}`),
        { code: errorLectura.code, campo: "multimedia_eliminar" },
      );
    }

    const existentes = filas ?? [];
    if (existentes.length === 0) return [];

    // Las URLs antiguas de Supabase requieren migración o un borrado compatible.
    const objetos = existentes.map((fila) => ({
      id_multimedia: fila.id_multimedia,
      key: rutaEnR2(fila.url),
    }));

    if (objetos.some(({ key }) => !key)) {
      throw Object.assign(
        new Error(
          "No se eliminaron las filas: hay multimedia que no apunta a una URL pública de R2.",
        ),
        { code: "URL_MULTIMEDIA_NO_R2", campo: "multimedia_eliminar" },
      );
    }

    // Si R2 falla, las filas quedan disponibles para reintentar.
    for (const { key } of objetos) {
      await r2Client.send(
        new DeleteObjectCommand({
          Bucket: R2_BUCKET_NAME,
          Key: key,
        }),
      );
    }

    // Solo se eliminan filas después de confirmar todos los borrados en R2.
    const idsBorrados = objetos.map(({ id_multimedia }) => id_multimedia);
    const { data: borradas, error: errorBorradoBD } = await supabaseAdmin
      .from("multimedia")
      .delete()
      .eq("id_perro", id_perro)
      .in("id_multimedia", idsBorrados)
      .select("id_multimedia, url");

    if (errorBorradoBD) {
      throw Object.assign(
        new Error(`Se borraron los objetos, pero no sus filas: ${errorBorradoBD.message}`),
        { code: errorBorradoBD.code, campo: "multimedia_eliminar" },
      );
    }

    return borradas ?? [];
  }

  // Consulta el total registrado para el control previo a firmar subidas.
  static async getTotalMultimediaBytes() {
    const { data, error } = await supabaseAdmin.rpc("multimedia_bytes_total");

    if (error) {
      throw new Error(`No se pudo consultar el almacenamiento multimedia: ${error.message}`);
    }

    if (data === null || data === undefined) {
      throw Object.assign(new Error("Existen registros de multimedia sin tamaño calculado."), {
        code: "MULTIMEDIA_TAMANO_NO_CALCULADO",
      });
    }

    const total = Number(data);
    if (!Number.isSafeInteger(total) || total < 0) {
      throw new Error("La base de datos devolvió un total de bytes inválido.");
    }

    return total;
  }
}
export default MultimediaModel;
