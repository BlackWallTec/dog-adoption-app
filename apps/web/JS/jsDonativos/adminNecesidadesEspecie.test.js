import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  actualizarNecesidad,
  crearNecesidad,
  eliminarNecesidad,
  guardarContactoEntrega,
  obtenerEspecie,
} from "./adminNecesidadesEspecie.js";

const fetchMock = vi.fn();

function respuestaJson(status, cuerpo) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => "application/json" },
    json: async () => cuerpo,
  };
}

describe("necesidades en especie (admin)", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("consulta la lista y el contacto con la sesión web", async () => {
    fetchMock.mockResolvedValue(
      respuestaJson(200, {
        necesidades: [{ idNecesidad: "n-1", nombre: "Croquetas", categoria: "Alimento" }],
        contacto: { telefono: "5512345678", whatsapp: null, direccion: null },
      }),
    );

    const resultado = await obtenerEspecie();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/donativos/admin/especie",
      expect.objectContaining({ credentials: "same-origin" }),
    );
    expect(resultado.necesidades).toHaveLength(1);
    expect(resultado.contacto.telefono).toBe("5512345678");
    expect(resultado.contacto.fechaActualizacion).toBeNull();
  });

  it("deja el contacto en null si la API no lo manda", async () => {
    fetchMock.mockResolvedValue(respuestaJson(200, { necesidades: [] }));

    const { contacto } = await obtenerEspecie();

    expect(contacto).toEqual({
      telefono: null,
      whatsapp: null,
      direccion: null,
      fechaActualizacion: null,
    });
  });

  it("marca la sesión vencida con 401", async () => {
    fetchMock.mockResolvedValue(respuestaJson(401, { error: "No autenticado" }));

    await expect(obtenerEspecie()).rejects.toThrow("NO_AUTENTICADO");
  });

  it("marca la falta de permisos con 403", async () => {
    fetchMock.mockResolvedValue(respuestaJson(403, { error: "Prohibido" }));

    await expect(obtenerEspecie()).rejects.toThrow("SIN_PERMISOS");
  });

  it("crea un artículo con POST y regresa la necesidad", async () => {
    const necesidad = { idNecesidad: "n-1", nombre: "Cloro", categoria: "Limpieza" };
    fetchMock.mockResolvedValue(respuestaJson(201, { necesidad }));
    const datos = { nombre: "Cloro", descripcion: null, categoria: "Limpieza" };

    await expect(crearNecesidad(datos)).resolves.toEqual(necesidad);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/donativos/admin/especie/necesidades",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(datos),
      }),
    );
  });

  it("muestra el mensaje de la API cuando ya hay 50 artículos", async () => {
    fetchMock.mockResolvedValue(
      respuestaJson(409, { error: "Ya llegaste al máximo de 50 artículos." }),
    );

    await expect(
      crearNecesidad({ nombre: "Cloro", descripcion: null, categoria: "Limpieza" }),
    ).rejects.toThrow("Ya llegaste al máximo de 50 artículos.");
  });

  it("edita un artículo con PUT sobre su id", async () => {
    const necesidad = { idNecesidad: "n-1", nombre: "Cloro", categoria: "Limpieza" };
    fetchMock.mockResolvedValue(respuestaJson(200, { necesidad }));

    await actualizarNecesidad("n-1", { nombre: "Cloro", descripcion: null, categoria: "Limpieza" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/donativos/admin/especie/necesidades/n-1",
      expect.objectContaining({ method: "PUT", credentials: "same-origin" }),
    );
  });

  it("propaga el 404 cuando el artículo ya no existe", async () => {
    fetchMock.mockResolvedValue(respuestaJson(404, { error: "El artículo no existe." }));

    await expect(eliminarNecesidad("n-1")).rejects.toThrow("El artículo no existe.");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/donativos/admin/especie/necesidades/n-1",
      expect.objectContaining({ method: "DELETE", credentials: "same-origin" }),
    );
  });

  it("el DELETE no manda cuerpo ni Content-Type", async () => {
    fetchMock.mockResolvedValue(respuestaJson(200, { ok: true }));

    await expect(eliminarNecesidad("n-1")).resolves.toEqual({ ok: true });
    const [, opciones] = fetchMock.mock.calls[0];
    expect(opciones.body).toBeUndefined();
    expect(opciones.headers).toEqual({ Accept: "application/json" });
  });

  it("guarda el contacto con PUT", async () => {
    const contacto = { telefono: "5512345678", whatsapp: null, direccion: null };
    fetchMock.mockResolvedValue(respuestaJson(200, { contacto }));

    await expect(guardarContactoEntrega(contacto)).resolves.toEqual(contacto);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/donativos/admin/especie/contacto",
      expect.objectContaining({ method: "PUT", body: JSON.stringify(contacto) }),
    );
  });

  it("falla con un mensaje claro si la respuesta no es JSON", async () => {
    fetchMock.mockResolvedValue({
      status: 500,
      ok: false,
      headers: { get: () => "text/html" },
      json: async () => ({}),
    });

    await expect(obtenerEspecie()).rejects.toThrow(
      "La respuesta de donativos en especie no tiene un formato válido.",
    );
  });
});
