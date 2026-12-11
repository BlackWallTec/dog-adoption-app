// summaryModalJS/summaryModal.controller.js
import * as apiService from "./Api.service.js";
import { mostrarErrorFeedback } from "../../utils/feedbackHelper.js";
import { escaparHtml } from "../perroForm.js";

export function initDogSummaryModal({ onBack, onSuccess, onError }) {
  // 1. Centralización de referencias DOM (Estilo @export)
  const ui = {
    modalOverlay: document.querySelector("#modalResumenPerro"),
    btnClose: document.querySelector("#btnCerrarResumen"),
    btnBack: document.querySelector("#back-2-register"),
    btnConfirm: document.querySelector("#btnConfirmarBD"),

    // Nodos de datos textuales
    name: document.querySelector("#resNombre"),
    breed: document.querySelector("#resRaza"),
    sex: document.querySelector("#resSexo"),
    age: document.querySelector("#resEdad"),
    size: document.querySelector("#resTamano"),
    status: document.querySelector("#resEstado"),
    description: document.querySelector("#resDescripcion"),

    // Nodos de Salud y Badges
    sterilized: document.querySelector("#resEsterilizado"),
    vaccinated: document.querySelector("#resVacunado"),
    characteristicsContainer: document.querySelector("#resCaracteristicas"),

    // Galería
    mainImage: document.querySelector("#resImagenPrincipal"),
    mainVideo: null,
    videoBadge: document.querySelector("#resVideoBadge"),
    thumbsContainer: document.querySelector("#resMiniaturas"),
    specialCareWrapper: document.querySelector("#resCuidadosWrapper"),
    specialCareText: document.querySelector("#resCuidadosEspeciales"),
  };

  const galleryMain = ui.mainImage?.closest(".gallery-main");
  if (galleryMain) {
    ui.mainVideo = document.createElement("video");
    ui.mainVideo.controls = true;
    ui.mainVideo.playsInline = true;
    ui.mainVideo.preload = "metadata";
    ui.mainVideo.style.cssText = "display:none;width:100%;height:100%;object-fit:contain;";
    galleryMain.append(ui.mainVideo);
  }

  let currentData = null;
  let idPerroTemporal = null;
  let archivosSubidos = new Map();
  let guardando = false;

  // 2. Control de visibilidad
  const open = () => ui.modalOverlay?.classList.add("active");
  const close = () => ui.modalOverlay?.classList.remove("active");

  // 3. Renderizador de datos (Poblado de UI)
  const populateSummary = (datos) => {
    console.groupCollapsed("[Resumen de perro] Datos recibidos para construir el resumen");
    console.log("Datos entrantes:", datos);
    console.table(
      Object.entries(datos ?? {}).map(([campo, valor]) => ({
        campo,
        valor: Array.isArray(valor) ? JSON.stringify(valor) : valor,
      })),
    );
    console.groupEnd();
    const archivosActuales = datos.archivos_multimedia ?? [];
    if (
      archivosSubidos.size > 0 &&
      !archivosActuales.some((archivo) => archivosSubidos.has(archivo))
    ) {
      archivosSubidos.clear();
      idPerroTemporal = null;
    }
    currentData = datos;
    idPerroTemporal ??= `registro-${Date.now()}`;

    // Datos generales
    if (ui.name) ui.name.textContent = datos.nombre || "Sin nombre";
    if (ui.breed) ui.breed.textContent = datos.razaTexto || datos.id_raza || "No especificada";
    if (ui.sex) ui.sex.textContent = datos.sexo || "-";
    if (ui.age) ui.age.textContent = datos.edad_aprox || "0";
    if (ui.size) ui.size.textContent = datos.tamano_medida ? `${datos.tamano_medida} cm` : "-";
    if (ui.status) ui.status.textContent = datos.estado || "Disponible";
    if (ui.description)
      ui.description.textContent = datos.descripcion || "Sin descripción proporcionada.";

    // Renderizado de Galería Multimedia
    const imagenes = datos.imagenes_urls || [];
    const archivos = datos.archivos_multimedia || [];
    const multimedia = imagenes.map((url, index) => {
      const archivo = archivos[index];
      const nombre = archivo?.name || obtenerNombreDesdeUrl(url);
      const extension = obtenerExtension(nombre);

      return {
        url,
        nombre,
        extension,
        esVideo: ["mov", "mp4"].includes(extension) || archivo?.type?.startsWith("video/"),
      };
    });
    const imagenPlaceholder =
      "https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&q=80&w=800";

    if (multimedia.length > 0) {
      if (ui.thumbsContainer) {
        ui.thumbsContainer.replaceChildren();

        multimedia.forEach((recurso, index) => {
          const thumb = document.createElement(recurso.esVideo ? "video" : "img");
          thumb.src = recurso.url;
          thumb.className = index === 0 ? "active" : "";
          thumb.title = `${recurso.nombre} (.${recurso.extension.toUpperCase()})`;
          thumb.setAttribute(
            "aria-label",
            `${recurso.esVideo ? "Video" : "Imagen"} ${index + 1}, extensión .${recurso.extension}`,
          );
          if (recurso.esVideo) {
            thumb.muted = true;
            thumb.playsInline = true;
            thumb.preload = "metadata";
            thumb.style.cssText =
              "width:64px;height:64px;border-radius:10px;object-fit:cover;cursor:pointer;opacity:0.5;border:2px solid transparent;";
          }
          thumb.addEventListener("click", () => {
            mostrarRecursoMultimedia(recurso, ui);
            ui.thumbsContainer.querySelectorAll("img, video").forEach((elemento) => {
              const activo = elemento === thumb;
              elemento.classList.toggle("active", activo);
              if (elemento instanceof HTMLVideoElement) {
                elemento.style.opacity = activo ? "1" : "0.5";
                elemento.style.borderColor = activo
                  ? "var(--md-sys-color-secondary)"
                  : "transparent";
              }
            });
          });
          ui.thumbsContainer.append(thumb);
        });
      }

      mostrarRecursoMultimedia(multimedia[0], ui);
    } else {
      if (ui.mainImage) ui.mainImage.src = imagenPlaceholder;
      if (ui.mainImage) ui.mainImage.style.display = "block";
      if (ui.mainVideo) {
        ui.mainVideo.pause();
        ui.mainVideo.removeAttribute("src");
        ui.mainVideo.load();
        ui.mainVideo.style.display = "none";
      }
      if (ui.videoBadge) ui.videoBadge.style.display = "none";
      if (ui.thumbsContainer) ui.thumbsContainer.replaceChildren();
    }

    // Renderizado de Estado de Salud
    if (ui.sterilized) {
      ui.sterilized.textContent = datos.esterilizado ? "Esterilizado" : "No esterilizado";
      ui.sterilized.parentElement.style.opacity = datos.esterilizado ? "1" : "0.5";
    }
    if (ui.vaccinated) {
      ui.vaccinated.textContent = datos.vacunado ? "Vacunación Completa" : "Vacunación Incompleta";
      ui.vaccinated.parentElement.style.opacity = datos.vacunado ? "1" : "0.5";
    }

    // Renderizado de Badges (Características)
    if (ui.characteristicsContainer) {
      const caracteristicas = datos.caracteristicas || [];
      ui.characteristicsContainer.innerHTML =
        caracteristicas.length > 0
          ? caracteristicas
              .map((c) => `<span class="badge-item active">${escaparHtml(c)}</span>`)
              .join("")
          : '<span class="badge-item">Sin características</span>';
    }

    //Renderizado de cuidado especial
    if (ui.specialCareText) {
      const cuidados = datos.cuidados_especiales;
      if (cuidados && cuidados.length > 0) {
        ui.specialCareText.textContent = cuidados;
        ui.specialCareText.style.color = "var(--md-sys-color-on-surface)"; // Opcional: estilo normal
      } else {
        ui.specialCareText.textContent = "Sin cuidados especiales registrados.";
        ui.specialCareText.style.color = "var(--md-sys-color-outline)"; // Opcional: texto tenue
      }
    }
  };

  // 4. Método público de entrada
  const openWithData = (datos) => {
    populateSummary(datos);
    open();
  };

  // 5. Event Listeners (Signals)
  ui.btnClose?.addEventListener("click", close);

  ui.btnBack?.addEventListener("click", () => {
    close();
    if (typeof onBack === "function") onBack();
  });

  ui.btnConfirm?.addEventListener("click", async () => {
    if (!currentData || guardando) return;

    // Estado visual de carga (Deshabilitar para evitar múltiples envíos)
    guardando = true;
    ui.btnConfirm.disabled = true;
    if (ui.btnClose) ui.btnClose.disabled = true;
    if (ui.btnBack) ui.btnBack.disabled = true;
    const archivosPendientes = currentData.archivos_multimedia ?? [];
    ui.btnConfirm.innerHTML = `<span class="material-icons-round">sync</span> ${
      archivosPendientes.length > 0 ? "Subiendo archivos..." : "Guardando ficha..."
    }`;
    let saveCompleted = false;

    try {
      const urlsSubidas = [];
      const multimedia = [];

      if (archivosPendientes.length > 0) {
        for (const file of archivosPendientes) {
          ui.btnConfirm.innerHTML = `<span class="material-icons-round">sync</span> Subiendo archivos...`;
          const subido = await apiService.subirArchivoMultimedia(
            file,
            idPerroTemporal,
            archivosSubidos,
          );
          urlsSubidas.push(subido.url);
          multimedia.push({ url: subido.url, tipo: subido.tipo });
        }
      }

      const payloadFinal = {
        ...currentData,
        imagenes_urls: urlsSubidas,
        multimedia,
      };

      delete payloadFinal.archivos_multimedia;
      ui.btnConfirm.innerHTML = `<span class="material-icons-round">sync</span> Guardando ficha...`;
      await apiService.guardarPerroBD(payloadFinal);
      saveCompleted = true;
    } catch (error) {
      const errorUsuario =
        error?.status === 507
          ? new apiService.ApiError(
              "La cuota de almacenamiento multimedia está llena. La subida se canceló.",
              507,
            )
          : error?.status === 413
            ? new apiService.ApiError(
                "El tamaño real del archivo excede el límite. No se guardó el perro.",
                413,
              )
            : error;
      console.error("Error al registrar el perro:", errorUsuario);
      if (typeof onError === "function") onError(errorUsuario, currentData);
      else mostrarErrorFeedback(errorUsuario, "No se pudo registrar el perro");
    } finally {
      guardando = false;
      ui.btnConfirm.disabled = false;
      if (ui.btnClose) ui.btnClose.disabled = false;
      if (ui.btnBack) ui.btnBack.disabled = false;
      ui.btnConfirm.innerHTML = `<span class="material-icons-round">cloud_upload</span> Confirmar y Registrar`;
    }

    if (saveCompleted) {
      close();
      archivosSubidos.clear();
      idPerroTemporal = null;
      if (typeof onSuccess === "function") onSuccess(currentData);
    }
  });

  // Retorno de la interfaz pública
  return {
    openWithData,
    close,
    ui,
  };
}

function mostrarRecursoMultimedia(recurso, ui) {
  if (recurso.esVideo && ui.mainVideo) {
    if (ui.mainImage) ui.mainImage.style.display = "none";
    ui.mainVideo.src = recurso.url;
    ui.mainVideo.style.display = "block";
    ui.mainVideo.load();
  } else {
    if (ui.mainVideo) {
      ui.mainVideo.pause();
      ui.mainVideo.removeAttribute("src");
      ui.mainVideo.load();
      ui.mainVideo.style.display = "none";
    }
    if (ui.mainImage) {
      ui.mainImage.src = recurso.url;
      ui.mainImage.style.display = "block";
    }
  }

  if (ui.videoBadge) {
    const icon = document.createElement("span");
    icon.className = "material-icons-round";
    icon.style.fontSize = "16px";
    icon.textContent = recurso.esVideo ? "play_circle" : "image";
    ui.videoBadge.replaceChildren(
      icon,
      document.createTextNode(
        `${recurso.esVideo ? "Video" : "Imagen"} · .${recurso.extension.toUpperCase()}`,
      ),
    );
    ui.videoBadge.style.display = "flex";
  }
}

function obtenerExtension(nombreArchivo) {
  return nombreArchivo?.split(".").pop()?.split("?")[0].toLowerCase() || "archivo";
}

function obtenerNombreDesdeUrl(url) {
  try {
    return new URL(url, window.location.href).pathname.split("/").pop() || "";
  } catch {
    return "";
  }
}
