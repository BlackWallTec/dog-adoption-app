const LONGITUD_ARCO = 100;

export function formatearBytes(bytes, decimales = 1) {
  const cantidad = Number(bytes);
  if (!Number.isFinite(cantidad) || cantidad < 0) {
    throw new RangeError("El tamaño en bytes debe ser un número no negativo.");
  }
  if (!Number.isInteger(decimales) || decimales < 0 || decimales > 3) {
    throw new RangeError("La precisión del formato debe estar entre 0 y 3 decimales.");
  }
  if (cantidad < 1024) return `${Math.round(cantidad)} B`;

  const unidades = ["KB", "MB", "GB", "TB"];
  let valor = cantidad;
  let unidad = -1;
  do {
    valor /= 1024;
    unidad += 1;
  } while (valor >= 1024 && unidad < unidades.length - 1);

  const fijo = valor.toFixed(decimales);
  const redondeado = fijo.includes(".") ? fijo.replace(/0+$/, "").replace(/\.$/, "") : fijo;
  return `${redondeado} ${unidades[unidad]}`;
}

export function formatearPorcentaje(porcentaje) {
  const valor = Number(porcentaje);
  if (!Number.isFinite(valor) || valor < 0) {
    throw new RangeError("El porcentaje debe ser un número no negativo.");
  }
  if (valor > 0 && valor < 1) return "< 1%";
  return `${Math.round(valor)}%`;
}

export function calcularArcoSvg(porcentaje) {
  const valor = Number(porcentaje);
  if (!Number.isFinite(valor)) {
    throw new RangeError("El porcentaje del arco debe ser un número finito.");
  }
  const acotado = Math.min(100, Math.max(0, valor));
  return {
    dashArray: LONGITUD_ARCO,
    dashOffset: LONGITUD_ARCO * (1 - acotado / 100),
  };
}

export function crearWidgetAlmacenamiento({ id, variante = "" }) {
  const widget = document.createElement("section");
  widget.id = id;
  widget.className = `storage-widget${variante ? ` storage-widget--${variante}` : ""}`;
  widget.setAttribute("aria-busy", "true");
  widget.dataset.level = "normal";
  if (variante === "catalogo") {
    widget.setAttribute("aria-label", "Almacenamiento multimedia");
    widget.innerHTML = `
      <div class="storage-widget__summary" role="button" tabindex="0"
        aria-expanded="false" aria-controls="${id}-details" data-storage-toggle>
        <div class="storage-widget__summary-main">
          <span class="material-symbols-rounded storage-widget__cloud" aria-hidden="true">cloud</span>
          <span class="storage-widget__summary-title" id="${id}-title">Almacenamiento multimedia</span>
          <span class="storage-widget__mini-track" aria-hidden="true">
            <span class="storage-widget__mini-progress" data-storage-mini-progress></span>
          </span>
          <span class="storage-widget__summary-usage" data-storage-summary>Consultando cuota...</span>
        </div>
        <div class="storage-widget__summary-actions">
          <span class="storage-widget__plan">Plan $0/mes</span>
          <button type="button" class="storage-widget__refresh" data-storage-refresh
            aria-label="Actualizar almacenamiento" title="Actualizar">↻</button>
          <span class="material-symbols-rounded storage-widget__chevron" aria-hidden="true">expand_more</span>
        </div>
      </div>
      <div class="storage-widget__collapse" id="${id}-details" data-storage-collapse aria-hidden="true">
        <div class="storage-widget__collapse-inner">
          <div class="storage-widget__detail-grid">
            <div class="storage-widget__meter">
              <svg viewBox="0 0 200 130" role="img"
                aria-label="Consultando almacenamiento multimedia" data-storage-svg>
                <path class="storage-widget__track" d="M 18 110 A 82 82 0 0 1 182 110"
                  pathLength="100"></path>
                <path class="storage-widget__progress" d="M 18 110 A 82 82 0 0 1 182 110"
                  pathLength="100" data-storage-gauge
                  style="stroke-dasharray: 100; stroke-dashoffset: 100"></path>
                <text x="100" y="96" text-anchor="middle" data-storage-percent>—</text>
              </svg>
            </div>
            <div class="storage-widget__details">
              <p class="storage-widget__usage" data-storage-usage>Consultando cuota gratuita...</p>
              <p class="storage-widget__available" data-storage-available></p>
              <p class="storage-widget__note">
                Las fotos (WebP) y videos (MP4) se comprimen automáticamente al subirlos para
                aprovechar al máximo la cuota gratuita.
              </p>
            </div>
          </div>
          <p class="storage-widget__status" data-storage-status role="status" aria-live="polite">
            Consultando almacenamiento...
          </p>
          <button type="button" class="storage-widget__retry" data-storage-retry hidden>Reintentar</button>
        </div>
      </div>
    `;
    return widget;
  }

  widget.setAttribute("aria-labelledby", `${id}-title`);
  widget.innerHTML = `
    <header class="storage-widget__header">
      <div>
        <h2 id="${id}-title">Almacenamiento multimedia</h2>
        <p>Espacio disponible para fotos y videos</p>
      </div>
      <button
        type="button"
        class="storage-widget__refresh"
        data-storage-refresh
        aria-label="Actualizar almacenamiento"
        title="Actualizar"
      >
        <span class="material-symbols-rounded" aria-hidden="true">refresh</span>
      </button>
    </header>
    <div class="storage-widget__meter">
      <svg
        viewBox="0 0 200 130"
        role="img"
        aria-label="Consultando almacenamiento multimedia"
        data-storage-svg
      >
        <path
          class="storage-widget__track"
          d="M 18 110 A 82 82 0 0 1 182 110"
          pathLength="100"
        ></path>
        <path
          class="storage-widget__progress"
          d="M 18 110 A 82 82 0 0 1 182 110"
          pathLength="100"
          data-storage-gauge
          style="stroke-dasharray: 100; stroke-dashoffset: 100"
        ></path>
        <text x="100" y="96" text-anchor="middle" data-storage-percent>—</text>
      </svg>
    </div>
    <p class="storage-widget__usage" data-storage-usage>Consultando cuota gratuita...</p>
    <p class="storage-widget__available" data-storage-available></p>
    <p class="storage-widget__status" data-storage-status role="status" aria-live="polite">
      Consultando almacenamiento...
    </p>
    <button type="button" class="storage-widget__retry" data-storage-retry hidden>
      Reintentar
    </button>
  `;
  return widget;
}

export function nivelDeAlmacenamiento(porcentaje) {
  if (porcentaje >= 90) return "critico";
  if (porcentaje >= 75) return "advertencia";
  return "normal";
}

export function inicializarWidgetAlmacenamiento(
  widget = document.getElementById("almacenamiento-widget"),
) {
  if (!widget) return async () => {};

  const medidor = widget.querySelector("[data-storage-gauge]");
  const svg = widget.querySelector("[data-storage-svg]");
  const porcentajeTexto = widget.querySelector("[data-storage-percent]");
  const usoTexto = widget.querySelector("[data-storage-usage]");
  const disponibleTexto = widget.querySelector("[data-storage-available]");
  const estado = widget.querySelector("[data-storage-status]");
  const reintentar = widget.querySelector("[data-storage-retry]");
  const botonActualizar = widget.querySelector("[data-storage-refresh]");
  const toggle = widget.querySelector("[data-storage-toggle]");
  const collapse = widget.querySelector("[data-storage-collapse]");
  const miniProgreso = widget.querySelector("[data-storage-mini-progress]");
  const resumen = widget.querySelector("[data-storage-summary]");
  let solicitudActual = 0;
  let acordeonInteractuado = false;
  let aperturaAutomaticaEvaluada = false;

  const establecerExpandido = (expandido) => {
    if (!toggle) return;
    toggle.setAttribute("aria-expanded", String(expandido));
    if (collapse) collapse.setAttribute("aria-hidden", String(!expandido));
    widget.dataset.expanded = String(expandido);
  };

  toggle?.addEventListener("click", () => {
    acordeonInteractuado = true;
    establecerExpandido(toggle.getAttribute("aria-expanded") !== "true");
  });
  toggle?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    acordeonInteractuado = true;
    establecerExpandido(toggle.getAttribute("aria-expanded") !== "true");
  });

  const refrescar = async () => {
    const solicitud = ++solicitudActual;
    widget.setAttribute("aria-busy", "true");
    if (botonActualizar) botonActualizar.disabled = true;
    if (estado) estado.textContent = "Actualizando almacenamiento...";
    if (reintentar) reintentar.hidden = true;

    try {
      const respuesta = await fetch("/api/catalogo/admin/almacenamiento", {
        credentials: "same-origin",
      });
      if (respuesta.status === 401 || respuesta.status === 403) {
        window.location.assign("/HTML/htmlPerfiles/login.html");
        return;
      }

      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(
          datos.error || `No se pudo consultar el almacenamiento (${respuesta.status}).`,
        );
      }

      const aNumero = (valor) =>
        valor === null || valor === undefined || valor === "" ? Number.NaN : Number(valor);
      const usados = aNumero(datos.usadoBytes);
      const limite = aNumero(datos.limiteBytes);
      const disponibles = aNumero(datos.disponibleBytes);
      const porcentaje = aNumero(datos.porcentaje);
      if (
        ![usados, limite, disponibles, porcentaje].every(Number.isFinite) ||
        usados < 0 ||
        limite <= 0 ||
        disponibles < 0 ||
        porcentaje < 0
      ) {
        throw new Error("La API devolvió datos de almacenamiento inválidos.");
      }
      if (solicitud !== solicitudActual) return;

      const arco = calcularArcoSvg(porcentaje);
      if (medidor) {
        medidor.style.strokeDasharray = `${arco.dashArray}`;
        medidor.style.strokeDashoffset = `${arco.dashOffset}`;
      }
      if (miniProgreso) miniProgreso.style.width = `${Math.min(100, Math.max(0, porcentaje))}%`;
      if (porcentajeTexto) porcentajeTexto.textContent = formatearPorcentaje(porcentaje);
      if (resumen) {
        resumen.textContent =
          `${formatearBytes(usados)} / ${formatearBytes(limite)} ` +
          `(${formatearPorcentaje(porcentaje)})`;
      }
      if (usoTexto) {
        usoTexto.textContent = `${formatearBytes(usados)} usados de ${formatearBytes(limite)} gratis`;
      }
      if (disponibleTexto) {
        const plan = toggle ? "" : " · Plan $0/mes";
        disponibleTexto.textContent = `${formatearBytes(disponibles, 2)} disponibles${plan}`;
      }
      widget.dataset.level = nivelDeAlmacenamiento(porcentaje);
      if (svg) {
        svg.setAttribute(
          "aria-label",
          `${formatearPorcentaje(porcentaje)} del almacenamiento multimedia utilizado`,
        );
      }
      if (!aperturaAutomaticaEvaluada) {
        aperturaAutomaticaEvaluada = true;
        if (!acordeonInteractuado && porcentaje >= 85) establecerExpandido(true);
      }
      if (estado) estado.textContent = "";
      if (reintentar) reintentar.hidden = true;
    } catch (error) {
      if (solicitud !== solicitudActual) return;
      console.error("Error al consultar el almacenamiento multimedia:", error);
      if (estado) estado.textContent = "No se pudo cargar el almacenamiento. Intenta de nuevo.";
      if (reintentar) reintentar.hidden = false;
    } finally {
      if (solicitud === solicitudActual) {
        widget.setAttribute("aria-busy", "false");
        if (botonActualizar) botonActualizar.disabled = false;
      }
    }
  };

  reintentar?.addEventListener("click", () => void refrescar());
  botonActualizar?.addEventListener("click", (event) => {
    event.stopPropagation();
    void refrescar();
  });
  return refrescar;
}
