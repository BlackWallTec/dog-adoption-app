import { UNAUTHENTICATED } from "@qarino/shared/errores.js";
import { perfilesApi } from "./perfiles.api.js";

const formulario = document.getElementById("form-acceso");
const correo = document.getElementById("correo-eliminacion");
const clave = document.getElementById("clave-eliminacion");
const botonEntrar = document.getElementById("entrar-eliminacion");
const confirmacion = document.getElementById("confirmacion-eliminacion");
const correoCuenta = document.getElementById("correo-cuenta");
const casilla = document.getElementById("aceptar-eliminacion");
const botonEliminar = document.getElementById("eliminar-cuenta");
const estado = document.getElementById("estado-eliminacion");

let cuentaId = null;
let eliminando = false;

function actualizarBoton() {
  botonEliminar.disabled = eliminando || !cuentaId || !casilla.checked;
}

function volverAlLogin(mensaje) {
  cuentaId = null;
  casilla.checked = false;
  confirmacion.hidden = true;
  formulario.hidden = false;
  estado.textContent = mensaje;
  actualizarBoton();
  correo.focus();
}

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (botonEntrar.disabled) return;

  botonEntrar.disabled = true;
  estado.textContent = "Comprobando tu cuenta…";

  const email = correo.value.trim();

  try {
    const { user } = await perfilesApi.login({
      correo: email,
      contrasena: clave.value,
    });

    if (user.rol !== "Cliente") {
      estado.textContent = "Inicia sesión con una cuenta de Cliente.";
      return;
    }

    const { user: sesion } = await perfilesApi.getSession();
    if (sesion.rol !== "Cliente" || sesion.uuid !== user.uuid) {
      estado.textContent = "No pudimos verificar la cuenta. Inicia sesión de nuevo.";
      return;
    }

    cuentaId = sesion.uuid;
    const [nombre, dominio] = email.split("@");
    correoCuenta.textContent = nombre.slice(0, 2) + "•••@" + dominio;
    casilla.checked = false;
    formulario.hidden = true;
    confirmacion.hidden = false;
    estado.textContent = "";
    actualizarBoton();
    casilla.focus();
  } catch (error) {
    estado.textContent =
      error.code === "EMAIL_NOT_CONFIRMED"
        ? "Confirma tu correo antes de iniciar sesión."
        : error.message || "No se pudo iniciar sesión.";
  } finally {
    clave.value = "";
    botonEntrar.disabled = false;
  }
});

casilla.addEventListener("change", actualizarBoton);

botonEliminar.addEventListener("click", async () => {
  if (!cuentaId || !casilla.checked || eliminando) return;

  eliminando = true;
  casilla.disabled = true;
  actualizarBoton();
  estado.textContent = "Procesando la eliminación…";

  try {
    const { user } = await perfilesApi.getSession();
    if (user.rol !== "Cliente" || user.uuid !== cuentaId) {
      volverAlLogin("La cuenta activa cambió. Inicia sesión y confirma de nuevo.");
      return;
    }

    const respuesta = await fetch("/api/perfiles/cuenta", {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmar: true }),
    });

    if (respuesta.status === 401) {
      volverAlLogin("Tu sesión expiró. Inicia sesión para continuar.");
      return;
    }

    const datos = await respuesta.json().catch(() => null);
    if (respuesta.status >= 500 || (respuesta.ok && datos?.ok !== true)) {
      volverAlLogin(
        "No pudimos confirmar el resultado. Verifica el estado de la cuenta antes de reintentar.",
      );
      return;
    }

    if (!respuesta.ok) {
      estado.textContent = datos?.error || "No se pudo eliminar tu cuenta.";
      return;
    }

    cuentaId = null;
    formulario.reset();
    confirmacion.hidden = true;
    correoCuenta.textContent = "";
    estado.textContent = "Tu cuenta se eliminó correctamente.";
    estado.focus();
  } catch (error) {
    if (error instanceof UNAUTHENTICATED) {
      volverAlLogin("Tu sesión expiró. Inicia sesión para continuar.");
    } else {
      volverAlLogin(
        "No pudimos confirmar el resultado. Verifica el estado de la cuenta antes de reintentar.",
      );
    }
  } finally {
    eliminando = false;
    casilla.disabled = false;
    casilla.checked = false;
    actualizarBoton();
  }
});

botonEntrar.disabled = false;
actualizarBoton();
