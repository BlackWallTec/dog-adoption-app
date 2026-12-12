import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

// Consulta encadenable; al final regresa lo que tenga "resultado"
const { supabaseAdmin, consulta, estado } = vi.hoisted(() => {
  const estado = { resultado: { data: null, error: null } };
  const consulta = {};
  for (const metodo of ["select", "insert", "update", "delete", "eq", "upsert"]) {
    consulta[metodo] = vi.fn(() => consulta);
  }
  consulta.maybeSingle = vi.fn(async () => estado.resultado);
  consulta.single = vi.fn(async () => estado.resultado);
  consulta.order = vi.fn(async () => estado.resultado);

  const supabaseAdmin = { from: vi.fn(() => consulta) };
  return { supabaseAdmin, consulta, estado };
});

vi.mock("../../src/config/supabaseClient.js", () => ({ supabaseAdmin }));

import NecesidadEspecieModel from "../../src/modules/donativos/http/modelosDonativos/necesidadEspecie.model.js";

const ID = "b2e87183-0b85-4840-a5e7-5eae19dce391";
const FILA = {
  id_necesidad: ID,
  nombre: "Croquetas",
  descripcion: null,
  categoria: "Alimento",
  fecha_actualizacion: "2026-12-09T10:00:00.000Z",
};
const NECESIDAD = {
  idNecesidad: ID,
  nombre: "Croquetas",
  descripcion: null,
  categoria: "Alimento",
  fechaActualizacion: "2026-12-09T10:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  estado.resultado = { data: null, error: null };
});

describe("NecesidadEspecieModel.listar", () => {
  it("ordena por fecha de registro y pasa a camelCase", async () => {
    estado.resultado = { data: [FILA], error: null };

    await expect(NecesidadEspecieModel.listar()).resolves.toEqual([NECESIDAD]);
    expect(supabaseAdmin.from).toHaveBeenCalledWith("necesidad_especie");
    expect(consulta.order).toHaveBeenCalledWith("fecha_registro", { ascending: true });
  });

  it("regresa lista vacía si no hay datos", async () => {
    await expect(NecesidadEspecieModel.listar()).resolves.toEqual([]);
  });

  it("propaga errores de almacenamiento", async () => {
    estado.resultado = { data: null, error: { message: "Fallo de conexión" } };
    await expect(NecesidadEspecieModel.listar()).rejects.toThrow(
      "Error al consultar las necesidades en especie: Fallo de conexión",
    );
  });
});

describe("NecesidadEspecieModel.contar", () => {
  it("regresa el total de artículos", async () => {
    estado.resultado = { count: 12, error: null };
    // aquí el select es lo último de la consulta
    consulta.select.mockImplementationOnce(async () => estado.resultado);
    await expect(NecesidadEspecieModel.contar()).resolves.toBe(12);
    expect(consulta.select).toHaveBeenCalledWith("id_necesidad", { count: "exact", head: true });
  });
});

describe("NecesidadEspecieModel.crear", () => {
  it("inserta el artículo y lo regresa en camelCase", async () => {
    estado.resultado = { data: FILA, error: null };
    const datos = { nombre: "Croquetas", descripcion: null, categoria: "Alimento" };

    await expect(NecesidadEspecieModel.crear(datos)).resolves.toEqual(NECESIDAD);
    expect(consulta.insert).toHaveBeenCalledWith(datos);
  });
});

describe("NecesidadEspecieModel.actualizar", () => {
  it("actualiza los datos y la fecha de actualización", async () => {
    estado.resultado = { data: FILA, error: null };
    const datos = { nombre: "Croquetas", descripcion: null, categoria: "Alimento" };

    await expect(NecesidadEspecieModel.actualizar(ID, datos)).resolves.toEqual(NECESIDAD);
    expect(consulta.update).toHaveBeenCalledWith({
      ...datos,
      fecha_actualizacion: expect.any(String),
    });
    expect(consulta.eq).toHaveBeenCalledWith("id_necesidad", ID);
  });

  it("regresa null si el artículo no existe", async () => {
    await expect(
      NecesidadEspecieModel.actualizar(ID, { nombre: "Croquetas", categoria: "Alimento" }),
    ).resolves.toBeNull();
  });
});

describe("NecesidadEspecieModel.eliminar", () => {
  it("regresa true si borró el artículo", async () => {
    estado.resultado = { data: { id_necesidad: ID }, error: null };

    await expect(NecesidadEspecieModel.eliminar(ID)).resolves.toBe(true);
    expect(consulta.delete).toHaveBeenCalled();
    expect(consulta.eq).toHaveBeenCalledWith("id_necesidad", ID);
  });

  it("regresa false si el artículo no existe", async () => {
    await expect(NecesidadEspecieModel.eliminar(ID)).resolves.toBe(false);
  });
});

describe("NecesidadEspecieModel contacto", () => {
  it("si no hay fila de contacto regresa todo en null", async () => {
    await expect(NecesidadEspecieModel.obtenerContacto()).resolves.toEqual({
      telefono: null,
      whatsapp: null,
      direccion: null,
      fechaActualizacion: null,
    });
    expect(supabaseAdmin.from).toHaveBeenCalledWith("contacto_entrega_especie");
    expect(consulta.eq).toHaveBeenCalledWith("id", 1);
  });

  it("guarda el contacto con upsert sobre la fila id = 1", async () => {
    estado.resultado = {
      data: {
        telefono: "5512345678",
        whatsapp: null,
        direccion: "Calle 1",
        fecha_actualizacion: "2026-12-09T10:00:00.000Z",
      },
      error: null,
    };

    await expect(
      NecesidadEspecieModel.guardarContacto({
        telefono: "5512345678",
        whatsapp: null,
        direccion: "Calle 1",
      }),
    ).resolves.toEqual({
      telefono: "5512345678",
      whatsapp: null,
      direccion: "Calle 1",
      fechaActualizacion: "2026-12-09T10:00:00.000Z",
    });
    expect(consulta.upsert).toHaveBeenCalledWith(
      {
        id: 1,
        telefono: "5512345678",
        whatsapp: null,
        direccion: "Calle 1",
        fecha_actualizacion: expect.any(String),
      },
      { onConflict: "id" },
    );
  });

  it("propaga errores al guardar el contacto", async () => {
    estado.resultado = { data: null, error: { message: "Fallo de conexión" } };
    await expect(
      NecesidadEspecieModel.guardarContacto({ telefono: null, whatsapp: null, direccion: null }),
    ).rejects.toThrow("Error al guardar el contacto de entrega: Fallo de conexión");
  });
});
