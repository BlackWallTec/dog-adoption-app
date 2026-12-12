import { rutaDe } from "../rutas.js";
import {
  actualizarNecesidad,
  crearNecesidad,
  eliminarNecesidad,
  guardarContactoEntrega,
  obtenerEspecie,
} from "./adminNecesidadesEspecie.js";
import {
  CATEGORIAS_ESPECIE,
  mensajeDeErrorEspecie,
  obtenerMensajeListaVaciaEspecie,
  prepararFilaNecesidad,
  validarContacto,
  validarNecesidad,
} from "./adminNecesidadesEspecie.utils.js";
import { formatearFecha } from "./adminDonativos.utils.js";

const mensajeAccion = document.getElementById("especie-mensaje");
const enlaceVolver = document.getElementById("especie-volver");
const tablaBody = document.getElementById("necesidades-body");
const contador = document.getElementById("necesidades-contador");
const botonAgregar = document.getElementById("necesidad-agregar");

const necesidadDialogo = document.getElementById("necesidad-dialogo");
const necesidadFormulario = document.getElementById("necesidad-formulario");
const necesidadTitulo = document.getElementById("necesidad-titulo");
const necesidadNombre = document.getElementById("necesidad-nombre");
const necesidadCategoria = document.getElementById("necesidad-categoria");
const necesidadDescripcion = document.getElementById("necesidad-descripcion");
const necesidadError = document.getElementById("necesidad-error");
const necesidadCancelar = document.getElementById("necesidad-cancelar");
const necesidadGuardar = document.getElementById("necesidad-guardar");

const eliminarDialogo = document.getElementById("eliminar-dialogo");
const eliminarFormulario = document.getElementById("eliminar-formulario");
const eliminarTexto = document.getElementById("eliminar-texto");
const eliminarError = document.getElementById("eliminar-error");
const eliminarCancelar = document.getElementById("eliminar-cancelar");
const eliminarConfirmar = document.getElementById("eliminar-confirmar");

const contactoFormulario = document.getElementById("contacto-formulario");
const contactoTelefono = document.getElementById("contacto-telefono");
const contactoWhatsapp = document.getElementById("contacto-whatsapp");
const contactoDireccion = document.getElementById("contacto-direccion");
const contactoError = document.getElementById("contacto-error");
const contactoActualizado = document.getElementById("contacto-actualizado");
const contactoGuardar = document.getElementById("contacto-guardar");

let necesidades = [];
// null = agregando; con id = editando ese artículo
let necesidadEnEdicion = null;
let necesidadAEliminar = null;
let guardadoEnCurso = false;
let eliminacionEnCurso = false;

if (enlaceVolver) enlaceVolver.href = rutaDe("donativos");

// Opciones del select a partir de la misma lista que valida
for (const categoria of CATEGORIAS_ESPECIE) {
  const opcion = document.createElement("option");
  opcion.value = categoria;
  opcion.textContent = categoria;
  necesidadCategoria?.append(opcion);
}

function mostrarMensajeAccion(mensaje, esError = false) {
  if (!mensajeAccion) return;
  mensajeAccion.textContent = mensaje;
  mensajeAccion.dataset.error = String(esError);
  mensajeAccion.hidden = false;
}

function mostrarMensajeTabla(mensaje) {
  if (!tablaBody) return;

  tablaBody.replaceChildren();

  const fila = document.createElement("tr");
  const celda = document.createElement("td");
  celda.colSpan = 5;
  celda.textContent = mensaje;
  fila.append(celda);
  tablaBody.append(fila);
}

function actualizarContador(total) {
  if (!contador) return;
  contador.textContent = `${total} artículo${total === 1 ? "" : "s"} publicado${total === 1 ? "" : "s"}`;
}

function crearBotonAccion(clase, icono, texto, idNecesidad) {
  const boton = document.createElement("button");
  boton.className = `donativo-accion ${clase}`;
  boton.type = "button";
  boton.dataset.idNecesidad = idNecesidad;
  const span = document.createElement("span");
  span.className = "material-symbols-rounded";
  span.setAttribute("aria-hidden", "true");
  span.textContent = icono;
  boton.append(span, texto);
  return boton;
}

function renderizarTabla() {
  if (!tablaBody) return;

  tablaBody.replaceChildren();

  const mensajeListaVacia = obtenerMensajeListaVaciaEspecie(necesidades);
  if (mensajeListaVacia) {
    mostrarMensajeTabla(mensajeListaVacia);
    return;
  }

  for (const necesidad of necesidades) {
    const fila = document.createElement("tr");
    const [nombre, categoria, descripcion, fecha] = prepararFilaNecesidad(necesidad);

    const celdaNombre = document.createElement("td");
    celdaNombre.textContent = nombre;

    const celdaCategoria = document.createElement("td");
    const etiqueta = document.createElement("span");
    etiqueta.className = "badge-estado badge-categoria";
    etiqueta.textContent = categoria;
    celdaCategoria.append(etiqueta);

    const celdaDescripcion = document.createElement("td");
    celdaDescripcion.textContent = descripcion;

    const celdaFecha = document.createElement("td");
    celdaFecha.textContent = fecha;

    const celdaAccion = document.createElement("td");
    celdaAccion.className = "donativo-acciones";
    celdaAccion.append(
      crearBotonAccion("necesidad-editar", "edit", "Editar", necesidad.idNecesidad),
      crearBotonAccion("necesidad-eliminar", "delete", "Eliminar", necesidad.idNecesidad),
    );

    fila.append(celdaNombre, celdaCategoria, celdaDescripcion, celdaFecha, celdaAccion);
    tablaBody.append(fila);
  }
}

function llenarContacto(contacto) {
  if (contactoTelefono) contactoTelefono.value = contacto.telefono ?? "";
  if (contactoWhatsapp) contactoWhatsapp.value = contacto.whatsapp ?? "";
  if (contactoDireccion) contactoDireccion.value = contacto.direccion ?? "";
  if (contactoActualizado) {
    contactoActualizado.textContent = contacto.fechaActualizacion
      ? `Última actualización: ${formatearFecha(contacto.fechaActualizacion)}`
      : "";
  }
}

async function cargarEspecie() {
  mostrarMensajeTabla("Cargando artículos...");

  try {
    const datos = await obtenerEspecie();
    necesidades = datos.necesidades;
    renderizarTabla();
    actualizarContador(necesidades.length);
    llenarContacto(datos.contacto);
  } catch (error) {
    console.error("Error al cargar donativos en especie:", error);

    if (error.message === "NO_AUTENTICADO") {
      mostrarMensajeTabla("Necesitas una sesión administrativa para consultar los donativos.");
    } else if (error.message === "SIN_PERMISOS") {
      mostrarMensajeTabla("Tu cuenta no tiene permisos para consultar los donativos.");
    } else {
      mostrarMensajeTabla("No fue posible cargar los artículos.");
    }

    if (contador) contador.textContent = "No se pudieron cargar los artículos.";
  }
}

function abrirDialogoNecesidad(necesidad = null) {
  necesidadEnEdicion = necesidad?.idNecesidad ?? null;
  necesidadFormulario.reset();
  necesidadError.hidden = true;

  if (necesidad) {
    necesidadTitulo.textContent = "Editar artículo";
    necesidadNombre.value = necesidad.nombre ?? "";
    necesidadCategoria.value = necesidad.categoria ?? "";
    necesidadDescripcion.value = necesidad.descripcion ?? "";
  } else {
    necesidadTitulo.textContent = "Agregar artículo";
  }

  necesidadDialogo.showModal();
  necesidadNombre.focus();
}

botonAgregar?.addEventListener("click", () => abrirDialogoNecesidad());

tablaBody?.addEventListener("click", (evento) => {
  const boton = evento.target.closest("[data-id-necesidad]");
  if (!boton || boton.disabled) return;

  const necesidad = necesidades.find((item) => item.idNecesidad === boton.dataset.idNecesidad);
  if (!necesidad) return;

  if (boton.classList.contains("necesidad-editar")) {
    abrirDialogoNecesidad(necesidad);
    return;
  }

  necesidadAEliminar = necesidad.idNecesidad;
  eliminarTexto.textContent = `¿Eliminar «${necesidad.nombre}»? El donante ya no lo verá en la app.`;
  eliminarError.hidden = true;
  eliminarDialogo.showModal();
  eliminarCancelar.focus();
});

necesidadCancelar?.addEventListener("click", () => necesidadDialogo.close());
necesidadDialogo?.addEventListener("cancel", (evento) => {
  if (guardadoEnCurso) evento.preventDefault();
});
necesidadDialogo?.addEventListener("close", () => {
  necesidadEnEdicion = null;
});

necesidadFormulario?.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (guardadoEnCurso) return;

  const { datos, error } = validarNecesidad({
    nombre: necesidadNombre.value,
    descripcion: necesidadDescripcion.value,
    categoria: necesidadCategoria.value,
  });
  if (error) {
    necesidadError.textContent = error;
    necesidadError.hidden = false;
    return;
  }

  necesidadError.hidden = true;
  guardadoEnCurso = true;
  necesidadCancelar.disabled = true;
  necesidadGuardar.disabled = true;
  necesidadGuardar.textContent = "Guardando...";

  try {
    if (necesidadEnEdicion) {
      await actualizarNecesidad(necesidadEnEdicion, datos);
      mostrarMensajeAccion("Artículo actualizado.");
    } else {
      await crearNecesidad(datos);
      mostrarMensajeAccion("Artículo agregado a la lista.");
    }
    necesidadDialogo.close();
    await cargarEspecie();
  } catch (errorGuardado) {
    necesidadError.textContent = mensajeDeErrorEspecie(
      errorGuardado,
      "No fue posible guardar el artículo.",
    );
    necesidadError.hidden = false;
  } finally {
    guardadoEnCurso = false;
    necesidadCancelar.disabled = false;
    necesidadGuardar.disabled = false;
    necesidadGuardar.textContent = "Guardar artículo";
  }
});

eliminarCancelar?.addEventListener("click", () => eliminarDialogo.close());
eliminarDialogo?.addEventListener("cancel", (evento) => {
  if (eliminacionEnCurso) evento.preventDefault();
});
eliminarDialogo?.addEventListener("close", () => {
  necesidadAEliminar = null;
});

eliminarFormulario?.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (eliminacionEnCurso || !necesidadAEliminar) return;

  eliminarError.hidden = true;
  eliminacionEnCurso = true;
  eliminarCancelar.disabled = true;
  eliminarConfirmar.disabled = true;
  eliminarConfirmar.textContent = "Eliminando...";

  try {
    await eliminarNecesidad(necesidadAEliminar);
    eliminarDialogo.close();
    mostrarMensajeAccion("Artículo eliminado.");
    await cargarEspecie();
  } catch (error) {
    eliminarError.textContent = mensajeDeErrorEspecie(
      error,
      "No fue posible eliminar el artículo.",
    );
    eliminarError.hidden = false;
  } finally {
    eliminacionEnCurso = false;
    eliminarCancelar.disabled = false;
    eliminarConfirmar.disabled = false;
    eliminarConfirmar.textContent = "Eliminar artículo";
  }
});

contactoFormulario?.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (contactoGuardar.disabled) return;

  const { datos, error } = validarContacto({
    telefono: contactoTelefono.value,
    whatsapp: contactoWhatsapp.value,
    direccion: contactoDireccion.value,
  });
  if (error) {
    contactoError.textContent = error;
    contactoError.hidden = false;
    return;
  }

  contactoError.hidden = true;
  contactoGuardar.disabled = true;
  contactoGuardar.textContent = "Guardando...";

  try {
    const contacto = await guardarContactoEntrega(datos);
    llenarContacto({ ...datos, ...contacto });
    mostrarMensajeAccion("Datos de entrega guardados.");
  } catch (errorGuardado) {
    contactoError.textContent = mensajeDeErrorEspecie(
      errorGuardado,
      "No fue posible guardar los datos de entrega.",
    );
    contactoError.hidden = false;
  } finally {
    contactoGuardar.disabled = false;
    contactoGuardar.textContent = "Guardar";
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const topbar = document.querySelector("admin-topbar");
  const titulo = topbar?.querySelector(".topbar-title");

  if (titulo) {
    titulo.textContent = "Donativos";
  }

  void cargarEspecie();
});
