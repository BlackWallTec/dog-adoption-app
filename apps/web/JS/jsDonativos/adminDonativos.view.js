import {
  aprobarDonativoPendiente,
  obtenerDonativosPendientes,
  rechazarDonativoPendiente,
} from "./adminDonativos.js";
import { obtenerMensajeListaVacia, prepararFilaDonativo } from "./adminDonativos.utils.js";

const tablaBody = document.getElementById("tabla-donativos-body");
const counterSubtitle = document.getElementById("donativos-counter-subtitle");
const paginationInfo = document.getElementById("pagination-info");
const actionMessage = document.getElementById("donativos-action-message");
const aprobacionDialogo = document.getElementById("aprobacion-dialogo");
const aprobacionFormulario = document.getElementById("aprobacion-formulario");
const aprobacionError = document.getElementById("aprobacion-error");
const aprobacionCancelar = document.getElementById("aprobacion-cancelar");
const aprobacionConfirmar = document.getElementById("aprobacion-confirmar");
const rechazoDialogo = document.getElementById("rechazo-dialogo");
const rechazoFormulario = document.getElementById("rechazo-formulario");
const rechazoMotivo = document.getElementById("rechazo-motivo");
const rechazoError = document.getElementById("rechazo-error");
const rechazoCancelar = document.getElementById("rechazo-cancelar");
const rechazoConfirmar = document.getElementById("rechazo-confirmar");
let donativoARechazar = null;
let rechazoEnCurso = false;
let donativoAAprobar = null;
let aprobacionEnCurso = false;

function actualizarContador(total) {
  const mensaje = `Mostrando ${total} donativos pendientes`;

  if (counterSubtitle) {
    counterSubtitle.textContent = mensaje;
  }
  if (paginationInfo) {
    paginationInfo.textContent = mensaje;
  }
}

function mostrarMensaje(mensaje) {
  if (!tablaBody) return;

  tablaBody.replaceChildren();

  const fila = document.createElement("tr");
  const celda = document.createElement("td");
  celda.colSpan = 6;
  celda.textContent = mensaje;
  fila.append(celda);
  tablaBody.append(fila);
}

function renderizarTabla(donativos) {
  if (!tablaBody) return;

  tablaBody.replaceChildren();

  const mensajeListaVacia = obtenerMensajeListaVacia(donativos);
  if (mensajeListaVacia) {
    mostrarMensaje(mensajeListaVacia);
    return;
  }

  for (const donativo of donativos) {
    const fila = document.createElement("tr");
    const valores = prepararFilaDonativo(donativo);

    for (const valor of valores.slice(0, 4)) {
      const celda = document.createElement("td");
      celda.textContent = String(valor);
      fila.append(celda);
    }

    const celdaEstado = document.createElement("td");
    const etiqueta = document.createElement("span");
    etiqueta.className = "badge-estado badge-pendiente";
    etiqueta.textContent = valores[4];
    celdaEstado.append(etiqueta);
    fila.append(celdaEstado);

    const celdaAccion = document.createElement("td");
    const botonAprobar = document.createElement("button");
    botonAprobar.className = "donativo-accion donativo-aprobar";
    botonAprobar.type = "button";
    botonAprobar.dataset.aprobarDonativo = String(donativo.id);
    const iconoAprobar = document.createElement("span");
    iconoAprobar.className = "material-symbols-rounded";
    iconoAprobar.setAttribute("aria-hidden", "true");
    iconoAprobar.textContent = "check_circle";
    botonAprobar.append(iconoAprobar, "Aprobar");
    const botonRechazar = document.createElement("button");
    botonRechazar.className = "donativo-accion donativo-rechazar";
    botonRechazar.type = "button";
    botonRechazar.dataset.rechazarDonativo = String(donativo.id);
    const iconoRechazar = document.createElement("span");
    iconoRechazar.className = "material-symbols-rounded";
    iconoRechazar.setAttribute("aria-hidden", "true");
    iconoRechazar.textContent = "cancel";
    botonRechazar.append(iconoRechazar, "Rechazar");
    celdaAccion.className = "donativo-acciones";
    celdaAccion.append(botonAprobar, botonRechazar);
    fila.append(celdaAccion);

    tablaBody.append(fila);
  }
}

function mostrarMensajeAccion(mensaje, esError = false) {
  if (!actionMessage) return;
  actionMessage.textContent = mensaje;
  actionMessage.dataset.error = String(esError);
  actionMessage.hidden = false;
}

async function cargarDonativos() {
  mostrarMensaje("Cargando donativos pendientes...");

  try {
    const donativos = await obtenerDonativosPendientes();
    renderizarTabla(donativos);
    actualizarContador(donativos.length);
  } catch (error) {
    console.error("Error al cargar los donativos:", error);

    if (error.message === "NO_AUTENTICADO") {
      mostrarMensaje("Necesitas una sesión administrativa para consultar los donativos.");
    } else if (error.message === "SIN_PERMISOS") {
      mostrarMensaje("Tu cuenta no tiene permisos para consultar los donativos.");
    } else {
      mostrarMensaje("No fue posible cargar los donativos pendientes.");
    }

    if (counterSubtitle) {
      counterSubtitle.textContent = "No se pudieron cargar los donativos.";
    }
    if (paginationInfo) {
      paginationInfo.textContent = "Error al cargar los donativos";
    }
  }
}

tablaBody?.addEventListener("click", (evento) => {
  const boton = evento.target.closest("[data-aprobar-donativo], [data-rechazar-donativo]");
  if (!boton || boton.disabled) return;

  if (boton.dataset.rechazarDonativo !== undefined) {
    donativoARechazar = boton.dataset.rechazarDonativo;
    rechazoFormulario.reset();
    rechazoError.hidden = true;
    rechazoMotivo.removeAttribute("aria-invalid");
    rechazoDialogo.showModal();
    rechazoMotivo.focus();
    return;
  }

  donativoAAprobar = boton.dataset.aprobarDonativo;
  aprobacionError.hidden = true;
  aprobacionDialogo.showModal();
  aprobacionCancelar.focus();
});

aprobacionCancelar?.addEventListener("click", () => aprobacionDialogo.close());
aprobacionDialogo?.addEventListener("cancel", (evento) => {
  if (aprobacionEnCurso) evento.preventDefault();
});
aprobacionDialogo?.addEventListener("close", () => {
  donativoAAprobar = null;
});

aprobacionFormulario?.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (aprobacionEnCurso || !donativoAAprobar) return;

  aprobacionError.hidden = true;
  aprobacionEnCurso = true;
  aprobacionCancelar.disabled = true;
  aprobacionConfirmar.disabled = true;
  aprobacionConfirmar.textContent = "Guardando...";
  try {
    await aprobarDonativoPendiente(donativoAAprobar);
    aprobacionDialogo.close();
    mostrarMensajeAccion("Donativo aprobado y marcado como Validado.");
    await cargarDonativos();
  } catch (error) {
    if (error.message === "NO_AUTENTICADO") {
      aprobacionError.textContent = "Tu sesión administrativa expiró. Inicia sesión nuevamente.";
    } else if (error.message === "SIN_PERMISOS") {
      aprobacionError.textContent = "Tu cuenta no tiene permisos para gestionar donativos.";
    } else {
      aprobacionError.textContent = error.message || "No fue posible aprobar el donativo.";
    }
    aprobacionError.hidden = false;
  } finally {
    aprobacionEnCurso = false;
    aprobacionCancelar.disabled = false;
    aprobacionConfirmar.disabled = false;
    aprobacionConfirmar.textContent = "Aprobar donativo";
  }
});

rechazoCancelar?.addEventListener("click", () => rechazoDialogo.close());
rechazoDialogo?.addEventListener("cancel", (evento) => {
  if (rechazoEnCurso) evento.preventDefault();
});
rechazoDialogo?.addEventListener("close", () => {
  donativoARechazar = null;
});

rechazoFormulario?.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (rechazoEnCurso || !donativoARechazar) return;

  const motivo = rechazoMotivo.value.trim();
  if (!motivo || motivo.length > 1000) {
    rechazoError.textContent = "Escribe un motivo de rechazo de hasta 1000 caracteres.";
    rechazoError.hidden = false;
    rechazoMotivo.setAttribute("aria-invalid", "true");
    rechazoMotivo.focus();
    return;
  }

  rechazoError.hidden = true;
  rechazoMotivo.removeAttribute("aria-invalid");
  rechazoEnCurso = true;
  rechazoMotivo.disabled = true;
  rechazoCancelar.disabled = true;
  rechazoConfirmar.disabled = true;
  rechazoConfirmar.textContent = "Guardando...";

  try {
    await rechazarDonativoPendiente(donativoARechazar, motivo);
    rechazoDialogo.close();
    mostrarMensajeAccion("Donativo rechazado y motivo guardado.");
    await cargarDonativos();
  } catch (error) {
    if (error.message === "NO_AUTENTICADO") {
      rechazoError.textContent = "Tu sesión administrativa expiró. Inicia sesión nuevamente.";
    } else if (error.message === "SIN_PERMISOS") {
      rechazoError.textContent = "Tu cuenta no tiene permisos para gestionar donativos.";
    } else {
      rechazoError.textContent = error.message || "No fue posible rechazar el donativo.";
    }
    rechazoError.hidden = false;
  } finally {
    rechazoEnCurso = false;
    rechazoMotivo.disabled = false;
    rechazoCancelar.disabled = false;
    rechazoConfirmar.disabled = false;
    rechazoConfirmar.textContent = "Rechazar donativo";
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const topbar = document.querySelector("admin-topbar");
  const titulo = topbar?.querySelector(".topbar-title");

  if (titulo) {
    titulo.textContent = "Donativos";
  }

  void cargarDonativos();
});
