// Galería de fotos y videos de la ficha (HU19C).
// Muestra lo que el perro ya tiene, deja marcar archivos para quitar y agregar archivos nuevos.
// No hace peticiones: solo lleva la cuenta de qué quitar y qué subir. Quien la usa (la edición)
// sube los archivos nuevos y manda los cambios al servidor al guardar; si se cancela, nada se
// toca.

export const MAX_NUEVOS = 20; // mismo tope que el servidor por edición

export const MAX_IMAGEN_BYTES = 1024 * 1024;
export const MAX_VIDEO_BYTES = 12 * 1024 * 1024;
export const MAX_IMAGEN_DIMENSION = 1280;

const MIME_POR_EXTENSION = {
  jpg: "image/webp",
  jpeg: "image/webp",
  png: "image/webp",
  webp: "image/webp",
  mp4: "video/mp4",
};

export const ACCEPT = ".jpg,.jpeg,.png,.webp,.mp4,image/jpeg,image/png,image/webp,video/mp4";

const MIME_ORIGINAL_POR_EXTENSION = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
};

const preparaciones = new WeakMap();

function extensionDe(nombre) {
  return String(nombre ?? "")
    .split("?")[0]
    .split(".")
    .pop()
    .toLowerCase();
}

// Las imágenes aceptadas se convierten a WebP antes de firmar; los videos solo pueden ser MP4.
export function clasificarArchivo(archivo) {
  const extension = extensionDe(archivo?.name);
  const mime = MIME_POR_EXTENSION[extension];
  if (!mime) return null;
  const reportado = archivo.type;
  const mimeOriginal = MIME_ORIGINAL_POR_EXTENSION[extension];
  if (reportado && reportado !== mimeOriginal && reportado !== "application/octet-stream") {
    return null;
  }
  return {
    extension,
    mime,
    tipo: extension === "mp4" ? "video" : "imagen",
  };
}

export function validarArchivoMultimedia(archivo) {
  const info = clasificarArchivo(archivo);
  if (!info) {
    return "Formato no compatible. Las imágenes deben ser JPG, JPEG, PNG o WebP; los videos, MP4.";
  }
  if (info.tipo === "video" && archivo.size > MAX_VIDEO_BYTES) {
    return `El video ${archivo.name} supera el límite de 12 MiB.`;
  }
  return null;
}

async function decodificarImagen(archivo) {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(archivo);
  }

  if (typeof Image === "undefined") {
    throw new Error("Este navegador no permite procesar imágenes para convertirlas a WebP.");
  }

  const url = URL.createObjectURL(archivo);
  try {
    const imagen = new Image();
    imagen.src = url;
    await imagen.decode();
    return imagen;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function codificarWebp(canvas, calidad) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("No se pudo comprimir la imagen. Intenta con otra imagen."));
          return;
        }
        if (blob.type !== "image/webp") {
          reject(new Error("Este navegador no pudo generar imágenes WebP."));
          return;
        }
        resolve(blob);
      },
      "image/webp",
      calidad,
    );
  });
}

async function convertirImagenWebp(archivo) {
  const imagen = await decodificarImagen(archivo);
  try {
    const escalaInicial = Math.min(1, MAX_IMAGEN_DIMENSION / Math.max(imagen.width, imagen.height));
    let ancho = Math.max(1, Math.round(imagen.width * escalaInicial));
    let alto = Math.max(1, Math.round(imagen.height * escalaInicial));
    const canvas = document.createElement("canvas");
    const contexto = canvas.getContext("2d", { alpha: false });
    if (!contexto) {
      throw new Error("No se pudo preparar la imagen para comprimirla.");
    }

    const calidades = [0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4];
    for (let intentoDimension = 0; intentoDimension < 32; intentoDimension += 1) {
      canvas.width = ancho;
      canvas.height = alto;
      contexto.drawImage(imagen, 0, 0, ancho, alto);

      for (const calidad of calidades) {
        const blob = await codificarWebp(canvas, calidad);
        if (blob.size <= MAX_IMAGEN_BYTES) {
          const nombreBase = archivo.name.replace(/\.[^.]+$/, "") || "imagen";
          return new File([blob], `${nombreBase}.webp`, {
            type: "image/webp",
            lastModified: archivo.lastModified,
          });
        }
      }

      if (ancho === 1 && alto === 1) break;
      ancho = Math.max(1, Math.floor(ancho * 0.85));
      alto = Math.max(1, Math.floor(alto * 0.85));
    }

    throw new Error("No se pudo reducir la imagen a 1 MiB. Elige otra imagen.");
  } finally {
    imagen.close?.();
  }
}

async function prepararArchivo(archivo) {
  const error = validarArchivoMultimedia(archivo);
  if (error) throw new Error(error);

  const info = clasificarArchivo(archivo);
  if (info.tipo === "video") {
    if (archivo.type === "video/mp4") return archivo;
    return new File([archivo], archivo.name, {
      type: "video/mp4",
      lastModified: archivo.lastModified,
    });
  }

  return convertirImagenWebp(archivo);
}

export function prepararArchivoMultimedia(archivo) {
  if (!archivo || typeof archivo !== "object") {
    return Promise.reject(new Error("No se recibió un archivo multimedia válido."));
  }

  const existente = preparaciones.get(archivo);
  if (existente) return existente;

  const preparacion = prepararArchivo(archivo)
    .then((preparado) => {
      const resultado = Promise.resolve(preparado);
      preparaciones.set(archivo, resultado);
      preparaciones.set(preparado, resultado);
      return preparado;
    })
    .catch((error) => {
      preparaciones.delete(archivo);
      throw error;
    });
  preparaciones.set(archivo, preparacion);
  return preparacion;
}

// Nombre sin acentos, espacios ni símbolos para la ruta de almacenamiento.
export function nombreSeguro(nombre) {
  const limpio = String(nombre ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_");
  return limpio || "archivo";
}

// Un archivo de la ficha es video si la BD lo dice o, si no, por su extensión.
export function esVideo(item) {
  if (item?.tipo) return String(item.tipo).trim().toLowerCase() === "video";
  const extension = extensionDe(item?.url);
  return extension === "mp4" || extension === "mov" || extension === "webm";
}

// Texto de resumen bajo el título: "4 archivos · 1 nuevo · 1 por quitar".
export function resumenGaleria({ existentes = 0, quitadas = 0, nuevos = 0 } = {}) {
  const total = Math.max(existentes - quitadas, 0) + nuevos;
  const partes = [
    total === 0 ? "Sin fotos ni videos" : `${total} ${total === 1 ? "archivo" : "archivos"}`,
  ];
  if (nuevos > 0) partes.push(`${nuevos} ${nuevos === 1 ? "nuevo" : "nuevos"}`);
  if (quitadas > 0) partes.push(`${quitadas} por quitar`);
  return partes.join(" · ");
}

function el(etiqueta, props = {}, ...hijos) {
  const nodo = document.createElement(etiqueta);
  Object.assign(nodo, props);
  nodo.append(...hijos.filter(Boolean));
  return nodo;
}

// Ícono de Material Symbols (la página ya carga la fuente). Decorativo: el botón lleva su aria-label.
function icono(nombre) {
  const nodo = el("span", { className: "material-symbols-rounded", textContent: nombre });
  nodo.setAttribute("aria-hidden", "true");
  return nodo;
}

function crearMedia({ url, video, texto }) {
  if (video) {
    return el("video", { src: url, muted: true, playsInline: true, preload: "metadata" });
  }
  return el("img", { src: url, alt: texto, loading: "lazy" });
}

// Monta la galería dentro de `contenedor`. `multimedia` es la lista de la ficha
// ([{ id_multimedia, url, tipo }]). Devuelve:
//   obtenerCambios() -> { eliminar: [id_multimedia], nuevos: [File] }
//   destruir()       -> libera las vistas previas temporales
// Los archivos se agregan con el mosaico "Agregar" o arrastrándolos sobre la galería.
export function montarGaleria(contenedor, { multimedia = [] } = {}) {
  let existentes = multimedia.filter((m) => m?.id_multimedia && m?.url);
  const quitadas = new Set();
  let nuevos = []; // { id, file, url, video }
  const urlsRemotasPorArchivo = new Map();
  const colaArchivos = [];
  let procesando = false;
  let contador = 0;
  const recientes = new Set(); // ids recién agregados: solo ellos hacen la animación de entrada

  const resumen = el("p", { className: "galeria-resumen" });
  const lista = el("div", { className: "galeria-lista" });
  const ayuda = el("p", {
    className: "galeria-ayuda",
    textContent: `Imágenes WebP optimizadas de hasta 1 MiB y 1280 px; videos MP4 de hasta 12 MiB · hasta ${MAX_NUEVOS} por edición. Los cambios se aplican al guardar.`,
  });
  const aviso = el("p", { className: "galeria-aviso" });
  aviso.setAttribute("role", "status");
  aviso.hidden = true;
  const entrada = el("input", { type: "file", multiple: true, accept: ACCEPT, hidden: true });
  const agregar = el(
    "button",
    { type: "button", className: "galeria-agregar" },
    icono("add_photo_alternate"),
    el("span", { textContent: "Agregar" }),
  );
  const raiz = el("div", { className: "galeria" }, resumen, lista, ayuda, aviso, entrada);

  function mostrarAviso(texto) {
    aviso.textContent = texto;
    aviso.hidden = !texto;
  }

  function tarjeta({ url, video, texto, nueva, quitada, accion, onAccion }) {
    const clases = ["galeria-item", quitada && "quitada", recientes.has(nueva) && "entra"];
    const boton = el("button", {
      type: "button",
      className: "galeria-accion",
      title: accion,
      onclick: onAccion,
    });
    boton.setAttribute("aria-label", `${accion}: ${texto}`);
    boton.append(icono(quitada ? "undo" : "close"));

    return el(
      "figure",
      { className: clases.filter(Boolean).join(" ") },
      crearMedia({ url, video, texto }),
      video ? el("span", { className: "galeria-tipo" }, icono("play_circle"), "Video") : null,
      nueva ? el("span", { className: "galeria-insignia", textContent: "Nueva" }) : null,
      quitada ? el("span", { className: "galeria-velo" }, icono("delete"), "Se quitará") : null,
      boton,
    );
  }

  function pintar() {
    const tarjetas = [];
    existentes.forEach((item, indice) => {
      const quitada = quitadas.has(item.id_multimedia);
      tarjetas.push(
        tarjeta({
          url: item.url,
          video: esVideo(item),
          texto: `archivo ${indice + 1} de la ficha`,
          quitada,
          accion: quitada ? "Deshacer" : "Quitar",
          onAccion: () => {
            if (quitadas.has(item.id_multimedia)) quitadas.delete(item.id_multimedia);
            else quitadas.add(item.id_multimedia);
            mostrarAviso("");
            pintar();
          },
        }),
      );
    });
    for (const nuevo of nuevos) {
      tarjetas.push(
        tarjeta({
          url: nuevo.url,
          video: nuevo.video,
          texto: `vista previa de ${nuevo.file.name}`,
          nueva: nuevo.id,
          accion: "Quitar",
          onAccion: () => {
            URL.revokeObjectURL(nuevo.url);
            nuevos = nuevos.filter((n) => n.id !== nuevo.id);
            mostrarAviso("");
            pintar();
          },
        }),
      );
    }
    lista.replaceChildren(...tarjetas, agregar);
    recientes.clear();
    resumen.textContent = resumenGaleria({
      existentes: existentes.length,
      quitadas: quitadas.size,
      nuevos: nuevos.length,
    });
    agregar.disabled = procesando || nuevos.length >= MAX_NUEVOS;
  }

  function agregarArchivos(archivos) {
    colaArchivos.push(...archivos);
    if (procesando) return;

    procesando = true;
    pintar();
    raiz.dispatchEvent(new Event("multimediachange", { bubbles: true }));
    void procesarCola();
  }

  async function procesarCola() {
    const rechazados = [];
    let sobrantes = 0;
    try {
      while (colaArchivos.length > 0) {
        const archivo = colaArchivos.shift();
        const error = validarArchivoMultimedia(archivo);
        if (error) {
          rechazados.push(`${archivo.name}: ${error}`);
        } else if (nuevos.length >= MAX_NUEVOS) {
          sobrantes += 1;
        } else {
          try {
            const preparado = await prepararArchivoMultimedia(archivo);
            const info = clasificarArchivo(preparado);
            contador += 1;
            const id = `nuevo-${contador}`;
            recientes.add(id);
            nuevos.push({
              id,
              file: preparado,
              url: URL.createObjectURL(preparado),
              video: info.tipo === "video",
            });
          } catch (errorPreparacion) {
            rechazados.push(`${archivo.name}: ${errorPreparacion.message}`);
          }
        }
      }

      const mensajes = [];
      if (rechazados.length > 0) mensajes.push(rechazados.join(" "));
      if (sobrantes > 0) {
        mensajes.push(`Solo se pueden agregar ${MAX_NUEVOS} archivos por edición.`);
      }
      mostrarAviso(mensajes.join(" "));
    } finally {
      procesando = false;
      pintar();
      raiz.dispatchEvent(new Event("multimediachange", { bubbles: true }));
    }
  }

  agregar.addEventListener("click", () => entrada.click());
  entrada.addEventListener("change", () => {
    agregarArchivos(Array.from(entrada.files ?? []));
    entrada.value = "";
  });

  // Arrastrar y soltar archivos sobre toda la galería (se ignora lo que no sean archivos).
  const traeArchivos = (evento) => Array.from(evento.dataTransfer?.types ?? []).includes("Files");
  for (const nombre of ["dragenter", "dragover"]) {
    raiz.addEventListener(nombre, (evento) => {
      if (!traeArchivos(evento)) return;
      evento.preventDefault();
      raiz.classList.add("arrastrando");
    });
  }
  raiz.addEventListener("dragleave", (evento) => {
    if (!raiz.contains(evento.relatedTarget)) raiz.classList.remove("arrastrando");
  });
  raiz.addEventListener("drop", (evento) => {
    if (!traeArchivos(evento)) return;
    evento.preventDefault();
    raiz.classList.remove("arrastrando");
    agregarArchivos(Array.from(evento.dataTransfer.files));
  });

  contenedor.replaceChildren(raiz);
  pintar();

  return {
    obtenerCambios: () => ({
      eliminar: [...quitadas],
      nuevos: nuevos.map((n) => n.file),
    }),
    sincronizar: (multimedia, urlsRegistradas = []) => {
      const registradas = new Set(urlsRegistradas);
      nuevos = nuevos.filter((nuevo) => {
        const urlRemota = urlsRemotasPorArchivo.get(nuevo.file);
        const registro = urlRemota && registradas.has(urlRemota);
        if (registro) {
          URL.revokeObjectURL(nuevo.url);
          urlsRemotasPorArchivo.delete(nuevo.file);
        }
        return !registro;
      });
      existentes = multimedia.filter((item) => item?.id_multimedia && item?.url);
      const idsExistentes = new Set(existentes.map((item) => item.id_multimedia));
      quitadas.forEach((id) => {
        if (!idsExistentes.has(id)) quitadas.delete(id);
      });
      pintar();
    },
    estaProcesando: () => procesando,
    marcarSubidos: (archivos) => {
      archivos.forEach(({ file, url }) => urlsRemotasPorArchivo.set(file, url));
    },
    destruir: () => {
      colaArchivos.length = 0;
      nuevos.forEach((n) => URL.revokeObjectURL(n.url));
      urlsRemotasPorArchivo.clear();
      nuevos = [];
      contenedor.replaceChildren();
    },
  };
}
