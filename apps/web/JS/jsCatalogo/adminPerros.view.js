// Carga de modales de manera dinámica en el DOM
import { loadModal } from "../utils/modalLoader.js";
import { initFeedbackModal, mostrarErrorFeedback } from "../utils/feedbackHelper.js";
import { ilustracionHTML } from "../utils/ilustraciones.js";
import { initDogRegisterModal } from "./ModalsJS/registerModal.controller.js";
import { initDogSummaryModal } from "./ModalsJS/summaryModal.controller.js";
import { abrirEdicion } from "./adminPerros.edit.js";
import { descargarPoster } from "./adminPerros.poster.js";
import {
  crearWidgetAlmacenamiento,
  inicializarWidgetAlmacenamiento,
} from "./almacenamientoWidget.js";
import { initCargaLote } from "./adminPerros.lote.js";
import { escaparHtml } from "./perroForm.js";
import * as apiService from "./ModalsJS/Api.service.js";
import {
  FOTO_RESPALDO,
  NO_ESPECIFICADO,
  listadoDeRespuesta,
  marcadoErrorListado,
  textoContador,
  textoDato,
  textoEdad,
  textoPaginacion,
  urlFoto,
} from "./adminPerros.fila.js";

// referencias globales de modulo
let feedback = null;
let refrescarAlmacenamiento = async () => {};

document.addEventListener("DOMContentLoaded", async () => {
  const hostAlmacenamiento = document.getElementById("almacenamiento-widget-host");
  const widgetAlmacenamiento = crearWidgetAlmacenamiento({
    id: "almacenamiento-widget",
    variante: "catalogo",
  });
  hostAlmacenamiento?.append(widgetAlmacenamiento);
  refrescarAlmacenamiento = inicializarWidgetAlmacenamiento(widgetAlmacenamiento);
  void refrescarAlmacenamiento();

  // 1. Cargar los modales de manera dinámica
  await Promise.all([
    loadModal("/HTML/htmlCatalogo/registerDogModal.html", "#modal-container1"),
    loadModal("/HTML/htmlCatalogo/dogSummaryModal.html", "#modal-container2"),
    loadModal("/HTML/htmlCatalogo/confirmationModal.html", "#modal-container3"),
  ]);

  //2. Inicializar controladores de modales
  let registerModalController = null;
  let summaryModalController = null;
  feedback = initFeedbackModal();

  // 1. Inicializamos el Modal de Resumen
  summaryModalController = initDogSummaryModal({
    // SIGNAL: Cuando el usuario le da a "Atrás" en el Resumen:
    onBack: () => {
      registerModalController.open(); // Reabrimos el formulario intacto
    },
    // SIGNAL: Cuando se guardó con éxito:
    onSuccess: (datosPerro) => {
      // Limpiamos el formulario de registro y refrescamos la tabla
      registerModalController.close();
      registerModalController.reset();
      feedback.showSuccess(datosPerro?.nombre);
      cargarPerros();
      void refrescarAlmacenamiento();
    },
    // SIGNAL: El backend rechazó el registro o ocurrió un error al guardar:
    onError: (error, datosPerro) => {
      mostrarErrorFeedback(error, `Error al tratar de registrar a ${datosPerro?.nombre}`);
    },
  });

  // 2. Inicializamos el Modal de Registro
  registerModalController = initDogRegisterModal({
    // SIGNAL: Cuando le dan a "Continuar" en el Formulario:
    onContinue: (datosRecolectados) => {
      // Le pasamos los datos al Resumen y lo abrimos
      summaryModalController.openWithData(datosRecolectados);
    },
  });

  // 3. Botón "Registrar Perro" de la pantalla principal
  document.querySelector(".button-registrar")?.addEventListener("click", () => {
    registerModalController.open();
  });

  //4. Inicializar Bulking setup
  inicializarSeleccionLote();

  //5. M2.6: Carga por lote (CSV)
  const cargaLote = initCargaLote({ onExito: () => cargarPerros() });
  document.querySelector(".button-lote")?.addEventListener("click", () => cargaLote.abrir());
});

// Referencias a elementos del DOM
const tablaBody = document.getElementById("tabla-perros-body");
const counterSubtitle = document.getElementById("perros-counter-subtitle");
const paginationInfo = document.getElementById("pagination-info");

// Estado local de la vista
let catalogoPerros = [];

// Función para obtener la clase de badge según el estado
function obtenerClaseBadge(estado) {
  const normalizado = (estado || "").toLowerCase().trim();
  if (normalizado === "disponible") return "qa-badge--success";
  if (normalizado === "adoptado" || normalizado === "adoptada") return "qa-badge--success";
  if (normalizado === "en tratamiento") return "qa-badge--info";
  return "";
}

function mostrarCarga() {
  if (counterSubtitle) counterSubtitle.textContent = "Cargando perfiles registrados...";
  if (paginationInfo) paginationInfo.textContent = "Mostrando 0 de 0 perros";
  if (!tablaBody) return;
  tablaBody.innerHTML = `
        <tr>
            <td colspan="7" class="empty-cell">Cargando perfiles registrados...</td>
        </tr>
    `;
}

function mostrarErrorCarga() {
  catalogoPerros = [];
  if (counterSubtitle) counterSubtitle.textContent = "No se pudieron cargar los perros.";
  if (paginationInfo) paginationInfo.textContent = "Mostrando 0 de 0 perros";
  if (!tablaBody) return;
  tablaBody.innerHTML = `
        <tr>
            <td colspan="7">${marcadoErrorListado()}</td>
        </tr>
    `;
}

// Función para renderizar la tabla de perros
function renderizarTabla(perros) {
  if (!tablaBody) return;

  if (perros.length === 0) {
    tablaBody.innerHTML = `
           <tr>
                <td colspan="7" class="empty-cell">${ilustracionHTML("casita")}No se encontraron perros registrados.</td>
            </tr>
        `;
    return;
  }

  tablaBody.innerHTML = perros
    .map((perro) => {
      const fotoUrl = escaparHtml(urlFoto(perro));
      const raza = escaparHtml(textoDato(perro.raza));
      const edadTexto = escaparHtml(textoEdad(perro));
      const tamano = escaparHtml(textoDato(perro.tamano || perro.tamanio));
      const estadoVisible = textoDato(perro.estado);
      const estado = escaparHtml(estadoVisible);
      const badgeClase = obtenerClaseBadge(estadoVisible === NO_ESPECIFICADO ? "" : estadoVisible);
      const id = escaparHtml(perro.id ?? perro.id_perro ?? "");
      const nombre = escaparHtml(textoDato(perro.nombre));
      const desactivado = perro.activo === false;
      return `
      <tr data-id="${id}" class="${desactivado ? "fila-desactivada" : ""}">
        <td style="text-align: center;">
          <input type="checkbox" class="perro-select-checkbox" value="${id}">
        </td>
        <td>
          <img src="${fotoUrl}" alt="${nombre}" class="dog-photo" onerror="this.onerror=null; this.src='${FOTO_RESPALDO}'">
        </td>
        <td>
          <div class="dog-name-cell">
            <span class="dog-name">${nombre}</span>
            <span class="dog-meta">${raza}</span>
          </div>
        </td>
        <td>${edadTexto}</td>
        <td>${tamano}</td>
        <td>
          <span class="qa-badge ${badgeClase}">${estado}</span>
        </td>
        <td>
          <div class="actions-cell">
            <button type="button" class="action-btn action-edit" title="Editar">
              <span class="material-symbols-rounded">edit</span>
              Editar
            </button>
            <button type="button" class="action-btn action-poster" title="Descargar póster" aria-label="Descargar póster">
              <span class="material-symbols-rounded" aria-hidden="true">ios_share</span>
            </button>
            <button type="button" class="action-btn action-delete" title="Eliminar">
              <span class="material-symbols-rounded">delete</span>
              Eliminar
            </button>
          </div>
        </td>
      </tr>
    `;
    })
    .join("");
}

async function cargarPerros() {
  mostrarCarga();

  try {
    const respuesta = await fetch("/api/catalogo/admin/perros", {
      credentials: "same-origin",
    });

    if (respuesta.status === 401 || respuesta.status === 403) {
      window.location.assign("/HTML/htmlPerfiles/login.html");
      return;
    }

    const contentType = respuesta.headers.get("content-type") || "";
    if (!respuesta.ok || !contentType.includes("application/json")) {
      throw new Error(`La ruta /api/catalogo/admin/perros no devolvió JSON (${respuesta.status}).`);
    }

    const listado = listadoDeRespuesta(await respuesta.json());
    if (!listado) {
      throw new Error("La consulta de perros no devolvió un listado.");
    }

    catalogoPerros = listado;

    const total = catalogoPerros.length;
    if (counterSubtitle) counterSubtitle.textContent = textoContador(total);
    if (paginationInfo) paginationInfo.textContent = textoPaginacion(total);

    renderizarTabla(catalogoPerros);
  } catch (error) {
    console.error("Error al cargar los perros:", error);
    mostrarErrorCarga();
  }
}

tablaBody?.addEventListener("click", async (event) => {
  if (event.target.closest("#btn-reintentar-perros")) {
    void cargarPerros();
    return;
  }

  const boton = event.target.closest(".action-delete");
  if (!boton) return;

  const id = boton.closest("tr")?.dataset.id;
  if (!id) return;

  const perro = catalogoPerros.find((item) => String(item.id_perro ?? item.id) === id);
  const nombre = perro?.nombre || "este perro";

  if (!window.confirm(`¿Desactivar a ${nombre}? Dejará de aparecer en el catálogo.`)) {
    return;
  }

  boton.disabled = true;

  try {
    const respuesta = await fetch(`/api/catalogo/admin/perros/${id}/desactivar`, {
      method: "PATCH",
    });
    const data = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
      throw new Error(data.message || `No se pudo desactivar el perro (${respuesta.status}).`);
    }

    await Promise.all([cargarPerros(), refrescarAlmacenamiento()]);
  } catch (error) {
    console.error("Error al desactivar el perro:", error);
    window.alert(error instanceof Error ? error.message : "No se pudo desactivar el perro.");
    boton.disabled = false;
  }
});

// Carga inicial al montar la página
document.addEventListener("DOMContentLoaded", cargarPerros);

// HU19C: botón Editar de cada fila (delegación de eventos porque las filas se re-pintan)
tablaBody?.addEventListener("click", (evento) => {
  const boton = evento.target.closest(".action-edit");
  if (!boton) return;
  const id = boton.closest("tr")?.dataset.id;
  if (id) {
    abrirEdicion(id, () => {
      void cargarPerros();
      void refrescarAlmacenamiento();
    });
  }
});

// HU26: botón de póster de cada fila. Consulta la ficha en la API y descarga el JPG.
// Solo un póster a la vez: evita el doble clic aunque la tabla se vuelva a pintar.
let generandoPoster = false;
tablaBody?.addEventListener("click", async (evento) => {
  const boton = evento.target.closest(".action-poster");
  if (!boton || generandoPoster) return;
  const id = boton.closest("tr")?.dataset.id;
  if (!id) return;

  generandoPoster = true;
  boton.disabled = true;
  boton.setAttribute("aria-busy", "true");
  try {
    const respuesta = await fetch(`/api/catalogo/admin/perros/${encodeURIComponent(id)}`, {
      credentials: "same-origin",
    });
    const data = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
      throw Object.assign(
        new Error(
          data.message || data.error || `No se pudo consultar el perro (${respuesta.status}).`,
        ),
        { status: respuesta.status },
      );
    }
    await descargarPoster(data.data);
  } catch (error) {
    console.error("Error al generar el póster:", error);
    mostrarErrorFeedback(error, "No se pudo generar el póster");
  } finally {
    generandoPoster = false;
    boton.disabled = false;
    boton.removeAttribute("aria-busy");
  }
});

// ========== HU27 ========= //
// 1. Inicializador de eventos para selección masiva e individual
function inicializarSeleccionLote() {
  const selectAllHeader = document.getElementById("select-all-perros");
  const tablaBody = document.getElementById("tabla-perros-body");

  if (!tablaBody || !selectAllHeader) return;

  // Evento: Seleccionar/Desmarcar todos los checkboxes
  selectAllHeader.addEventListener("change", (e) => {
    const isChecked = e.target.checked;
    const checkboxes = tablaBody.querySelectorAll(".perro-select-checkbox");

    checkboxes.forEach((cb) => {
      cb.checked = isChecked;
      const row = cb.closest("tr");
      row.classList.toggle("selected-row", isChecked);
    });

    actualizarBarraFlotante();
  });

  // Evento delegado: Al marcar individualmente un checkbox en la tabla
  tablaBody.addEventListener("change", (e) => {
    if (e.target.classList.contains("perro-select-checkbox")) {
      const row = e.target.closest("tr");
      row.classList.toggle("selected-row", e.target.checked);

      // Desmarcar 'seleccionar todos' si alguno se desmarca individualmente
      const checkboxes = Array.from(tablaBody.querySelectorAll(".perro-select-checkbox"));
      const todosSeleccionados =
        checkboxes.length > 0 &&
        checkboxes.every((cb) => {
          cb.checked;
          actualizarBarraFlotante();
        });
      selectAllHeader.checked = todosSeleccionados;
    }
  });
}

/**
 * 2. Función helper para obtener los IDs seleccionados
 * @returns {Array<string>} Arreglo con los IDs de los perros marcados
 */
function obtenerIdsSeleccionados() {
  const checkboxesMarcados = document.querySelectorAll(".perro-select-checkbox:checked");
  return Array.from(checkboxesMarcados).map((cb) => cb.value);
}

// == Bulking mini-menu ==
const bulkBar = document.getElementById("bulk-actions-bar");
const bulkCounter = document.getElementById("bulk-counter-text");
const btnBulkDesactivar = document.getElementById("btn-bulk-desactivar");
const btnBulkActivar = document.getElementById("btn-bulk-activar");
const btnBulkDeselect = document.getElementById("btn-bulk-deselect");

function actualizarBarraFlotante() {
  const idsSeleccionados = obtenerIdsSeleccionados();
  const total = idsSeleccionados.length;
  console.log("IDs seleccionado: ", idsSeleccionados);

  if (total > 1) {
    bulkCounter.textContent = `${total} seleccionados`;
    bulkBar.classList.add("active");
  } else {
    bulkBar.classList.remove("active");
  }
}

// Event Listeners para botones de lote
btnBulkDesactivar.addEventListener("click", () => {
  const selectedIds = obtenerIdsSeleccionados();
  const action = false;
  //console.log("Ejecutar POST/PUT Desactivar Lote para IDs:", ids);
  showConfirmModal(
    "Desactivar Perros",
    `¿Estás seguro de que deseas desactivar a los <strong>${selectedIds.length} perros</strong> seleccionados?`,
    "Sí, desactivar",
    action, // Es acción destructiva (Rojo)
    async () => {
      // ====== Fetch bulk =====
      try {
        const response = await apiService.fetchBulkActivationToggle(selectedIds, action);

        console.log("Activación exitosa:", response);

        //Recargamos a los perros
        await Promise.all([cargarPerros(), refrescarAlmacenamiento()]);
        btnBulkDeselect.click();

        feedback.show({
          mode: "success",
          titleText: "Perros desactivados",
          messageText: `Se desactivaron ${selectedIds.length} perros correctamente.`,
          iconName: "check_circle",
          actionText: "Continuar",
        });
      } catch (error) {
        console.log("Error al hacer Bulk: ", error);
        feedback.show({
          mode: "error",
          titleText: "No se pudo completar la acción",
          messageText: error instanceof Error ? error.message : String(error),
          iconName: "error",
          actionText: "Cerrar",
        });
      }
    },
  );
});

btnBulkActivar.addEventListener("click", () => {
  const selectedIds = obtenerIdsSeleccionados();
  const action = true;
  //console.log("Ejecutar POST/PUT Activar Lote para IDs:", ids);
  showConfirmModal(
    "Activar Perros",
    `¿Deseas activar el perfil de los <strong>${selectedIds.length} perros</strong> seleccionados para que estén visibles?`,
    "Sí, activar",
    action, // Acción estándar (Verde/Azul)
    async () => {
      console.log("Hacer fetch POST/PUT a la API para activar:", selectedIds);
      try {
        //¡Esto es una llamada Async!
        const response = await apiService.fetchBulkActivationToggle(selectedIds, action);
        console.log("Activación exitosa:", response);
        //Llamar al modal de Success

        await Promise.all([cargarPerros(), refrescarAlmacenamiento()]);
        btnBulkDeselect.click();

        feedback.show({
          mode: "success",
          titleText: "Perros Activados",
          messageText: `Se activaron ${selectedIds.length} perros correctamente.`,
          iconName: "check_circle",
          actionText: "Continuar",
        });
      } catch (error) {
        console.log("Error al hacer Bulk: ", error);
        mostrarErrorFeedback(error, "No se pudo completar la acción");
      }
    },
  );
});

btnBulkDeselect.addEventListener("click", () => {
  const selectAllHeader = document.getElementById("select-all-perros");
  const checkboxes = document.querySelectorAll(".perro-select-checkbox");

  if (selectAllHeader) selectAllHeader.checked = false;
  checkboxes.forEach((cb) => {
    cb.checked = false;
    cb.closest("tr")?.classList.remove("selected-row");
  });

  actualizarBarraFlotante();
});

//=== Confirmation Ids =====
// Probar nueva forma de ids en lugar de const infinitos.
// Es como un nodo de Godot

function showConfirmModal(title, content, buttonText, isActivate = false, onConfirm = null) {
  const CONFIRM_MODAL_NODES = {
    overlay: document.getElementById("modalConfirmacionGlobal"),
    card: document.getElementById("confirmCard"),
    title: document.getElementById("confirmTitle"),
    message: document.getElementById("confirmMessage"),
    icon: document.getElementById("confirmIcon"),
    btnAccept: document.getElementById("btnConfirmAccept"),
    btnReject: document.getElementById("btnConfirmReject"),
    btnCloseTop: document.getElementById("btnConfirmCloseTop"),
  };

  console.log(`¡${title}!:${content}. --> ${buttonText}`);
  // 1. Inyectar valores al DOM
  CONFIRM_MODAL_NODES.title.textContent = title;
  CONFIRM_MODAL_NODES.message.innerHTML = content;
  CONFIRM_MODAL_NODES.btnAccept.textContent = buttonText;

  // 2. Alternar variante destructiva (Rojo para Desactivar) o estándar (Azul para Activar)
  if (!isActivate) {
    CONFIRM_MODAL_NODES.card.classList.add("confirm-danger");
    CONFIRM_MODAL_NODES.icon.textContent = "warning_amber";
  } else {
    CONFIRM_MODAL_NODES.card.classList.remove("confirm-danger");
    CONFIRM_MODAL_NODES.icon.textContent = "help_outline";
  }

  // 3. Handlers para cerrar y confirmar
  const close = () => {
    CONFIRM_MODAL_NODES.overlay.classList.remove("active");
    CONFIRM_MODAL_NODES.btnAccept.onclick = null;
    CONFIRM_MODAL_NODES.btnReject.onclick = null;
    CONFIRM_MODAL_NODES.btnCloseTop.onclick = null;
  };

  CONFIRM_MODAL_NODES.btnAccept.onclick = () => {
    close();
    if (typeof onConfirm === "function") onConfirm();
  };

  CONFIRM_MODAL_NODES.btnReject.onclick = close;
  CONFIRM_MODAL_NODES.btnCloseTop.onclick = close;

  // 4. Mostrar modal
  CONFIRM_MODAL_NODES.overlay.classList.add("active");
}

// ======== FIN DE HU27 ===== //
