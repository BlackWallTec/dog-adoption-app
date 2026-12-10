import { expect, test } from "vite-plus/test";
import {
  CATEGORIAS_ESPECIE,
  limpiarTelefono,
  mensajeDeErrorEspecie,
  obtenerMensajeListaVaciaEspecie,
  prepararFilaNecesidad,
  validarContacto,
  validarNecesidad,
} from "./adminNecesidadesEspecie.utils.js";

test("las categorías son las mismas seis de la base de datos", () => {
  expect(CATEGORIAS_ESPECIE).toEqual([
    "Alimento",
    "Limpieza",
    "Medicamento",
    "Cobijas",
    "Material",
    "Otro",
  ]);
});

test("limpia espacios, guiones, puntos y paréntesis del teléfono", () => {
  expect(limpiarTelefono("(55) 1234-56.78")).toBe("5512345678");
  expect(limpiarTelefono("+52 55 1234 5678")).toBe("+525512345678");
  expect(limpiarTelefono("   ")).toBeNull();
  expect(limpiarTelefono(null)).toBeNull();
});

test("acepta un artículo válido y recorta los textos", () => {
  const { datos, error } = validarNecesidad({
    nombre: "  Croquetas  ",
    descripcion: "  Para perro adulto ",
    categoria: "Alimento",
  });

  expect(error).toBeUndefined();
  expect(datos).toEqual({
    nombre: "Croquetas",
    descripcion: "Para perro adulto",
    categoria: "Alimento",
  });
});

test("la descripción vacía se manda como null", () => {
  const { datos } = validarNecesidad({ nombre: "Cloro", descripcion: "  ", categoria: "Limpieza" });

  expect(datos.descripcion).toBeNull();
});

test("rechaza nombres de menos de 2 o más de 80 caracteres", () => {
  expect(validarNecesidad({ nombre: "a", categoria: "Otro" }).error).toBe(
    "El nombre debe tener entre 2 y 80 caracteres.",
  );
  expect(validarNecesidad({ nombre: "a".repeat(81), categoria: "Otro" }).error).toBe(
    "El nombre debe tener entre 2 y 80 caracteres.",
  );
  expect(validarNecesidad({ nombre: "a".repeat(80), categoria: "Otro" }).error).toBeUndefined();
});

test("rechaza categorías fuera de la lista", () => {
  expect(validarNecesidad({ nombre: "Juguetes", categoria: "Juguetes" }).error).toBe(
    "Selecciona una categoría de la lista.",
  );
  expect(validarNecesidad({ nombre: "Juguetes", categoria: "" }).error).toBe(
    "Selecciona una categoría de la lista.",
  );
});

test("rechaza descripciones de más de 300 caracteres", () => {
  const resultado = validarNecesidad({
    nombre: "Cobijas",
    descripcion: "a".repeat(301),
    categoria: "Cobijas",
  });

  expect(resultado.error).toBe("La descripción no puede pasar de 300 caracteres.");
});

test("el contacto puede quedar todo vacío", () => {
  const { datos, error } = validarContacto({ telefono: "", whatsapp: " ", direccion: "" });

  expect(error).toBeUndefined();
  expect(datos).toEqual({ telefono: null, whatsapp: null, direccion: null });
});

test("guarda los teléfonos ya limpios", () => {
  const { datos } = validarContacto({
    telefono: "55 1234 5678",
    whatsapp: "+52 (55) 1234-5678",
    direccion: "  Calle 1, Querétaro ",
  });

  expect(datos).toEqual({
    telefono: "5512345678",
    whatsapp: "+525512345678",
    direccion: "Calle 1, Querétaro",
  });
});

test("rechaza teléfonos y WhatsApp con formato inválido", () => {
  expect(validarContacto({ telefono: "12345" }).error).toContain("teléfono");
  expect(validarContacto({ telefono: "55-ABC-1234" }).error).toContain("teléfono");
  expect(validarContacto({ whatsapp: "12345678901234" }).error).toContain("WhatsApp");
});

test("rechaza direcciones de más de 300 caracteres", () => {
  expect(validarContacto({ direccion: "a".repeat(301) }).error).toBe(
    "La dirección no puede pasar de 300 caracteres.",
  );
});

test("prepara las cuatro columnas de un artículo", () => {
  const columnas = prepararFilaNecesidad({
    idNecesidad: "id-1",
    nombre: "Croquetas",
    descripcion: null,
    categoria: "Alimento",
    fechaActualizacion: "2026-12-09T12:00:00",
  });

  expect(columnas).toHaveLength(4);
  expect(columnas[0]).toBe("Croquetas");
  expect(columnas[1]).toBe("Alimento");
  expect(columnas[2]).toBe("—");
  expect(columnas[3]).toContain("2026");
});

test("muestra el mensaje de lista vacía solo si no hay artículos", () => {
  expect(obtenerMensajeListaVaciaEspecie([])).toBe("Todavía no hay artículos publicados.");
  expect(obtenerMensajeListaVaciaEspecie([{ nombre: "Cloro" }])).toBeNull();
});

test("traduce los errores de sesión y deja pasar el mensaje de la API", () => {
  expect(mensajeDeErrorEspecie(new Error("NO_AUTENTICADO"), "x")).toBe(
    "Tu sesión administrativa expiró. Inicia sesión nuevamente.",
  );
  expect(mensajeDeErrorEspecie(new Error("SIN_PERMISOS"), "x")).toBe(
    "Tu cuenta no tiene permisos para gestionar donativos.",
  );
  expect(mensajeDeErrorEspecie(new Error("Ya hay 50 artículos."), "x")).toBe(
    "Ya hay 50 artículos.",
  );
  expect(mensajeDeErrorEspecie(new Error(""), "No se pudo guardar.")).toBe("No se pudo guardar.");
});
