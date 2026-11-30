import { INTERNAL, errorFromHTTPStatus } from "@qarino/shared/errores.js";

// Mensajes para mostrar al usuario según el status HTTP
const MESSAGES = {
  400: "Revisa el correo y la contraseña.",
  401: "Correo o contraseña incorrectos.",
  403: "Tu cuenta no tiene acceso al panel administrativo.",
  404: "No encontramos tu perfil.",
  409: "Este correo ya está registrado. Inicia sesión con tu cuenta.",
  422: "Revisa los campos indicados.",
  429: "Has realizado demasiados intentos. Espera unos minutos y vuelve a intentarlo.",
};

// Mensajes por code o status para la gestión de administradores
const MENSAJES_LISTADO = {
  401: "Tu sesión terminó. Inicia sesión de nuevo.",
  403: "Solo Root puede consultar a los administradores.",
};

const MENSAJES_BAJA = {
  ADMIN_HAS_PROGRAMS:
    "Esta persona tiene programas de voluntariado a su cargo. Reasígnalos antes de eliminar la cuenta.",
  ACCOUNT_HAS_CFDI: "La cuenta tiene solicitudes de CFDI registradas y no puede eliminarse.",
  400: "La cuenta indicada no es válida.",
  401: "Tu sesión terminó. Inicia sesión de nuevo.",
  403: "No puedes eliminar esta cuenta.",
  404: "La cuenta ya no existe.",
  500: "No pudimos eliminar la cuenta. Inténtalo de nuevo.",
};

// Respuesta de error de la API ({ error, code, fields }) -> clase de errores.js
function toError(status, data, mensajes = MESSAGES) {
  const message =
    mensajes[data?.code] ||
    mensajes[status] ||
    "No pudimos completar la solicitud. Inténtalo más tarde.";
  const error = errorFromHTTPStatus(status, message, data?.fields, data?.code);
  error.status = status;
  return error;
}

export function createPerfilesApi({ fetchImpl = globalThis.fetch } = {}) {
  async function request(action, body, method = "POST", mensajes) {
    let response;
    try {
      response = await fetchImpl(`/api/perfiles/${action}`, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new INTERNAL("No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.");
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw toError(response.status, data, mensajes);

    if (
      ["login", "me", "register-admin"].includes(action) &&
      (!data?.user?.uuid || !data.user.rol)
    ) {
      throw new INTERNAL("No pudimos comprobar la sesión. Inténtalo de nuevo.");
    }
    if (action === "logout" && data?.ok !== true) {
      throw new INTERNAL("No pudimos confirmar el cierre de sesión.");
    }
    if (action === "profile" && (!data?.profile || typeof data.profile !== "object")) {
      throw new INTERNAL("No pudimos consultar tus datos. Inténtalo de nuevo.");
    }

    if (action === "administradores" && !Array.isArray(data?.administradores)) {
      throw new INTERNAL("No pudimos consultar a los administradores.");
    }
    if (action === "cuenta" && data?.ok !== true) {
      throw new INTERNAL("No pudimos confirmar la eliminación de la cuenta.");
    }

    return data;
  }

  return {
    login({ correo, contrasena }) {
      return request("login", { correo: correo.trim().toLowerCase(), contrasena });
    },
    // Sólo Root puede crear cuentas (rol Administrador)
    registerAdmin(values) {
      const payload = {
        nombre: values.nombre,
        apellidos: values.apellidos,
        correo:
          typeof values.correo === "string" ? values.correo.trim().toLowerCase() : values.correo,
        telefono: values.telefono,
        fecha_nacimiento: values.fecha_nacimiento,
        calle: values.calle,
        numero_exterior: values.numero_exterior,
        numero_interior: values.numero_interior,
        id_codigo_postal: values.id_codigo_postal,
        contrasena: values.contrasena,
        confirmContrasena: values.confirmContrasena,
        privacidad: values.privacidad,
      };

      return request("register-admin", payload);
    },
    getSession() {
      return request("me", undefined, "GET");
    },
    getProfile() {
      return request("profile", undefined, "GET");
    },
    getCodigosPostales(cp) {
      return request(`codigos-postales?cp=${encodeURIComponent(cp)}`, undefined, "GET");
    },
    logout() {
      return request("logout");
    },
    listarAdministradores() {
      return request("administradores", undefined, "GET", MENSAJES_LISTADO);
    },
    eliminarCuenta(id_usuario) {
      return request("cuenta", { confirmar: true, id_usuario }, "DELETE", MENSAJES_BAJA);
    },
  };
}

export const perfilesApi = createPerfilesApi();
