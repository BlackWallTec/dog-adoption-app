// Galería de fotos y videos de la ficha (HU19C).
// Muestra lo que el perro ya tiene, deja marcar archivos para quitar y agregar archivos nuevos.
// No hace peticiones: solo lleva la cuenta de qué quitar y qué subir. Quien la usa (la edición)
// sube los archivos nuevos y manda los cambios al servidor al guardar; si se cancela, nada se
// toca.

import { ArrayBufferTarget, Muxer } from "mp4-muxer";

export const MAX_NUEVOS = 20; // mismo tope que el servidor por edición

export const MAX_IMAGEN_BYTES = 1024 * 1024;
export const MAX_VIDEO_BYTES = 12 * 1024 * 1024;
export const MAX_IMAGEN_DIMENSION = 1280;
const VIDEO_BITRATE = 1_500_000;
const AUDIO_BITRATE = 128_000;
const MAX_VIDEO_FPS = 30;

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

function crearArchivoMp4(archivo, buffer) {
  return new File([buffer], archivo.name.replace(/\.[^.]+$/, ".mp4"), {
    type: "video/mp4",
    lastModified: archivo.lastModified,
  });
}

function rechazarVideoGrande() {
  return new Error(
    "El video es demasiado largo o pesado para el límite de 12 MiB. Elige un video más corto.",
  );
}

function videoOriginalSiCabe(archivo) {
  if (archivo.size > MAX_VIDEO_BYTES) {
    throw new Error(
      "Este navegador no puede comprimir videos y el archivo supera el límite de 12 MiB.",
    );
  }
  if (archivo.type === "video/mp4") return archivo;
  return new File([archivo], archivo.name, {
    type: "video/mp4",
    lastModified: archivo.lastModified,
  });
}

function bloquesMp4(buffer, inicio = 0, fin = buffer.byteLength) {
  const vista = new DataView(buffer);
  const bloques = [];
  let offset = inicio;

  while (offset + 8 <= fin) {
    let longitud = vista.getUint32(offset);
    const tipo = String.fromCharCode(
      vista.getUint8(offset + 4),
      vista.getUint8(offset + 5),
      vista.getUint8(offset + 6),
      vista.getUint8(offset + 7),
    );
    let cabecera = 8;
    if (longitud === 1) {
      if (offset + 16 > fin) throw new Error("Contenedor MP4 inválido.");
      const longitudGrande = vista.getBigUint64(offset + 8);
      if (longitudGrande > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error("El contenedor MP4 es demasiado grande para procesarlo.");
      }
      longitud = Number(longitudGrande);
      cabecera = 16;
    } else if (longitud === 0) {
      longitud = fin - offset;
    }

    if (longitud < cabecera || offset + longitud > fin) {
      throw new Error("Contenedor MP4 inválido.");
    }
    bloques.push({
      tipo,
      inicio: offset,
      contenido: offset + cabecera,
      fin: offset + longitud,
    });
    offset += longitud;
  }

  return bloques;
}

async function tienePistaAudio(archivo) {
  let offset = 0;
  while (offset + 8 <= archivo.size) {
    const header = await archivo.slice(offset, Math.min(offset + 16, archivo.size)).arrayBuffer();
    const vista = new DataView(header);
    let longitud = vista.getUint32(0);
    const tipo = String.fromCharCode(
      vista.getUint8(4),
      vista.getUint8(5),
      vista.getUint8(6),
      vista.getUint8(7),
    );
    let cabecera = 8;
    if (longitud === 1) {
      if (header.byteLength < 16) throw new Error("Contenedor MP4 inválido.");
      const longitudGrande = vista.getBigUint64(8);
      if (longitudGrande > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error("El contenedor MP4 es demasiado grande para procesarlo.");
      }
      longitud = Number(longitudGrande);
      cabecera = 16;
    } else if (longitud === 0) {
      longitud = archivo.size - offset;
    }
    if (longitud < cabecera || offset + longitud > archivo.size) {
      throw new Error("Contenedor MP4 inválido.");
    }

    if (tipo === "moov") {
      const moov = await archivo.slice(offset + cabecera, offset + longitud).arrayBuffer();
      for (const trak of bloquesMp4(moov)) {
        if (trak.tipo !== "trak") continue;
        const trakBuffer = moov.slice(trak.contenido, trak.fin);
        for (const mdia of bloquesMp4(trakBuffer)) {
          if (mdia.tipo !== "mdia") continue;
          const mdiaBuffer = trakBuffer.slice(mdia.contenido, mdia.fin);
          for (const handler of bloquesMp4(mdiaBuffer)) {
            if (handler.tipo !== "hdlr" || handler.fin - handler.inicio < 20) continue;
            const handlerTipo = String.fromCharCode(
              new DataView(mdiaBuffer).getUint8(handler.inicio + 16),
              new DataView(mdiaBuffer).getUint8(handler.inicio + 17),
              new DataView(mdiaBuffer).getUint8(handler.inicio + 18),
              new DataView(mdiaBuffer).getUint8(handler.inicio + 19),
            );
            if (handlerTipo === "soun") return true;
          }
        }
      }
      return false;
    }
    offset += longitud;
  }
  throw new Error("No se pudo leer la pista de audio del video MP4.");
}

function cargarMetadataVideo(video, url) {
  return new Promise((resolve, reject) => {
    const limpiar = () => {
      video.removeEventListener("loadedmetadata", alCargar);
      video.removeEventListener("error", alFallar);
    };
    const alCargar = () => {
      limpiar();
      if (!video.videoWidth || !video.videoHeight || !Number.isFinite(video.duration)) {
        reject(new Error("No se pudieron leer las dimensiones o duración del video."));
      } else {
        resolve();
      }
    };
    const alFallar = () => {
      limpiar();
      reject(new Error("No se pudo abrir el video MP4 seleccionado."));
    };

    video.addEventListener("loadedmetadata", alCargar, { once: true });
    video.addEventListener("error", alFallar, { once: true });
    video.src = url;
    video.load();
  });
}

function dimensionPar(valor) {
  return Math.max(2, Math.floor(valor / 2) * 2);
}

function obtenerDimensionesVideo(anchoOriginal, altoOriginal) {
  const escala = Math.min(1, MAX_IMAGEN_DIMENSION / Math.max(anchoOriginal, altoOriginal));
  return {
    width: dimensionPar(anchoOriginal * escala),
    height: dimensionPar(altoOriginal * escala),
  };
}

async function configuracionVideo(VideoEncoderClass, width, height) {
  if (typeof VideoEncoderClass?.isConfigSupported !== "function") return null;
  const config = {
    codec: "avc1.42001f",
    width,
    height,
    bitrate: VIDEO_BITRATE,
    framerate: MAX_VIDEO_FPS,
    hardwareAcceleration: "prefer-hardware",
  };
  try {
    const soporte = await VideoEncoderClass.isConfigSupported(config);
    return soporte.supported ? (soporte.config ?? config) : null;
  } catch {
    return null;
  }
}

export async function comprimirVideoWebCodecs(
  archivo,
  {
    onProgress = () => {},
    VideoEncoderClass = globalThis.VideoEncoder,
    AudioEncoderClass = globalThis.AudioEncoder,
    VideoFrameClass = globalThis.VideoFrame,
    TrackProcessorClass = globalThis.MediaStreamTrackProcessor,
    AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext,
    createMuxer = (options) => {
      const target = new ArrayBufferTarget();
      return { target, muxer: new Muxer({ ...options, target }) };
    },
  } = {},
) {
  if (typeof VideoEncoderClass !== "function") return videoOriginalSiCabe(archivo);

  const videoUrl = URL.createObjectURL(archivo);
  const video = document.createElement("video");
  let audioContext;
  let audioTrack;
  let audioReader;
  let videoEncoder;
  let audioEncoder;
  try {
    video.preload = "auto";
    video.playsInline = true;
    await cargarMetadataVideo(video, videoUrl);

    const { width, height } = obtenerDimensionesVideo(video.videoWidth, video.videoHeight);
    if (
      archivo.size <= 4 * 1024 * 1024 &&
      video.videoWidth * video.videoHeight <= 1280 * 720 &&
      Math.max(video.videoWidth, video.videoHeight) <= 1280
    ) {
      return archivo;
    }

    const videoConfig = await configuracionVideo(VideoEncoderClass, width, height);
    if (!videoConfig) return videoOriginalSiCabe(archivo);

    const tieneAudio = await tienePistaAudio(archivo);
    let audioConfig;
    if (tieneAudio) {
      if (
        typeof AudioEncoderClass !== "function" ||
        typeof TrackProcessorClass !== "function" ||
        typeof AudioContextClass !== "function"
      ) {
        return videoOriginalSiCabe(archivo);
      }
      audioContext = new AudioContextClass({ sampleRate: 48_000 });
      const source = audioContext.createMediaElementSource(video);
      const destinoSilencioso = audioContext.createMediaStreamDestination();
      const gananciaSilencio = audioContext.createGain();
      gananciaSilencio.gain.value = 0;
      source.connect(destinoSilencioso);
      source.connect(gananciaSilencio);
      gananciaSilencio.connect(audioContext.destination);
      audioTrack = destinoSilencioso.stream.getAudioTracks()[0];
      if (!audioTrack) return videoOriginalSiCabe(archivo);

      audioConfig = {
        codec: "mp4a.40.2",
        sampleRate: audioContext.sampleRate,
        numberOfChannels: 2,
        bitrate: AUDIO_BITRATE,
      };
      if (typeof AudioEncoderClass.isConfigSupported !== "function") {
        return videoOriginalSiCabe(archivo);
      }
      const soporteAudio = await AudioEncoderClass.isConfigSupported(audioConfig);
      if (!soporteAudio.supported) return videoOriginalSiCabe(archivo);

      const processor = new TrackProcessorClass({ track: audioTrack });
      audioReader = processor.readable.getReader();
    }

    const { target, muxer } = createMuxer({
      fastStart: "in-memory",
      firstTimestampBehavior: "offset",
      video: { codec: "avc", width, height, frameRate: MAX_VIDEO_FPS },
      ...(audioConfig
        ? {
            audio: {
              codec: "aac",
              numberOfChannels: audioConfig.numberOfChannels,
              sampleRate: audioConfig.sampleRate,
            },
          }
        : {}),
    });

    let audioOrigin = null;
    let encoderFailure = null;
    videoEncoder = new VideoEncoderClass({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (error) => {
        encoderFailure = error;
      },
    });
    videoEncoder.configure(videoConfig);

    if (audioConfig) {
      audioEncoder = new AudioEncoderClass({
        output: (chunk, metadata) => {
          const timestamp = audioOrigin === null ? chunk.timestamp : chunk.timestamp - audioOrigin;
          muxer.addAudioChunk(chunk, metadata, Math.max(0, timestamp));
        },
        error: (error) => {
          encoderFailure = error;
        },
      });
      audioEncoder.configure(audioConfig);
      await audioContext.resume();
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("No se pudo preparar el lienzo para comprimir el video.");

    const bombearAudio = async () => {
      if (!audioReader || !audioEncoder) return;
      while (true) {
        const { done, value } = await audioReader.read();
        if (done) return;
        if (audioOrigin === null) audioOrigin = value.timestamp;
        try {
          audioEncoder.encode(value);
        } finally {
          value.close();
        }
      }
    };
    const tareaAudio = bombearAudio().catch((error) => {
      encoderFailure ??= error;
    });
    let cuadros = 0;
    let ultimoTiempo = -Infinity;
    let videoFrameCallbackId;

    const reproducir = new Promise((resolve, reject) => {
      const alTerminar = () => resolve();
      const alFallar = () => reject(new Error("Falló la decodificación del video."));
      video.addEventListener("ended", alTerminar, { once: true });
      video.addEventListener("error", alFallar, { once: true });

      const capturar = (_now, metadata = {}) => {
        try {
          const tiempo = Number.isFinite(metadata.mediaTime)
            ? metadata.mediaTime
            : video.currentTime;
          if (tiempo - ultimoTiempo >= 1 / MAX_VIDEO_FPS - 0.001) {
            context.drawImage(video, 0, 0, width, height);
            const timestamp = Math.max(0, Math.round(tiempo * 1_000_000));
            const frame = new VideoFrameClass(canvas, {
              timestamp,
              duration: Math.round(1_000_000 / MAX_VIDEO_FPS),
            });
            try {
              videoEncoder.encode(frame, { keyFrame: cuadros % (MAX_VIDEO_FPS * 2) === 0 });
            } finally {
              frame.close();
            }
            if (encoderFailure) {
              reject(encoderFailure);
              return;
            }
            cuadros += 1;
            ultimoTiempo = tiempo;
            const porcentaje = Math.min(99, Math.floor((tiempo / video.duration) * 100));
            onProgress(`Comprimiendo video (${porcentaje}%)...`);
          }

          if (video.ended) {
            resolve();
            return;
          }
          if (typeof video.requestVideoFrameCallback === "function") {
            videoFrameCallbackId = video.requestVideoFrameCallback(capturar);
          } else {
            videoFrameCallbackId = requestAnimationFrame((now) => capturar(now));
          }
        } catch (error) {
          reject(error);
        }
      };

      if (typeof video.requestVideoFrameCallback === "function") {
        videoFrameCallbackId = video.requestVideoFrameCallback(capturar);
      } else {
        videoFrameCallbackId = requestAnimationFrame((now) => capturar(now));
      }
      video.play().catch(reject);
    });

    try {
      await reproducir;
      if (videoFrameCallbackId && typeof video.cancelVideoFrameCallback === "function") {
        video.cancelVideoFrameCallback(videoFrameCallbackId);
      }
      video.pause();
      await videoEncoder.flush();
      if (audioTrack) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        audioTrack.stop();
        await tareaAudio;
        await audioEncoder.flush();
      }
      if (encoderFailure) throw encoderFailure;
      muxer.finalize();
    } catch (error) {
      video.pause();
      audioTrack?.stop();
      await Promise.resolve(audioReader?.cancel()).catch(() => {});
      throw error;
    }

    const resultado = crearArchivoMp4(archivo, target.buffer);
    if (resultado.size > MAX_VIDEO_BYTES) throw rechazarVideoGrande();
    onProgress("Comprimiendo video (100%)...");
    return resultado;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    audioTrack?.stop();
    await Promise.resolve(audioReader?.cancel()).catch(() => {});
    await Promise.resolve(audioContext?.close()).catch(() => {});
    if (videoEncoder && videoEncoder.state !== "closed") videoEncoder.close();
    if (audioEncoder && audioEncoder.state !== "closed") audioEncoder.close();
    URL.revokeObjectURL(videoUrl);
  }
}

async function prepararArchivo(archivo, onProgress) {
  const error = validarArchivoMultimedia(archivo);
  if (error) throw new Error(error);

  const info = clasificarArchivo(archivo);
  if (info.tipo === "video") {
    onProgress?.("Comprimiendo video...");
    return comprimirVideoWebCodecs(archivo, { onProgress });
  }

  onProgress?.("Comprimiendo imagen...");
  return convertirImagenWebp(archivo);
}

export function prepararArchivoMultimedia(archivo, { onProgress } = {}) {
  if (!archivo || typeof archivo !== "object") {
    return Promise.reject(new Error("No se recibió un archivo multimedia válido."));
  }

  const existente = preparaciones.get(archivo);
  if (existente) return existente;

  const preparacion = prepararArchivo(archivo, onProgress)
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
  const estadoProcesamiento = el("p", {
    className: "galeria-procesando",
    textContent: "Preparando archivos...",
    hidden: true,
  });
  estadoProcesamiento.setAttribute("role", "status");
  estadoProcesamiento.setAttribute("aria-live", "polite");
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
  const raiz = el(
    "div",
    { className: "galeria" },
    resumen,
    lista,
    ayuda,
    estadoProcesamiento,
    aviso,
    entrada,
  );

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
    estadoProcesamiento.textContent = "Preparando archivos...";
    estadoProcesamiento.hidden = false;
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
            const preparado = await prepararArchivoMultimedia(archivo, {
              onProgress: (texto) => {
                estadoProcesamiento.textContent = texto;
              },
            });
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
      estadoProcesamiento.textContent = "";
      estadoProcesamiento.hidden = true;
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
