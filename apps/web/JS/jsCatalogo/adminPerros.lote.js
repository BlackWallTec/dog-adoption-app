// Carga por lote: controlador del modal.
import { leerCsv, convertirAFilas, generarTemplate, MAX_BYTES } from "./csvLote.js";
import { cargarLotePerros, fetchRegisterData } from "./ModalsJS/Api.service.js";

const COLUMNAS_PREVIA = ["nombre", "sexo", "raza", "tamano", "estado", "edad_aprox"];

function crear(etiqueta, texto, clase) {
  const el = document.createElement(etiqueta);
  if (texto !== undefined) el.textContent = texto;
  if (clase) el.className = clase;
  return el;
}

// UTF-8 primero; si falla, es un CSV "normal" de Excel en Windows (acentos en windows-1252).
async function leerTextoArchivo(archivo) {
  const buffer = await archivo.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

export function initCargaLote({ onExito } = {}) {
  const ui = {
    dialog: document.getElementById("dialog-lote"),
    input: document.getElementById("lote-archivo"),
    nombreArchivo: document.getElementById("lote-archivo-nombre"),
    btnTemplate: document.getElementById("lote-template"),
    btnCancelar: document.getElementById("lote-cancelar"),
    btnConfirmar: document.getElementById("lote-confirmar"),
    errores: document.getElementById("lote-errores"),
    previa: document.getElementById("lote-previa"),
    aviso: document.getElementById("lote-aviso"),
    valores: document.getElementById("lote-valores-cuerpo"),
  };
  if (!ui.dialog) return { abrir() {} };

  let filas = [];
  let valoresCargados = false;

  function mostrarAviso(texto, tipo = "error") {
    ui.aviso.textContent = texto;
    ui.aviso.className = `form-notice ${tipo}`;
    ui.aviso.hidden = !texto;
  }

  function reiniciar() {
    filas = [];
    ui.input.value = "";
    ui.nombreArchivo.textContent = "Selecciona tu archivo .csv";
    ui.errores.replaceChildren();
    ui.errores.hidden = true;
    ui.previa.replaceChildren();
    ui.previa.hidden = true;
    mostrarAviso("");
    ui.btnConfirmar.disabled = true;
    ui.btnConfirmar.hidden = false;
    ui.btnCancelar.textContent = "Cancelar";
  }

  function pintarErrores(lista) {
    ui.previa.hidden = true;
    const titulo = crear(
      "p",
      lista.length === 1
        ? "Corrige este error y vuelve a subir el archivo:"
        : `Corrige estos ${lista.length} errores y vuelve a subir el archivo:`,
      "lote-errores-titulo",
    );
    const ul = crear("ul");
    for (const e of lista) {
      ul.append(
        crear("li", typeof e === "string" ? e : `Fila ${e.fila} · ${e.campo}: ${e.mensaje}`),
      );
    }
    ui.errores.replaceChildren(titulo, ul);
    ui.errores.hidden = false;
  }

  function pintarPrevia(lista) {
    const tabla = crear("table", undefined, "lote-tabla");
    const encabezado = crear("tr");
    for (const c of ["Fila", ...COLUMNAS_PREVIA]) encabezado.append(crear("th", c));
    const thead = crear("thead");
    thead.append(encabezado);

    const tbody = crear("tbody");
    for (const fila of lista) {
      const tr = crear("tr");
      tr.append(crear("td", String(fila._linea)));
      for (const c of COLUMNAS_PREVIA) tr.append(crear("td", fila[c] || "—"));
      tbody.append(tr);
    }
    tabla.append(thead, tbody);

    ui.errores.hidden = true;
    ui.previa.replaceChildren(
      crear("p", `${lista.length} perros listos para registrar (sin foto).`, "lote-resumen"),
      tabla,
    );
    ui.previa.hidden = false;
  }

  // Lista de valores válidos actual (razas, tamaños, características de la BD).
  async function cargarValores() {
    if (valoresCargados) return;
    try {
      const { razas, tamanos, caracteristicas } = await fetchRegisterData();
      const nombres = (grupo) => (grupo?.data ?? []).map((x) => x.nombre).join(", ");
      const dl = crear("dl");
      const filasValores = [
        ["nombre *", "texto, máx. 60"],
        ["sexo *", "Macho, Hembra"],
        ["raza *", nombres(razas)],
        ["tamano *", nombres(tamanos)],
        ["estado", "Disponible, En Tratamiento (vacío = Disponible)"],
        ["edad_aprox", "entero de 0 a 30"],
        ["tamano_medida", "cm, de 0 a 200"],
        ["esterilizado / vacunado", "si, no (vacío = no)"],
        ["descripcion / cuidado_especial", "texto, máx. 1000 / 500"],
        ["caracteristicas", `${nombres(caracteristicas)} (varias separadas con |)`],
      ];
      for (const [campo, valor] of filasValores) dl.append(crear("dt", campo), crear("dd", valor));
      ui.valores.replaceChildren(dl);
      valoresCargados = true;
    } catch {
      ui.valores.textContent = "No se pudieron cargar los valores válidos.";
    }
  }

  function descargarTemplate() {
    const blob = new Blob([generarTemplate()], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const enlace = crear("a");
    enlace.href = url;
    enlace.download = "template_carga_perros.csv";
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
  }

  async function alElegirArchivo() {
    const archivo = ui.input.files?.[0];
    reiniciar();
    if (!archivo) return;
    ui.nombreArchivo.textContent = archivo.name;

    if (!archivo.name.toLowerCase().endsWith(".csv")) {
      pintarErrores(["El archivo debe ser .csv (en Excel: Guardar como › CSV UTF-8)."]);
      return;
    }
    if (archivo.size > MAX_BYTES) {
      pintarErrores([`El archivo pesa más de ${MAX_BYTES / 1024} KB.`]);
      return;
    }

    const texto = await leerTextoArchivo(archivo);
    const { filas: leidas, errores } = convertirAFilas(leerCsv(texto));
    if (errores.length > 0) {
      pintarErrores(errores);
      return;
    }
    filas = leidas;
    pintarPrevia(filas);
    ui.btnConfirmar.disabled = false;
  }

  async function confirmar() {
    if (filas.length === 0) return;
    ui.btnConfirmar.disabled = true;
    ui.btnConfirmar.textContent = "Registrando...";
    mostrarAviso("");
    try {
      const respuesta = await cargarLotePerros(filas);
      filas = [];
      ui.previa.hidden = true;
      mostrarAviso(
        `${respuesta.message || "Perros registrados."} Recuerda agregar sus fotos con Editar en cada perro.`,
        "info",
      );
      ui.btnConfirmar.hidden = true;
      ui.btnCancelar.textContent = "Cerrar";
      onExito?.(respuesta);
    } catch (error) {
      const hayErroresDeDatos = Boolean(error.errores?.length);
      if (hayErroresDeDatos) {
        filas = [];
        pintarErrores(error.errores);
      }
      mostrarAviso(error.message || "No se pudo registrar el lote.");
      ui.btnConfirmar.disabled = hayErroresDeDatos; // si fue error de red, se puede reintentar
    } finally {
      ui.btnConfirmar.textContent = "Registrar perros";
    }
  }

  ui.btnTemplate.addEventListener("click", descargarTemplate);
  ui.input.addEventListener("change", alElegirArchivo);
  ui.btnConfirmar.addEventListener("click", confirmar);
  ui.btnCancelar.addEventListener("click", () => ui.dialog.close());

  return {
    abrir() {
      reiniciar();
      ui.dialog.showModal();
      cargarValores();
    },
  };
}
