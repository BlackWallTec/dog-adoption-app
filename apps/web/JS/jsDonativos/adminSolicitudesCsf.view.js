import {
  cargarArchivosCsfYEnviarCorreo,
  obtenerDetalleSolicitudCfdi,
  obtenerSolicitudesCfdiPendientes,
  reintentarEnvioCsf,
} from "./adminSolicitudesCsf.js";

const cuerpoTabla = document.getElementById("solicitudes-cfdi-body");
const contador = document.getElementById("solicitudes-cfdi-contador");
const dialogo = document.getElementById("solicitud-cfdi-detalle");
const avisoDetalle = document.getElementById("solicitud-cfdi-aviso");
const inputPdf = document.getElementById("cfdi-pdf");
const inputXml = document.getElementById("cfdi-xml");
const etiquetaPdf = inputPdf?.closest("label");
const etiquetaXml = inputXml?.closest("label");
const mensajeCarga = document.getElementById("cfdi-carga-mensaje");
const botonEnviarCorreo = document.getElementById("cfdi-enviar-correo");
const botonReemplazar = document.getElementById("cfdi-reemplazar-archivos");
const seccionCarga = document.getElementById("cfdi-upload-section");
let solicitudActualId = null;

function formatearFecha(fecha) {
  if (!fecha) return "Sin fecha";
  const fechaValida = new Date(fecha);
  if (Number.isNaN(fechaValida.getTime())) return "Sin fecha";
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(fechaValida);
}

function mostrarMensaje(mensaje) {
  if (!cuerpoTabla) return;
  cuerpoTabla.replaceChildren();
  const fila = document.createElement("tr");
  const celda = document.createElement("td");
  celda.colSpan = 7;
  celda.textContent = mensaje;
  fila.append(celda);
  cuerpoTabla.append(fila);
}

function crearCelda(valor) {
  const celda = document.createElement("td");
  celda.textContent = valor;
  return celda;
}

function renderizarSolicitudes(solicitudes) {
  if (!cuerpoTabla) return;
  cuerpoTabla.replaceChildren();

  if (solicitudes.length === 0) {
    mostrarMensaje("No hay solicitudes de comprobante deducible pendientes.");
    return;
  }

  for (const solicitud of solicitudes) {
    const fila = document.createElement("tr");
    fila.append(
      crearCelda(String(solicitud.id_solicitud_cfdi)),
      crearCelda(String(solicitud.id_donativo ?? "—")),
      crearCelda(solicitud.donante || "Sin nombre"),
      crearCelda(formatearFecha(solicitud.fecha_solicitud)),
    );

    const celdaEstado = document.createElement("td");
    const estado = document.createElement("span");
    estado.className = "qa-badge qa-badge--warning";
    estado.textContent = solicitud.estado || "Sin estado";
    celdaEstado.append(estado);
    fila.append(celdaEstado);

    const celdaRevision = document.createElement("td");
    const revision = document.createElement("span");
    revision.className = solicitud.requiere_revision
      ? "qa-badge qa-badge--warning"
      : "qa-badge qa-badge--success";
    revision.textContent = solicitud.requiere_revision ? "Requiere revisión" : "Sin alertas";
    celdaRevision.append(revision);
    fila.append(celdaRevision);

    const celdaAccion = document.createElement("td");
    const boton = document.createElement("button");
    boton.className = "donativo-accion";
    boton.type = "button";
    boton.dataset.solicitudId = String(solicitud.id_solicitud_cfdi);
    const icono = document.createElement("span");
    icono.className = "material-symbols-rounded";
    icono.setAttribute("aria-hidden", "true");
    icono.textContent = "visibility";
    boton.append(icono, "Ver datos fiscales");
    celdaAccion.append(boton);
    fila.append(celdaAccion);

    cuerpoTabla.append(fila);
  }
}

function actualizarDetalle(detalle) {
  const setText = (id, value) => {
    const elemento = document.getElementById(id);
    if (elemento) elemento.textContent = value || "No disponible";
  };
  const donativo = detalle.donativo;
  const fiscal = detalle.datos_fiscales;
  solicitudActualId = detalle.id_solicitud_cfdi;

  setText("solicitud-cfdi-detalle-estado", `Estado: ${detalle.estado}`);
  setText("detalle-cfdi-donante", donativo?.donante);
  setText("detalle-cfdi-donativo", donativo?.id_donativo ? String(donativo.id_donativo) : null);
  setText(
    "detalle-cfdi-monto",
    donativo?.monto === null || donativo?.monto === undefined
      ? null
      : new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(
          donativo.monto,
        ),
  );
  setText("detalle-cfdi-fecha-donativo", formatearFecha(donativo?.fecha));
  setText("detalle-cfdi-estado-donativo", donativo?.estado);
  setText("detalle-cfdi-rfc", fiscal?.rfc);
  setText("detalle-cfdi-razon-social", fiscal?.razon_social);
  setText("detalle-cfdi-regimen", fiscal?.regimen_fiscal);
  setText("detalle-cfdi-codigo-postal", fiscal?.codigo_postal);
  setText("detalle-cfdi-correo", fiscal?.correo);

  if (avisoDetalle) {
    avisoDetalle.hidden = detalle.listo_para_emitir === true;
    avisoDetalle.textContent = detalle.listo_para_emitir
      ? ""
      : `Requiere revisión: ${(detalle.motivos_revision ?? []).join(" ") || "la información está incompleta."}`;
  }

  const enlaceConstancia = document.getElementById("detalle-cfdi-constancia");
  const constanciaFaltante = document.getElementById("detalle-cfdi-constancia-faltante");
  const urlConstancia = fiscal?.constancia_url;
  if (enlaceConstancia && constanciaFaltante) {
    enlaceConstancia.hidden = !urlConstancia;
    constanciaFaltante.hidden = Boolean(urlConstancia);
    if (urlConstancia) enlaceConstancia.href = urlConstancia;
    else enlaceConstancia.removeAttribute("href");
  }

  if (inputPdf) inputPdf.value = "";
  if (inputXml) inputXml.value = "";
  const archivosCargados = detalle.cfdi?.archivos_cargados === true;
  const puedeReintentar =
    archivosCargados &&
    ["Error", "Pendiente de envío"].includes(detalle.cfdi?.correo_estado) &&
    detalle.listo_para_emitir;
  const puedeReemplazar = puedeReintentar && detalle.cfdi?.correo_estado === "Error";
  if (seccionCarga) {
    seccionCarga.hidden =
      detalle.listo_para_emitir !== true || (archivosCargados && !puedeReintentar);
  }
  if (etiquetaPdf) etiquetaPdf.hidden = puedeReintentar;
  if (etiquetaXml) etiquetaXml.hidden = puedeReintentar;
  if (botonReemplazar) {
    botonReemplazar.hidden = !puedeReemplazar;
    botonReemplazar.textContent = "Cambiar PDF y XML";
  }
  if (botonEnviarCorreo) {
    botonEnviarCorreo.dataset.reintentar = String(puedeReintentar);
    botonEnviarCorreo.dataset.reemplazar = "false";
    botonEnviarCorreo.textContent = puedeReintentar
      ? "Reintentar envío por correo"
      : "Enviar por correo";
  }
  if (puedeReintentar && mensajeCarga) {
    mensajeCarga.textContent =
      detalle.cfdi.correo_error || "Los archivos están guardados; puedes reintentar el correo.";
    mensajeCarga.dataset.error = "true";
  }
  actualizarEstadoAdjuntos();
}

function actualizarEstadoAdjuntos() {
  if (botonEnviarCorreo?.dataset.reintentar === "true") {
    botonEnviarCorreo.hidden = false;
    botonEnviarCorreo.disabled = false;
    return;
  }

  const adjuntosListos = Boolean(inputPdf?.files?.length && inputXml?.files?.length);
  if (botonEnviarCorreo) {
    botonEnviarCorreo.hidden = !adjuntosListos;
    botonEnviarCorreo.disabled = !adjuntosListos;
  }
  if (mensajeCarga) {
    mensajeCarga.textContent = adjuntosListos
      ? "Archivos adjuntos. Al enviar, se guardarán y enviarán al correo registrado."
      : "Adjunta el PDF y el XML del comprobante para habilitar el envío.";
    mensajeCarga.dataset.error = "";
  }
}

for (const input of [inputPdf, inputXml]) {
  input?.addEventListener("change", actualizarEstadoAdjuntos);
}

function mostrarError(error) {
  if (error.message === "NO_AUTENTICADO") {
    return "Tu sesión administrativa expiró. Inicia sesión para consultar las solicitudes.";
  }
  if (error.message === "SIN_PERMISOS") {
    return "Tu cuenta no tiene permisos para consultar solicitudes de comprobante deducible.";
  }
  return "No fue posible cargar las solicitudes. Intenta actualizar la página.";
}

function activarReintento(mensaje) {
  if (inputPdf) inputPdf.value = "";
  if (inputXml) inputXml.value = "";
  if (etiquetaPdf) etiquetaPdf.hidden = true;
  if (etiquetaXml) etiquetaXml.hidden = true;
  if (botonEnviarCorreo) {
    botonEnviarCorreo.dataset.reintentar = "true";
    botonEnviarCorreo.dataset.reemplazar = "false";
    botonEnviarCorreo.textContent = "Reintentar envío por correo";
    botonEnviarCorreo.hidden = false;
    botonEnviarCorreo.disabled = false;
  }
  if (botonReemplazar) {
    botonReemplazar.hidden = false;
    botonReemplazar.disabled = false;
    botonReemplazar.textContent = "Cambiar PDF y XML";
  }
  if (mensajeCarga) {
    mensajeCarga.textContent = mensaje;
    mensajeCarga.dataset.error = "true";
  }
}

botonReemplazar?.addEventListener("click", () => {
  if (botonEnviarCorreo?.dataset.reemplazar === "true") {
    activarReintento("Se conservan los archivos guardados. Puedes reintentar el correo.");
    return;
  }
  botonReemplazar.textContent = "Usar archivos guardados";
  if (etiquetaPdf) etiquetaPdf.hidden = false;
  if (etiquetaXml) etiquetaXml.hidden = false;
  if (botonEnviarCorreo) {
    botonEnviarCorreo.dataset.reintentar = "false";
    botonEnviarCorreo.dataset.reemplazar = "true";
    botonEnviarCorreo.textContent = "Reemplazar y enviar por correo";
  }
  actualizarEstadoAdjuntos();
  if (mensajeCarga) {
    mensajeCarga.textContent =
      "Selecciona un nuevo PDF y XML. Al enviar, reemplazarán los archivos guardados.";
  }
});

function mostrarErrorEnvio(error) {
  if (error.message === "NO_AUTENTICADO") {
    return "Tu sesión administrativa expiró. Inicia sesión para enviar el comprobante.";
  }
  if (error.message === "SIN_PERMISOS") {
    return "Tu cuenta no tiene permisos para enviar el comprobante.";
  }
  return error.message || "No fue posible enviar el comprobante. Intenta nuevamente.";
}

async function cargarSolicitudes() {
  if (!cuerpoTabla) return;
  mostrarMensaje("Cargando solicitudes de comprobante deducible...");
  if (contador) contador.textContent = "Cargando solicitudes...";

  try {
    const solicitudes = await obtenerSolicitudesCfdiPendientes();
    renderizarSolicitudes(solicitudes);
    if (contador) {
      contador.textContent = `${solicitudes.length} solicitud${solicitudes.length === 1 ? "" : "es"} pendiente${solicitudes.length === 1 ? "" : "s"}`;
    }
  } catch (error) {
    console.error("Error al cargar solicitudes CFDI:", error);
    mostrarMensaje(mostrarError(error));
    if (contador) contador.textContent = "No se pudieron cargar las solicitudes.";
  }
}

botonEnviarCorreo?.addEventListener("click", async () => {
  if (!solicitudActualId) return;

  const esReintento = botonEnviarCorreo.dataset.reintentar === "true";
  const esReemplazo = botonEnviarCorreo.dataset.reemplazar === "true";
  const pdf = inputPdf?.files?.[0];
  const xml = inputXml?.files?.[0];
  if (!esReintento && (!pdf || !xml)) {
    actualizarEstadoAdjuntos();
    return;
  }

  botonEnviarCorreo.disabled = true;
  if (botonReemplazar) botonReemplazar.disabled = true;
  if (inputPdf) inputPdf.disabled = true;
  if (inputXml) inputXml.disabled = true;
  botonEnviarCorreo.textContent = esReintento ? "Reintentando..." : "Enviando...";
  if (mensajeCarga) {
    mensajeCarga.textContent = "Guardando los archivos y enviando el correo...";
    mensajeCarga.dataset.error = "";
  }

  try {
    const resultado = esReintento
      ? await reintentarEnvioCsf(solicitudActualId)
      : await cargarArchivosCsfYEnviarCorreo(solicitudActualId, pdf, xml, esReemplazo);

    if (resultado.correo.estado === "Enviado") {
      botonEnviarCorreo.hidden = true;
      if (botonReemplazar) botonReemplazar.hidden = true;
      if (seccionCarga) seccionCarga.hidden = true;
      if (mensajeCarga) {
        mensajeCarga.textContent =
          "La confirmación y los archivos PDF y XML del comprobante se enviaron al correo registrado.";
        mensajeCarga.dataset.error = "";
      }
      const estado = document.getElementById("solicitud-cfdi-detalle-estado");
      if (estado) estado.textContent = "Estado: Atendida";
      await cargarSolicitudes();
      return;
    }

    activarReintento(
      resultado.correo.mensaje ||
        "No se pudo enviar el correo. Los archivos están guardados; puedes reintentar.",
    );
  } catch (error) {
    console.error("Error al enviar el comprobante por correo:", error);
    if (esReintento) {
      botonEnviarCorreo.textContent = "Reintentar envío por correo";
      botonEnviarCorreo.disabled = false;
    } else {
      botonEnviarCorreo.textContent = esReemplazo
        ? "Reemplazar y enviar por correo"
        : "Enviar por correo";
      botonEnviarCorreo.disabled = !(inputPdf?.files?.length && inputXml?.files?.length);
    }
    if (mensajeCarga) {
      mensajeCarga.textContent = esReemplazo
        ? `${mostrarErrorEnvio(error)} Actualiza la solicitud para comprobar qué archivos quedaron guardados.`
        : mostrarErrorEnvio(error);
      mensajeCarga.dataset.error = "true";
    }
  } finally {
    if (inputPdf) inputPdf.disabled = false;
    if (inputXml) inputXml.disabled = false;
    if (botonReemplazar) botonReemplazar.disabled = false;
  }
});

cuerpoTabla?.addEventListener("click", async (evento) => {
  const boton = evento.target.closest("[data-solicitud-id]");
  if (!boton) return;

  boton.disabled = true;
  try {
    const detalle = await obtenerDetalleSolicitudCfdi(boton.dataset.solicitudId);
    actualizarDetalle(detalle);
    dialogo?.showModal();
  } catch (error) {
    console.error("Error al cargar detalle de solicitud CFDI:", error);
    window.alert(mostrarError(error));
  } finally {
    boton.disabled = false;
  }
});

document.getElementById("solicitudes-cfdi-recargar")?.addEventListener("click", () => {
  void cargarSolicitudes();
});

document.getElementById("solicitud-cfdi-cerrar")?.addEventListener("click", () => {
  dialogo?.close();
});

document.getElementById("solicitud-cfdi-cerrar-pie")?.addEventListener("click", () => {
  dialogo?.close();
});

document.addEventListener("DOMContentLoaded", () => {
  const titulo = document.querySelector("admin-topbar .topbar-title");
  if (titulo) titulo.textContent = "Comprobantes deducibles";
});

void cargarSolicitudes();
