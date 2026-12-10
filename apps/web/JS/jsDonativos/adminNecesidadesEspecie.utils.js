import { formatearFecha } from "./adminDonativos.utils.js";

// Mismas categorías que acepta la base de datos (check de necesidad_especie)
export const CATEGORIAS_ESPECIE = [
  "Alimento",
  "Limpieza",
  "Medicamento",
  "Cobijas",
  "Material",
  "Otro",
];

const TELEFONO_VALIDO = /^\+?\d{10,13}$/;

// Quita espacios, guiones, puntos y paréntesis; "" queda como null
export function limpiarTelefono(valor) {
  const limpio = String(valor ?? "").replace(/[\s\-.()]/g, "");
  return limpio === "" ? null : limpio;
}

function textoOpcional(valor) {
  const texto = String(valor ?? "").trim();
  return texto === "" ? null : texto;
}

// Regresa los datos listos para la API o el primer error para el admin
export function validarNecesidad({ nombre, descripcion, categoria } = {}) {
  const nombreLimpio = String(nombre ?? "").trim();
  if (nombreLimpio.length < 2 || nombreLimpio.length > 80) {
    return { error: "El nombre debe tener entre 2 y 80 caracteres." };
  }

  if (!CATEGORIAS_ESPECIE.includes(categoria)) {
    return { error: "Selecciona una categoría de la lista." };
  }

  const descripcionLimpia = textoOpcional(descripcion);
  if (descripcionLimpia && descripcionLimpia.length > 300) {
    return { error: "La descripción no puede pasar de 300 caracteres." };
  }

  return {
    datos: { nombre: nombreLimpio, descripcion: descripcionLimpia, categoria },
  };
}

// Todo el contacto es opcional; si viene un número debe ser válido ya limpio
export function validarContacto({ telefono, whatsapp, direccion } = {}) {
  const telefonoLimpio = limpiarTelefono(telefono);
  if (telefonoLimpio && !TELEFONO_VALIDO.test(telefonoLimpio)) {
    return { error: "El teléfono debe tener de 10 a 13 dígitos (puede iniciar con +)." };
  }

  const whatsappLimpio = limpiarTelefono(whatsapp);
  if (whatsappLimpio && !TELEFONO_VALIDO.test(whatsappLimpio)) {
    return { error: "El WhatsApp debe tener de 10 a 13 dígitos (puede iniciar con +)." };
  }

  const direccionLimpia = textoOpcional(direccion);
  if (direccionLimpia && direccionLimpia.length > 300) {
    return { error: "La dirección no puede pasar de 300 caracteres." };
  }

  return {
    datos: { telefono: telefonoLimpio, whatsapp: whatsappLimpio, direccion: direccionLimpia },
  };
}

// Columnas de la tabla: nombre, categoría, descripción y última actualización
export function prepararFilaNecesidad(necesidad) {
  return [
    necesidad.nombre || "Sin nombre",
    necesidad.categoria || "Otro",
    necesidad.descripcion || "—",
    formatearFecha(necesidad.fechaActualizacion),
  ];
}

export function obtenerMensajeListaVaciaEspecie(necesidades) {
  return necesidades.length === 0 ? "Todavía no hay artículos publicados." : null;
}

// Traduce el error de la API a un mensaje para el admin
export function mensajeDeErrorEspecie(error, mensajePorDefecto) {
  if (error?.message === "NO_AUTENTICADO") {
    return "Tu sesión administrativa expiró. Inicia sesión nuevamente.";
  }
  if (error?.message === "SIN_PERMISOS") {
    return "Tu cuenta no tiene permisos para gestionar donativos.";
  }
  return error?.message || mensajePorDefecto;
}
