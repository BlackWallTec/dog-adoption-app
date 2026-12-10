// Carga por lote: valida las filas del CSV antes de guardar.
// recibe los catálogos ya consultados, así se puede probar sin Supabase.

export const MAX_FILAS_LOTE = 50;

const SEXOS = ["Macho", "Hembra"];
const ESTADOS_LOTE = ["Disponible", "En Tratamiento"];
const NOMBRE_MAX = 60;
const EDAD_MAX = 30;
const MEDIDA_MAX = 200;
const DESCRIPCION_MAX = 1000;
const CUIDADO_MAX = 500;

// "  Pastor ALEMÁN " -> "pastor aleman"
export function normalizar(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function texto(valor) {
  return valor === null || valor === undefined ? "" : String(valor).trim();
}

// Mapa nombre normalizado -> id, para buscar razas, tamaños y características.
function indicePorNombre(lista, campoId) {
  const indice = new Map();
  for (const item of lista ?? []) indice.set(normalizar(item.nombre), item[campoId]);
  return indice;
}

// Regresa la opción escrita "bonita" (ej. "Macho") o null si no existe.
function opcion(valor, opciones) {
  return opciones.find((o) => normalizar(o) === normalizar(valor)) ?? null;
}

// Vacío = false. Regresa null si no se entiende.
function booleano(valor) {
  const t = normalizar(valor);
  if (t === "") return false;
  if (["si", "true", "1"].includes(t)) return true;
  if (["no", "false", "0"].includes(t)) return false;
  return null;
}

// Vacío = null. Acepta "45,5" o "45.5". Regresa NaN si no es número.
function numero(valor) {
  const t = texto(valor).replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

export function validarLote(filas, { razas, tamanos, caracteres } = {}) {
  const errores = [];
  const perros = [];

  if (!Array.isArray(filas) || filas.length === 0) {
    return {
      errores: [{ fila: "-", campo: "archivo", mensaje: "El archivo no tiene perros." }],
      perros,
    };
  }
  if (filas.length > MAX_FILAS_LOTE) {
    return {
      errores: [
        { fila: "-", campo: "archivo", mensaje: `Máximo ${MAX_FILAS_LOTE} perros por archivo.` },
      ],
      perros,
    };
  }

  const idsRaza = indicePorNombre(razas, "id_raza");
  const idsTamano = indicePorNombre(tamanos, "id_tamano");
  const idsCaracter = indicePorNombre(caracteres, "id_caracter");

  filas.forEach((fila, i) => {
    // La web manda _linea (fila real del Excel). Si no viene: +2 porque la fila 1 es el encabezado.
    const numeroFila = Number.isInteger(fila?._linea) ? fila._linea : i + 2;
    const erroresAntes = errores.length;
    const error = (campo, mensaje) => errores.push({ fila: numeroFila, campo, mensaje });

    if (fila === null || typeof fila !== "object" || Array.isArray(fila)) {
      error("fila", "Fila no válida.");
      return;
    }

    const nombre = texto(fila.nombre);
    if (!nombre) error("nombre", "El nombre es obligatorio.");
    else if (nombre.length > NOMBRE_MAX)
      error("nombre", `El nombre no puede pasar de ${NOMBRE_MAX} caracteres.`);

    const sexo = opcion(fila.sexo, SEXOS);
    if (!texto(fila.sexo)) error("sexo", "El sexo es obligatorio.");
    else if (!sexo) error("sexo", `"${texto(fila.sexo)}" no es válido. Usa Macho o Hembra.`);

    const idRaza = idsRaza.get(normalizar(fila.raza));
    if (!texto(fila.raza)) error("raza", "La raza es obligatoria.");
    else if (!idRaza) error("raza", `La raza "${texto(fila.raza)}" no existe.`);

    const idTamano = idsTamano.get(normalizar(fila.tamano));
    if (!texto(fila.tamano)) error("tamano", "El tamaño es obligatorio.");
    else if (!idTamano) error("tamano", `El tamaño "${texto(fila.tamano)}" no existe.`);

    let estado = "Disponible";
    if (texto(fila.estado)) {
      estado = opcion(fila.estado, ESTADOS_LOTE);
      if (!estado)
        error("estado", `"${texto(fila.estado)}" no es válido. Usa Disponible o En Tratamiento.`);
    }

    const edad = numero(fila.edad_aprox);
    if (edad !== null && (!Number.isInteger(edad) || edad < 0 || edad > EDAD_MAX)) {
      error("edad_aprox", `La edad debe ser un entero entre 0 y ${EDAD_MAX}.`);
    }

    const medida = numero(fila.tamano_medida);
    if (medida !== null && (Number.isNaN(medida) || medida < 0 || medida > MEDIDA_MAX)) {
      error("tamano_medida", `La medida debe ser un número entre 0 y ${MEDIDA_MAX} cm.`);
    }

    const esterilizado = booleano(fila.esterilizado);
    if (esterilizado === null) error("esterilizado", "Escribe si o no.");

    const vacunado = booleano(fila.vacunado);
    if (vacunado === null) error("vacunado", "Escribe si o no.");

    const descripcion = texto(fila.descripcion);
    if (descripcion.length > DESCRIPCION_MAX) {
      error("descripcion", `La descripción no puede pasar de ${DESCRIPCION_MAX} caracteres.`);
    }

    const cuidado = texto(fila.cuidado_especial);
    if (cuidado.length > CUIDADO_MAX) {
      error("cuidado_especial", `El cuidado especial no puede pasar de ${CUIDADO_MAX} caracteres.`);
    }

    // "Juguetón|Tranquilo" o "Juguetón, Tranquilo"
    const caracteresPerro = [];
    const nombresCaracter = texto(fila.caracteristicas).split(/[|,]/).map(texto).filter(Boolean);
    for (const nombreCaracter of nombresCaracter) {
      const id = idsCaracter.get(normalizar(nombreCaracter));
      if (!id) error("caracteristicas", `La característica "${nombreCaracter}" no existe.`);
      else if (!caracteresPerro.includes(id)) caracteresPerro.push(id);
    }

    if (errores.length > erroresAntes) return; // esta fila tuvo errores

    // Misma forma que espera insert_full_dog (igual que el alta normal)
    perros.push({
      nombre,
      sexo,
      id_raza: idRaza,
      id_tamano: idTamano,
      estado,
      edad_aprox: edad,
      tamano_medida: medida,
      esterilizado,
      vacunado,
      descripcion: descripcion || null,
      cuidado_especial: cuidado || null,
      caracteres: caracteresPerro,
      multimedia: [],
    });
  });

  // Todo o nada: si hubo un solo error no se regresa ningún perro.
  return { errores, perros: errores.length > 0 ? [] : perros };
}
