import { UNAUTHENTICATED } from "@qarino/shared/errores.js";
import { perfilesApi } from "./perfiles.api.js";
import { rutaDe } from "../rutas.js";

const $ = (id) => document.getElementById(id);
const esc = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let destino = null;
let enCurso = false;

function crearDialogos() {
  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <dialog class="drawer" id="adm-panel" aria-labelledby="adm-titulo">
      <header class="modal-header">
        <h3 class="modal-title" id="adm-titulo">Administradores</h3>
        <button type="button" class="icon-btn" aria-label="Cerrar" data-cerrar>
          <span class="material-symbols-rounded">close</span>
        </button>
      </header>
      <p class="drawer-aviso" id="adm-aviso" role="status" hidden></p>
      <ul class="drawer-lista" id="adm-lista" aria-live="polite"></ul>
    </dialog>

    <dialog class="dialog-base" id="adm-baja" aria-labelledby="adm-baja-titulo">
      <div class="modal-card modal-confirm confirm-danger">
        <header class="modal-header">
          <h3 class="modal-title" id="adm-baja-titulo">Eliminar cuenta</h3>
          <button type="button" class="icon-btn" aria-label="Cerrar" data-cerrar>
            <span class="material-symbols-rounded">close</span>
          </button>
        </header>
        <div class="confirm-body">
          <div class="confirm-icon-wrapper">
            <span class="material-symbols-rounded">person_remove</span>
          </div>
          <div class="confirm-content">
            <p class="confirm-text">Vas a eliminar la cuenta de <strong id="adm-baja-nombre"></strong>.</p>
            <p class="confirm-text"><strong>Se borran:</strong> nombre, apellidos, correo, teléfono,
              domicilio, fecha de nacimiento y contraseña.</p>
            <p class="confirm-text"><strong>Se conservan:</strong> programas de voluntariado, donativos
              revisados, CFDI cargados y solicitudes de adopción revisadas.</p>
            <p class="confirm-text">Esta acción no se puede deshacer.</p>
            <label class="confirm-check">
              <input type="checkbox" id="adm-baja-check" />
              Entiendo que la cuenta se eliminará de forma permanente.
            </label>
            <p class="confirm-error" id="adm-baja-error" role="alert" hidden></p>
          </div>
        </div>
        <footer class="modal-footer">
          <button type="button" class="qa-button qa-button--text" data-cerrar>Cancelar</button>
          <button type="button" class="qa-button qa-button--danger" id="adm-baja-ok" disabled>
            Eliminar cuenta
          </button>
        </footer>
      </div>
    </dialog>`,
  );

  for (const dialogo of [$("adm-panel"), $("adm-baja")]) {
    dialogo.addEventListener("click", (e) => {
      if (enCurso) return;
      if (e.target === dialogo || e.target.closest("[data-cerrar]")) dialogo.close();
    });
    dialogo.addEventListener("cancel", (e) => enCurso && e.preventDefault());
  }

  $("adm-lista").addEventListener("click", (e) => {
    if (e.target.closest("[data-reintentar]")) return void cargar();
    const boton = e.target.closest("[data-eliminar]");
    if (boton) abrirBaja(boton.closest("li"));
  });
  $("adm-baja-check").addEventListener(
    "change",
    (e) => ($("adm-baja-ok").disabled = !e.target.checked),
  );
  $("adm-baja-ok").addEventListener("click", confirmar);
}

function fila({ id_usuario, nombre, apellidos, correo, programas }) {
  const completo = esc(`${nombre ?? ""} ${apellidos ?? ""}`.trim());
  const conProgramas = programas > 0;
  return `
    <li class="drawer-item" data-id="${esc(id_usuario)}" data-nombre="${completo}">
      <div class="drawer-item-info">
        <span class="user-name">${completo}</span>
        <span class="user-role">${esc(correo)}</span>
        ${conProgramas ? `<span class="drawer-tag">Tiene ${programas} programa${programas === 1 ? "" : "s"}; quedarán sin responsable</span>` : ""}
      </div>
      <button type="button" class="qa-button qa-button--text drawer-eliminar" data-eliminar>
        Eliminar cuenta
      </button>
    </li>`;
}

function render(lista) {
  $("adm-lista").innerHTML = lista.length
    ? lista.map(fila).join("")
    : `<li class="empty-cell">No hay administradores registrados.</li>`;
}

const alLogin = () => window.location.replace(rutaDe("login"));

async function cargar() {
  $("adm-lista").innerHTML = `<li class="empty-cell">Cargando administradores…</li>`;
  try {
    const { administradores } = await perfilesApi.listarAdministradores();
    render(administradores);
  } catch (error) {
    if (error instanceof UNAUTHENTICATED) return alLogin();
    $("adm-lista").innerHTML = `
      <li class="estado-error">${esc(error.message)}
        <button type="button" class="qa-button qa-button--primary" data-reintentar>Reintentar</button>
      </li>`;
  }
}

function mostrarError(mensaje) {
  $("adm-baja-error").textContent = mensaje;
  $("adm-baja-error").hidden = !mensaje;
}

function abrirBaja(li) {
  destino = li;
  $("adm-baja-nombre").textContent = li.dataset.nombre;
  $("adm-baja-check").checked = false;
  $("adm-baja-ok").disabled = true;
  mostrarError("");
  $("adm-baja").showModal();
}

function ocupado(activo) {
  enCurso = activo;
  const ok = $("adm-baja-ok");
  ok.textContent = activo ? "Eliminando…" : "Eliminar cuenta";
  ok.disabled = activo || !$("adm-baja-check").checked;
  $("adm-baja-check").disabled = activo;
  for (const boton of $("adm-baja").querySelectorAll("[data-cerrar]")) boton.disabled = activo;
}

function quitar(li, mensaje) {
  li.remove();
  if (!$("adm-lista").children.length) render([]);
  const aviso = $("adm-aviso");
  aviso.textContent = mensaje;
  aviso.hidden = false;
  setTimeout(() => (aviso.hidden = true), 4000);
}

async function confirmar() {
  if (enCurso || !$("adm-baja-check").checked) return;
  ocupado(true);
  try {
    await perfilesApi.eliminarCuenta(destino.dataset.id);
    ocupado(false);
    $("adm-baja").close();
    quitar(destino, `Se eliminó la cuenta de ${destino.dataset.nombre}.`);
  } catch (error) {
    ocupado(false);
    if (error instanceof UNAUTHENTICATED) return alLogin();
    if (error.status === 404) {
      $("adm-baja").close();
      return quitar(destino, error.message);
    }
    mostrarError(error.message);
  }
}

export function abrirAdministradores() {
  if (!$("adm-panel")) crearDialogos();
  $("adm-panel").showModal();
  void cargar();
}
