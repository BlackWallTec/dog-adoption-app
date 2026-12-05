import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { obtenerResumenDonativos } from "./resumenDonativos.js";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

test("obtiene el total agregado con la sesión de la web", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ totalPendientes: 7 }),
  });

  await expect(obtenerResumenDonativos()).resolves.toBe(7);
  expect(fetchMock).toHaveBeenCalledWith("/api/donativos/pendientes/resumen", {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
});

test.each([
  [401, "NO_AUTENTICADO"],
  [403, "SIN_PERMISOS"],
])("distingue el error de acceso %i", async (status, mensaje) => {
  fetchMock.mockResolvedValue({ ok: false, status });

  await expect(obtenerResumenDonativos()).rejects.toThrow(mensaje);
});

test("rechaza una respuesta que no contiene un conteo válido", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ donativos: [{ id: 1 }] }),
  });

  await expect(obtenerResumenDonativos()).rejects.toThrow(
    "La respuesta del resumen de donativos tiene un formato inválido.",
  );
});
