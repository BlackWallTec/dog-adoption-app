// Carga por lote: lectura del CSV y template. Funciones puras (sin DOM).

export const COLUMNAS = [
  "nombre",
  "sexo",
  "raza",
  "tamano",
  "estado",
  "edad_aprox",
  "tamano_medida",
  "esterilizado",
  "vacunado",
  "descripcion",
  "cuidado_especial",
  "caracteristicas",
];
export const OBLIGATORIAS = ["nombre", "sexo", "raza", "tamano"];
export const MAX_FILAS = 50;
export const MAX_BYTES = 200 * 1024;

// "Tamaño " -> "tamano"
export function normalizarEncabezado(textoEncabezado) {
  return String(textoEncabezado)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

// Excel a veces guarda con ";" en vez de ",": se elige el que más aparezca en el encabezado.
function detectarSeparador(texto) {
  const primera = texto.split(/\r?\n/, 1)[0];
  const comas = (primera.match(/,/g) || []).length;
  const puntoYComa = (primera.match(/;/g) || []).length;
  return puntoYComa > comas ? ";" : ",";
}

// Texto CSV -> matriz de celdas. Respeta comillas ("a, b") y comillas dobles ("").
export function leerCsv(textoCrudo) {
  const texto = textoCrudo.replace(/^\uFEFF/, "");
  const separador = detectarSeparador(texto);
  const filas = [];
  let fila = [];
  let celda = "";
  let enComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enComillas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          celda += '"';
          i++;
        } else enComillas = false;
      } else celda += c;
    } else if (c === '"') {
      enComillas = true;
    } else if (c === separador) {
      fila.push(celda);
      celda = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = "";
    } else {
      celda += c;
    }
  }
  if (celda !== "" || fila.length > 0) {
    fila.push(celda);
    filas.push(fila);
  }
  return filas;
}

// Matriz -> [{ _linea, nombre, sexo, ... }] usando el encabezado. Revisa columnas y límites.
export function convertirAFilas(matriz) {
  if (matriz.length === 0) return { filas: [], errores: ["El archivo está vacío."] };

  const encabezados = matriz[0].map(normalizarEncabezado);
  const desconocidas = encabezados.filter((e) => e && !COLUMNAS.includes(e));
  const faltantes = OBLIGATORIAS.filter((c) => !encabezados.includes(c));
  const errores = [];
  if (desconocidas.length > 0) {
    errores.push(`Columnas que no existen en el template: ${desconocidas.join(", ")}.`);
  }
  if (faltantes.length > 0) {
    errores.push(`Faltan columnas obligatorias: ${faltantes.join(", ")}.`);
  }
  if (errores.length > 0) return { filas: [], errores };

  const filas = [];
  for (let i = 1; i < matriz.length; i++) {
    const valores = matriz[i];
    if (valores.every((v) => v.trim() === "")) continue; // fila vacía
    const fila = { _linea: i + 1 };
    encabezados.forEach((columna, j) => {
      if (columna) fila[columna] = (valores[j] ?? "").trim();
    });
    filas.push(fila);
  }

  if (filas.length === 0) errores.push("El archivo no tiene perros, solo el encabezado.");
  if (filas.length > MAX_FILAS) {
    errores.push(`Máximo ${MAX_FILAS} perros por archivo (el tuyo tiene ${filas.length}).`);
  }
  return { filas, errores };
}

function escaparCelda(valor) {
  const t = String(valor);
  return /[",;\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

// Template con BOM para que Excel respete acentos y ñ.
export function generarTemplate() {
  const ejemplos = [
    [
      "Bruno",
      "Macho",
      "Mestizo",
      "Mediano",
      "Disponible",
      "3",
      "50",
      "si",
      "no",
      "Juguetón y cariñoso",
      "Le teme a los truenos",
      "Juguetón|Tranquilo",
    ],
    ["Luna", "Hembra", "Labrador", "Grande", "En Tratamiento", "", "", "no", "si", "", "", ""],
  ];
  const lineas = [COLUMNAS, ...ejemplos].map((fila) => fila.map(escaparCelda).join(","));
  return "\uFEFF" + lineas.join("\r\n") + "\r\n";
}
