// Valida lo que declara el cliente antes de generar la URL.
// Esta validación no demuestra que el contenido real del objeto coincida.
const MiB = 1024 * 1024;

export const FORMATOS_MULTIMEDIA = {
  webp: { mime: "image/webp", tipo: "imagen", maxBytes: 1 * MiB },
  mp4: { mime: "video/mp4", tipo: "video", maxBytes: 12 * MiB },
};

const NOMBRE_MAX = 200;

// UUID de la ficha o "registro-<timestamp>". No acepta rutas ni puntos dobles.
const ID_CARPETA = /^[A-Za-z0-9-]{1,64}$/;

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
  const formato = Object.hasOwn(FORMATOS_MULTIMEDIA, extension)
    ? FORMATOS_MULTIMEDIA[extension]
    : null;

  if (!formato || tipoMime !== formato.mime) {
    return { error: "Formato no permitido. Usa WEBP o MP4." };
  }

  if (!Number.isSafeInteger(tamanoBytes) || tamanoBytes <= 0) {
    return { error: "tamanoBytes no es válido." };
  }

  if (tamanoBytes > formato.maxBytes) {
    return { error: `El archivo supera el límite de ${formato.maxBytes / MiB} MiB.` };
  }

  const nombre = nombreArchivo
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_");

  // Devolvemos también el tamaño declarado para la comprobación de cuota previa.
  return {
    idCarpeta: id_perro_temporal,
    nombre,
    mime: formato.mime,
    tamanoBytes,
  };
}
