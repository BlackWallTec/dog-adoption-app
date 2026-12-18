import { FORBIDDEN, UNAUTHENTICATED } from "@qarino/shared/errores.js";
import { rutaDe, tituloDe } from "../JS/rutas.js";
import {
  puedeEntrarAlPanel,
  rutaAccesoDenegado,
  usuarioDePanel,
} from "../JS/jsPerfiles/accesoPanel.js";
import { perfilesApi } from "../JS/jsPerfiles/perfiles.api.js";
import { iniciales, nombreCompleto } from "../JS/jsPerfiles/usuarioActual.js";
import {
  aplicarTema,
  CLAVE_TEMA,
  etiquetaTema,
  guardarTema,
  leerTema,
  temaSiguiente,
  TEMA_OSCURO,
} from "../JS/utils/tema.js";

const SIN_DATO = "—";

class AdminTopbar extends HTMLElement {
  #sincronizarTema = (evento) => {
    if (evento.key !== CLAVE_TEMA) return;
    aplicarTema(evento.newValue);
    this.#pintarTema();
  };

  connectedCallback() {
    aplicarTema(leerTema(localStorage));
    const titulo = tituloDe(window.location.pathname);
    const oscuro = document.documentElement.dataset.tema === TEMA_OSCURO;
    const etiqueta = etiquetaTema(oscuro ? TEMA_OSCURO : "claro");

    this.innerHTML = `
        <header class="topbar">
        <h2 class="topbar-title">${titulo}</h2>

        <div class="topbar-right">
          <button
            type="button"
            class="tema-toggle"
            aria-pressed="${oscuro ? "true" : "false"}"
            aria-label="${etiqueta}"
            title="${etiqueta}"
          >
            <span class="material-symbols-rounded tema-toggle__icono tema-toggle__icono--sol" aria-hidden="true">light_mode</span>
            <span class="material-symbols-rounded tema-toggle__icono tema-toggle__icono--luna" aria-hidden="true">dark_mode</span>
          </button>
          <div class="user-profile">
            <div class="user-avatar"></div>
            <div class="user-info">
              <span class="user-name"></span>
              <span class="user-role"></span>
            </div>
          </div>
        </div>
      </header>
    `;

    this.#conectarTema();
    void this.#cargarUsuario();
  }

  disconnectedCallback() {
    window.removeEventListener("storage", this.#sincronizarTema);
  }

  #conectarTema() {
    const boton = this.querySelector(".tema-toggle");
    if (!boton) return;
    boton.addEventListener("click", () => {
      const siguiente = temaSiguiente(document.documentElement.dataset.tema);
      aplicarTema(siguiente);
      guardarTema(siguiente, localStorage);
      this.#pintarTema();
    });
    window.removeEventListener("storage", this.#sincronizarTema);
    window.addEventListener("storage", this.#sincronizarTema);
  }

  #pintarTema() {
    const boton = this.querySelector(".tema-toggle");
    if (!boton) return;
    const oscuro = document.documentElement.dataset.tema === TEMA_OSCURO;
    const etiqueta = etiquetaTema(oscuro ? TEMA_OSCURO : "claro");
    boton.setAttribute("aria-pressed", oscuro ? "true" : "false");
    boton.setAttribute("aria-label", etiqueta);
    boton.title = etiqueta;
  }

  async #cargarUsuario() {
    const avatar = this.querySelector(".user-avatar");
    const nombre = this.querySelector(".user-name");
    const rol = this.querySelector(".user-role");
    /** @type {{ nombre: string, apellidos: string, rol: string }} */
    let usuario = { nombre: "", apellidos: "", rol: "" };
    try {
      usuario = await usuarioDePanel();
    } catch (error) {
      if (error instanceof FORBIDDEN) {
        window.location.replace(rutaAccesoDenegado());
        return;
      }
      if (!(error instanceof UNAUTHENTICATED)) throw error;
    }
    const visible = nombreCompleto(usuario);
    const letras = iniciales(usuario.nombre, usuario.apellidos);
    if (avatar) avatar.textContent = letras || SIN_DATO;
    if (nombre) nombre.textContent = visible || SIN_DATO;
    if (rol) rol.textContent = usuario.rol || SIN_DATO;
    if (puedeEntrarAlPanel(usuario.rol)) this.#activarMenu(usuario.rol === "Root");
  }

  #activarMenu(esRoot) {
    const perfil = this.querySelector(".user-profile");
    if (!perfil) return;

    const menu = document.createElement("details");
    menu.className = "user-menu";
    menu.innerHTML = `
      <summary class="user-menu-toggle">
        <span class="material-symbols-rounded" aria-hidden="true">expand_more</span>
      </summary>
      <div class="user-menu-list">
        ${
          esRoot
            ? `<button type="button" class="user-menu-item" data-accion="administradores">
          <span class="material-symbols-rounded" aria-hidden="true">manage_accounts</span>
          Administradores
        </button>
        <button type="button" class="user-menu-item" data-accion="alta">
          <span class="material-symbols-rounded" aria-hidden="true">person_add</span>
          Crear administrador
        </button>`
            : ""
        }
        <button type="button" class="user-menu-item user-menu-item--salir" data-accion="salir">
          <span class="material-symbols-rounded" aria-hidden="true">logout</span>
          <span data-etiqueta>Cerrar sesión</span>
        </button>
      </div>`;
    perfil.replaceWith(menu);
    menu.querySelector("summary").prepend(perfil);

    menu.querySelector("[data-accion='administradores']")?.addEventListener("click", async () => {
      menu.open = false;
      const { abrirAdministradores } = await import("../JS/jsPerfiles/administradores.js");
      abrirAdministradores();
    });

    menu.querySelector("[data-accion='alta']")?.addEventListener("click", () => {
      menu.open = false;
      window.location.assign(rutaDe("registro"));
    });

    const salir = menu.querySelector("[data-accion='salir']");
    salir.addEventListener("click", async () => {
      if (salir.disabled) return;
      salir.disabled = true;
      try {
        await perfilesApi.logout();
        window.location.replace(rutaDe("login"));
      } catch (error) {
        salir.disabled = false;
        salir.querySelector("[data-etiqueta]").textContent =
          error.message || "No pudimos cerrar la sesión.";
      }
    });

    document.addEventListener("click", (evento) => {
      if (!menu.contains(evento.target)) menu.open = false;
    });
    menu.addEventListener("keydown", (evento) => {
      if (evento.key === "Escape") menu.open = false;
    });
  }
}

customElements.define("admin-topbar", AdminTopbar);
