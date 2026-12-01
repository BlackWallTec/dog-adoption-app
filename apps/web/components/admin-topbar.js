import { FORBIDDEN, UNAUTHENTICATED } from "@qarino/shared/errores.js";
import { rutaDe, tituloDe } from "../JS/rutas.js";
import {
  puedeEntrarAlPanel,
  rutaAccesoDenegado,
  usuarioDePanel,
} from "../JS/jsPerfiles/accesoPanel.js";
import { perfilesApi } from "../JS/jsPerfiles/perfiles.api.js";
import { iniciales, nombreCompleto } from "../JS/jsPerfiles/usuarioActual.js";

const SIN_DATO = "—";

class AdminTopbar extends HTMLElement {
  connectedCallback() {
    const titulo = tituloDe(window.location.pathname);

    this.innerHTML = `
        <header class="topbar">
        <h2 class="topbar-title">${titulo}</h2>

        <div class="topbar-right">
          <div class="global-search">
            <span class="material-symbols-rounded">search</span>
            <input type="text" placeholder="Buscar en el panel" />
          </div>

          <button type="button" class="icon-btn" aria-label="Notificaciones">
            <span class="material-symbols-rounded">notifications</span>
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

    void this.#cargarUsuario();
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
