import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import {
  cargarArchivosCsfYEnviarCorreo,
  obtenerDetalleSolicitudCfdi,
  obtenerSolicitudesCfdiPendientes,
  reintentarEnvioCsf,
} from "./adminSolicitudesCsf.js";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

test("consulta la bandeja con cookie de sesión y sin caché", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: async () => [],
  });

  await expect(obtenerSolicitudesCfdiPendientes()).resolves.toEqual([]);
  expect(fetchMock).toHaveBeenCalledWith("/api/donativos/admin/solicitudes-cfdi", {
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
});

test("consulta solo el detalle seleccionado", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: async () => ({ datos_fiscales: { constancia_url: "https://storage.example/csf" } }),
  });

  await obtenerDetalleSolicitudCfdi("solicitud-1");
  expect(fetchMock).toHaveBeenCalledWith("/api/donativos/admin/solicitudes-cfdi/solicitud-1", {
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
});

test("rechaza enlaces de constancia que no usan HTTPS", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: async () => ({ datos_fiscales: { constancia_url: "javascript:alert(1)" } }),
  });

  await expect(obtenerDetalleSolicitudCfdi("solicitud-1")).rejects.toThrow(
    "La URL de la constancia fiscal no es segura.",
  );
});

test("envía PDF y XML como multipart usando la sesión administrativa", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 201,
    headers: { get: () => "application/json" },
    json: async () => ({ almacenado: true, correo: { estado: "Enviado" } }),
  });
  const pdf = new Blob(["%PDF-1.7"], { type: "application/pdf" });
  const xml = new Blob(["<cfdi/>"], { type: "application/xml" });

  await expect(cargarArchivosCsfYEnviarCorreo("solicitud-1", pdf, xml)).resolves.toEqual({
    almacenado: true,
    correo: { estado: "Enviado" },
  });

  const [url, opciones] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/donativos/admin/solicitudes-cfdi/solicitud-1/cargar-cfdi");
  expect(opciones).toMatchObject({
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  expect(opciones.body).toBeInstanceOf(FormData);
  expect(opciones.body.get("pdf").name).toBe("CSF.pdf");
  expect(opciones.body.get("xml").name).toBe("CSF.xml");
});

test("permite reintentar solo el envío de correo de archivos ya guardados", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: async () => ({ almacenado: true, correo: { estado: "Enviado" } }),
  });

  await reintentarEnvioCsf("solicitud-1");

  expect(fetchMock).toHaveBeenCalledWith(
    "/api/donativos/admin/solicitudes-cfdi/solicitud-1/reintentar-correo",
    {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
    },
  );
});

test("envía ambos archivos nuevos al endpoint de reemplazo", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: async () => ({ almacenado: true, correo: { estado: "Enviado" } }),
  });
  const pdf = new Blob(["nuevo pdf"], { type: "application/pdf" });
  const xml = new Blob(["nuevo xml"], { type: "application/xml" });

  await cargarArchivosCsfYEnviarCorreo("solicitud-1", pdf, xml, true);

  const [url, opciones] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/donativos/admin/solicitudes-cfdi/solicitud-1/reemplazar-archivos");
  expect(await opciones.body.get("pdf").text()).toBe("nuevo pdf");
  expect(await opciones.body.get("xml").text()).toBe("nuevo xml");
});

test("conserva los nombres de los archivos para que la API compruebe sus extensiones", async () => {
  fetchMock.mockResolvedValue({
    ok: false,
    status: 415,
    headers: { get: () => "application/json" },
    json: async () => ({ error: "El archivo XML debe tener extensión .xml." }),
  });
  const pdf = new File(["pdf"], "nuevo.pdf");
  const xml = new File(["xml"], "nuevo.txt");

  await expect(cargarArchivosCsfYEnviarCorreo("solicitud-1", pdf, xml, true)).rejects.toThrow(
    "El archivo XML debe tener extensión .xml.",
  );
  const formulario = fetchMock.mock.calls[0][1].body;
  expect(formulario.get("pdf").name).toBe("nuevo.pdf");
  expect(formulario.get("xml").name).toBe("nuevo.txt");
});

test("devuelve el estado de error del correo para habilitar el reintento en la vista", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 201,
    headers: { get: () => "application/json" },
    json: async () => ({
      almacenado: true,
      correo: { estado: "Error", mensaje: "No se pudo enviar el correo." },
    }),
  });
  const pdf = new Blob(["%PDF-1.7"], { type: "application/pdf" });
  const xml = new Blob(["<cfdi/>"], { type: "application/xml" });

  await expect(cargarArchivosCsfYEnviarCorreo("solicitud-1", pdf, xml)).resolves.toMatchObject({
    correo: { estado: "Error", mensaje: "No se pudo enviar el correo." },
  });
});
