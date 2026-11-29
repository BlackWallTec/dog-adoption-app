// Página pública de un perro: https://<dominio>/perro/<id>
// Consulta el endpoint público GET /api/catalogo/cliente/perros/:id (mismo dominio, sin sesión).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function idDeUrl(pathname) {
  const coincidencia = /^\/perro\/([^/]+)\/?$/.exec(pathname);
  return coincidencia && UUID.test(coincidencia[1]) ? coincidencia[1] : null;
}

const uno = (valor) => (Array.isArray(valor) ? valor[0] : valor);
const texto = (valor) => String(valor ?? "").trim();

export function datosDePerro(respuesta) {
  const perro = uno(respuesta?.data?.dog);
  if (!perro) return null;

  const caracteres = (respuesta.data.behavior?.perro_tiene_caracter ?? [])
    .map((fila) => texto(uno(fila?.caracter)?.nombre))
    .filter(Boolean);

  const foto = (respuesta.data.multimedia ?? []).find(
    (m) => m?.url && !/video/i.test(texto(m.tipo)) && /^https:\/\//i.test(m.url),
  );

  const datos = [
    perro.edad_aprox != null ? `${perro.edad_aprox} años` : "",
    texto(perro.sexo),
    texto(uno(perro.tamano)?.nombre),
    texto(uno(perro.raza)?.nombre),
    perro.esterilizado ? "Esterilizado" : "",
    perro.vacunado ? "Vacunado" : "",
    ...caracteres,
  ].filter(Boolean);

  return {
    nombre: texto(perro.nombre),
    descripcion: texto(perro.descripcion),
    cuidado: texto(perro.cuidado_especial),
    datos,
    foto: foto?.url ?? "",
  };
}

async function iniciar() {
  const estado = document.getElementById("estado");
  const id = idDeUrl(window.location.pathname);
  if (!id) {
    estado.textContent = "Este enlace no es válido.";
    return;
  }

  try {
    const res = await fetch(`/api/catalogo/cliente/perros/${id}`);
    if (!res.ok) throw new Error(String(res.status));
    const perro = datosDePerro(await res.json());
    if (!perro) {
      estado.textContent = "No encontramos a este perro. Puede que ya no esté disponible.";
      return;
    }

    document.title = `Conoce a ${perro.nombre} | Qariño Animal`;
    document.getElementById("nombre").textContent = perro.nombre;
    document.getElementById("descripcion").textContent = perro.descripcion;
    document.getElementById("cuidado").textContent = perro.cuidado
      ? `Cuidados especiales: ${perro.cuidado}`
      : "";
    const lista = document.getElementById("datos");
    for (const dato of perro.datos) {
      const li = document.createElement("li");
      li.textContent = dato;
      lista.append(li);
    }
    if (perro.foto) {
      const img = document.getElementById("foto");
      img.src = perro.foto;
      img.alt = `Foto de ${perro.nombre}`;
      img.hidden = false;
    }
    document.getElementById("abrirApp").href = `qarino://perro/${id}`;
    estado.hidden = true;
    document.getElementById("perro").hidden = false;
  } catch {
    estado.textContent = "No pudimos cargar la ficha. Intenta de nuevo en un momento.";
  }
}

if (typeof document !== "undefined") iniciar();
