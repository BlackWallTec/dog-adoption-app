// HU26: póster JPG (1080x1350) de un perro para difundirlo en redes sociales.
// Foto arriba, nombre debajo y raza y edad bajo el nombre. Se dibuja con Canvas 2D y se descarga.
import {
  FOTO_RESPALDO,
  NO_ESPECIFICADO,
  textoDato,
  textoEdad,
  urlFoto,
} from "./adminPerros.fila.js";

const ANCHO = 1080;
const ALTO = 1350;
const MARGEN = 64;
const FOTO_ALTO = 920;
const RADIO_FOTO = 24;
const TEXTO_ANCHO = ANCHO - MARGEN * 2;
const ESPACIO_FOTO_TEXTO = 56;
const ESPACIO_NOMBRE_DETALLE = 20;

const NOMBRE_MAX = 80;
const NOMBRE_MIN = 56;
const NOMBRE_LINEAS = 2;
const DETALLE_TAMANO = 40;

// Mismas fuentes que el panel: Nunito para títulos y Roboto para el cuerpo.
const fuenteNombre = (tamano) => `800 ${tamano}px "Nunito", sans-serif`;
const FUENTE_DETALLE = `500 ${DETALLE_TAMANO}px "Roboto", sans-serif`;

// Colores del tema de la app (variables CSS), con respaldo si la hoja no está cargada.
const COLORES = {
  fondo: ["--md-sys-color-surface-container-low", "#f8f2e6"],
  nombre: ["--md-sys-color-on-surface", "#3a3a3a"],
  detalle: ["--md-sys-color-on-surface-variant", "#696456"],
};

// Nombre de archivo seguro: sin acentos ni símbolos, en minúsculas y con guiones.
export function nombreArchivoPoster(nombre) {
  const base = String(nombre ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return `poster-${base || "perro"}.jpg`;
}

// Línea bajo el nombre ("Labrador · 3 años"). Omite lo que falte en lugar de mostrar "null".
export function lineaDetalle(perro) {
  return [textoDato(perro?.raza), textoEdad(perro)]
    .filter((texto) => texto !== NO_ESPECIFICADO)
    .join(" · ");
}

// Datos que lleva el póster. Lanza un error si falta el nombre o la foto para no generar
// un póster incompleto.
export function datosPoster(perro) {
  const nombre = textoDato(perro?.nombre);
  if (nombre === NO_ESPECIFICADO) throw new Error("La ficha del perro no tiene nombre.");
  const foto = urlFoto(perro);
  if (foto === FOTO_RESPALDO) {
    throw new Error(`${nombre} no tiene foto. Agrega una para generar su póster.`);
  }
  return { nombre, detalle: lineaDetalle(perro), foto };
}

// Recorte tipo "cover": toma de la imagen el mayor rectángulo centrado con la proporción
// del destino, así la foto llena el espacio sin deformarse.
export function recorteCentrado(anchoImagen, altoImagen, anchoDestino, altoDestino) {
  if (!(anchoImagen > 0 && altoImagen > 0))
    throw new Error("La foto no tiene dimensiones válidas.");
  const escala = Math.max(anchoDestino / anchoImagen, altoDestino / altoImagen);
  const sw = anchoDestino / escala;
  const sh = altoDestino / escala;
  return { sx: (anchoImagen - sw) / 2, sy: (altoImagen - sh) / 2, sw, sh };
}

// Parte un texto en renglones que quepan en `anchoMax` según `medir(texto)`. Las palabras
// más largas que el ancho se cortan por letras; si sobran renglones, el último termina en "…".
export function partirEnLineas(texto, medir, anchoMax, maxLineas) {
  const cabe = (t) => medir(t) <= anchoMax;
  const lineas = [];
  let actual = "";

  for (const palabra of String(texto).trim().split(/\s+/)) {
    const candidata = actual ? `${actual} ${palabra}` : palabra;
    if (cabe(candidata)) {
      actual = candidata;
      continue;
    }
    if (actual) lineas.push(actual);
    actual = "";
    // Palabra que no cabe ni sola: se reparte letra por letra.
    let resto = palabra;
    while (!cabe(resto)) {
      let corte = resto.length - 1;
      while (corte > 1 && !cabe(resto.slice(0, corte))) corte -= 1;
      lineas.push(resto.slice(0, corte));
      resto = resto.slice(corte);
    }
    actual = resto;
  }
  if (actual) lineas.push(actual);

  if (lineas.length <= maxLineas) return lineas;
  const visibles = lineas.slice(0, maxLineas);
  let ultima = `${visibles[maxLineas - 1]}…`;
  while (ultima.length > 1 && !cabe(ultima)) ultima = `${ultima.slice(0, -2).trimEnd()}…`;
  visibles[maxLineas - 1] = ultima;
  return visibles;
}

// Elige el tamaño del nombre: el más grande que quepa en un renglón; si ni con el mínimo
// cabe, usa el mínimo en hasta dos renglones.
export function ajustarNombre(nombre, medirConTamano, anchoMax) {
  for (let tamano = NOMBRE_MAX; tamano >= NOMBRE_MIN; tamano -= 4) {
    if (medirConTamano(nombre, tamano) <= anchoMax) return { tamano, lineas: [nombre] };
  }
  const medir = (texto) => medirConTamano(texto, NOMBRE_MIN);
  return { tamano: NOMBRE_MIN, lineas: partirEnLineas(nombre, medir, anchoMax, NOMBRE_LINEAS) };
}

// El CDN debe permitir el origen de la aplicación para que el canvas pueda exportarse.
export async function cargarImagen(url, CrearImagen = Image) {
  const respuesta = await fetch(url, { mode: "cors", cache: "reload" }).catch(() => {
    throw new Error("No se pudo cargar la foto del perro (CORS o red).");
  });
  if (!respuesta.ok) throw new Error("No se pudo cargar la foto del perro.");

  const blob = await respuesta.blob();
  const objectUrl = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    const imagen = new CrearImagen();
    imagen.decoding = "async";
    imagen.onload = () => {
      URL.revokeObjectURL(objectUrl);
      imagen.naturalWidth > 0
        ? resolve(imagen)
        : reject(new Error("La foto del perro está vacía o dañada."));
    };
    imagen.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("No se pudo procesar la foto del perro."));
    };
    imagen.src = objectUrl;
  });
}

// Espera a que las fuentes del póster estén listas; si no cargan, Canvas usa la de respaldo.
async function cargarFuentes() {
  if (!document.fonts) return;
  await Promise.all([
    document.fonts.load(fuenteNombre(NOMBRE_MAX)),
    document.fonts.load(FUENTE_DETALLE),
  ]).catch(() => {});
  await document.fonts.ready;
}

function colorDelTema([variable, respaldo]) {
  const valor = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return valor || respaldo;
}

// Dibuja el póster completo en `ctx` con la foto ya cargada.
function dibujarPoster(ctx, { imagen, nombre, detalle }) {
  ctx.fillStyle = colorDelTema(COLORES.fondo);
  ctx.fillRect(0, 0, ANCHO, ALTO);

  const fotoAncho = ANCHO - MARGEN * 2;
  const { sx, sy, sw, sh } = recorteCentrado(
    imagen.naturalWidth,
    imagen.naturalHeight,
    fotoAncho,
    FOTO_ALTO,
  );
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(MARGEN, MARGEN, fotoAncho, FOTO_ALTO, RADIO_FOTO);
  else ctx.rect(MARGEN, MARGEN, fotoAncho, FOTO_ALTO);
  ctx.clip();
  ctx.drawImage(imagen, sx, sy, sw, sh, MARGEN, MARGEN, fotoAncho, FOTO_ALTO);
  ctx.restore();

  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  let y = MARGEN + FOTO_ALTO + ESPACIO_FOTO_TEXTO;

  const medirNombre = (texto, tamano) => {
    ctx.font = fuenteNombre(tamano);
    return ctx.measureText(texto).width;
  };
  const { tamano, lineas } = ajustarNombre(nombre, medirNombre, TEXTO_ANCHO);
  ctx.font = fuenteNombre(tamano);
  ctx.fillStyle = colorDelTema(COLORES.nombre);
  for (const linea of lineas) {
    ctx.fillText(linea, MARGEN, y);
    y += Math.round(tamano * 1.15);
  }

  if (detalle) {
    ctx.font = FUENTE_DETALLE;
    ctx.fillStyle = colorDelTema(COLORES.detalle);
    const [linea] = partirEnLineas(detalle, (t) => ctx.measureText(t).width, TEXTO_ANCHO, 1);
    ctx.fillText(linea, MARGEN, y + ESPACIO_NOMBRE_DETALLE);
  }
}

// Convierte el canvas a JPG. Si el canvas quedó contaminado por CORS, el navegador lo bloquea.
function canvasAJpg(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("No se pudo crear la imagen del póster.")),
        "image/jpeg",
        0.92,
      );
    } catch {
      reject(new Error("El navegador bloqueó la foto del perro (CORS) y no se pudo exportar."));
    }
  });
}

// Dispara la descarga del archivo sin abrir opciones de compartir.
function descargarArchivo(blob, nombreArchivo) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Genera el póster de la ficha (como la devuelve GET /api/catalogo/admin/perros/:id) y lo descarga.
// Si falta la foto o no carga, lanza el error sin descargar nada.
export async function descargarPoster(perro) {
  const { nombre, detalle, foto } = datosPoster(perro);
  const [imagen] = await Promise.all([cargarImagen(foto), cargarFuentes()]);

  const canvas = document.createElement("canvas");
  canvas.width = ANCHO;
  canvas.height = ALTO;
  dibujarPoster(canvas.getContext("2d"), { imagen, nombre, detalle });

  descargarArchivo(await canvasAJpg(canvas), nombreArchivoPoster(nombre));
}
