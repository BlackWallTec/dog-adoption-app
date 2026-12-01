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
    botonAprobar.className = "donativo-aprobar";
    botonAprobar.type = "button";
    botonAprobar.dataset.aprobarDonativo = String(donativo.id);
    botonAprobar.textContent = "Aprobar";
    const botonRechazar = document.createElement("button");
    botonRechazar.className = "donativo-rechazar";
    botonRechazar.type = "button";
    botonRechazar.dataset.rechazarDonativo = String(donativo.id);
    botonRechazar.textContent = "Rechazar";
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

tablaBody?.addEventListener("click", async (evento) => {
  const boton = evento.target.closest("[data-aprobar-donativo], [data-rechazar-donativo]");
  if (!boton || boton.disabled) return;

  const esRechazo = boton.dataset.rechazarDonativo !== undefined;
  const idDonativo = esRechazo ? boton.dataset.rechazarDonativo : boton.dataset.aprobarDonativo;
  let motivo;
  if (esRechazo) {
    motivo = window.prompt("Escribe el motivo del rechazo (máximo 1000 caracteres):");
    if (motivo === null) return;
    motivo = motivo.trim();
    if (!motivo || motivo.length > 1000) {
      mostrarMensajeAccion("Escribe un motivo de rechazo de hasta 1000 caracteres.", true);
      return;
    }
  } else if (!window.confirm("¿Aprobar este donativo? Su estado cambiará a «Validado».")) {
    return;
  }

  const botones = boton.parentElement.querySelectorAll("button");
  botones.forEach((elemento) => {
    elemento.disabled = true;
  });
  try {
    if (esRechazo) {
      await rechazarDonativoPendiente(idDonativo, motivo);
      mostrarMensajeAccion("Donativo rechazado y motivo guardado.");
    } else {
      await aprobarDonativoPendiente(idDonativo);
      mostrarMensajeAccion("Donativo aprobado y marcado como Validado.");
    }
    await cargarDonativos();
  } catch (error) {
    if (error.message === "NO_AUTENTICADO") {
      mostrarMensajeAccion("Tu sesión administrativa expiró. Inicia sesión nuevamente.", true);
    } else if (error.message === "SIN_PERMISOS") {
      mostrarMensajeAccion("Tu cuenta no tiene permisos para gestionar donativos.", true);
    } else {
      mostrarMensajeAccion(error.message || "No fue posible actualizar el donativo.", true);
    }
    botones.forEach((elemento) => {
      elemento.disabled = false;
    });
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
