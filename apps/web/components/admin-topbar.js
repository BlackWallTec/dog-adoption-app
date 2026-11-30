import { FORBIDDEN, UNAUTHENTICATED } from "@qarino/shared/errores.js";
import { tituloDe } from "../JS/rutas.js";
import { rutaAccesoDenegado, usuarioDePanel } from "../JS/jsPerfiles/accesoPanel.js";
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
    if (usuario.rol === "Root") this.#activarMenuRoot();
  }

  #activarMenuRoot() {
    const perfil = this.querySelector(".user-profile");
    if (!perfil) return;

    const menu = document.createElement("details");
    menu.className = "user-menu";
    menu.innerHTML = `
      <summary class="user-menu-toggle">
        <span class="material-symbols-rounded" aria-hidden="true">expand_more</span>
      </summary>
      <div class="user-menu-list">
        <button type="button" class="user-menu-item" data-accion="administradores">
          <span class="material-symbols-rounded" aria-hidden="true">manage_accounts</span>
          Administradores
        </button>
      </div>`;
    perfil.replaceWith(menu);
    menu.querySelector("summary").prepend(perfil);

    menu.querySelector("[data-accion]").addEventListener("click", async () => {
      menu.open = false;
      const { abrirAdministradores } = await import("../JS/jsPerfiles/administradores.js");
      abrirAdministradores();
    });
    document.addEventListener("click", (e) => {
      if (!menu.contains(e.target)) menu.open = false;
    });
    menu.addEventListener("keydown", (e) => {
      if (e.key === "Escape") menu.open = false;
    });
  }
}

customElements.define("admin-topbar", AdminTopbar);
