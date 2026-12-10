const API_URL = "/api/donativos/admin/especie";

async function pedirEspecie(url, opciones = {}) {
  const respuesta = await fetch(url, {
    credentials: "same-origin",
    ...opciones,
    headers: {
      Accept: "application/json",
      ...(opciones.body ? { "Content-Type": "application/json" } : {}),
    },
  });

  if (respuesta.status === 401) throw new Error("NO_AUTENTICADO");
  if (respuesta.status === 403) throw new Error("SIN_PERMISOS");

  const contentType = respuesta.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error("La respuesta de donativos en especie no tiene un formato válido.");
  }

  const resultado = await respuesta.json();
  if (!respuesta.ok) {
    throw new Error(resultado?.error || `Error en donativos en especie: ${respuesta.status}`);
  }

  return resultado;
}

export async function obtenerEspecie() {
  const resultado = await pedirEspecie(API_URL);

  if (!Array.isArray(resultado?.necesidades)) {
    throw new Error("La respuesta de donativos en especie tiene un formato inválido.");
  }

  return {
    necesidades: resultado.necesidades,
    contacto: {
      telefono: resultado.contacto?.telefono ?? null,
      whatsapp: resultado.contacto?.whatsapp ?? null,
      direccion: resultado.contacto?.direccion ?? null,
      fechaActualizacion: resultado.contacto?.fechaActualizacion ?? null,
    },
  };
}

export async function crearNecesidad(datos) {
  const resultado = await pedirEspecie(`${API_URL}/necesidades`, {
    method: "POST",
    body: JSON.stringify(datos),
  });
  return resultado.necesidad;
}

export async function actualizarNecesidad(idNecesidad, datos) {
  const resultado = await pedirEspecie(
    `${API_URL}/necesidades/${encodeURIComponent(idNecesidad)}`,
    { method: "PUT", body: JSON.stringify(datos) },
  );
  return resultado.necesidad;
}

export async function eliminarNecesidad(idNecesidad) {
  return pedirEspecie(`${API_URL}/necesidades/${encodeURIComponent(idNecesidad)}`, {
    method: "DELETE",
  });
}

export async function guardarContactoEntrega(datos) {
  const resultado = await pedirEspecie(`${API_URL}/contacto`, {
    method: "PUT",
    body: JSON.stringify(datos),
  });
  return resultado.contacto;
}
