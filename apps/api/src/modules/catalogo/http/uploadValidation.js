// Validación de los datos que se piden antes de firmar una URL de subida al catálogo.
// El tamaño y el tipo son los que declara el cliente: el límite que de verdad se aplica al
// archivo es el del bucket multimedia_perros (file_size_limit y allowed_mime_types).
const MB = 1024 * 1024;

const FORMATOS = {
  jpg: { mime: "image/jpeg", maxBytes: 10 * MB },
  jpeg: { mime: "image/jpeg", maxBytes: 10 * MB },
  mp4: { mime: "video/mp4", maxBytes: 50 * MB },
  mov: { mime: "video/quicktime", maxBytes: 50 * MB },
};

const NOMBRE_MAX = 200;
// UUID de la ficha (edición) o "registro-<timestamp>" (alta). Sin "/" ni "..".
const ID_CARPETA = /^[A-Za-z0-9-]{1,64}$/;

// Devuelve { error } o { idCarpeta, nombre, mime }.
export function validarSubida(body) {
  const { id_perro_temporal, nombreArchivo, tipoMime, tamanoBytes } = body ?? {};

  if (typeof id_perro_temporal !== "string" || !ID_CARPETA.test(id_perro_temporal)) {
    return { error: "id_perro_temporal no es válido." };
  }
  if (
    typeof nombreArchivo !== "string" ||
    !nombreArchivo ||
    nombreArchivo.length > NOMBRE_MAX ||
    /[\\/]/.test(nombreArchivo)
  ) {
    return { error: "nombreArchivo no es válido." };
  }

  const extension = nombreArchivo.includes(".") ? nombreArchivo.split(".").pop().toLowerCase() : "";
  const formato = Object.hasOwn(FORMATOS, extension) ? FORMATOS[extension] : null;
  if (!formato || tipoMime !== formato.mime) {
    return { error: "Formato no permitido. Usa JPG, MP4 o MOV." };
  }
  if (!Number.isInteger(tamanoBytes) || tamanoBytes <= 0) {
    return { error: "tamanoBytes no es válido." };
  }
  if (tamanoBytes > formato.maxBytes) {
    return { error: `El archivo supera los ${formato.maxBytes / MB} MB.` };
  }

  const nombre = nombreArchivo
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_");

  return { idCarpeta: id_perro_temporal, nombre, mime: formato.mime };
}
