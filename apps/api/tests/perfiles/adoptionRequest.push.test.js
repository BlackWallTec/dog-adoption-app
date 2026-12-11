import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { leerContextoMock, resolverMock, notificarMock } = vi.hoisted(() => ({
  leerContextoMock: vi.fn(),
  resolverMock: vi.fn(),
  notificarMock: vi.fn(),
}));

vi.mock("../../src/modules/solicitudes/http/solicitud.model.js", () => ({ default: {} }));
vi.mock("../../src/modules/solicitudes/http/modelosSolicitudes/aceptarRechazar.model.js", () => ({
  getData: vi.fn(),
  resolverSolicitud: resolverMock,
}));
vi.mock(
  "../../src/modules/solicitudes/http/modelosSolicitudes/notificacionSolicitud.model.js",
  () => ({ leerContextoNotificacion: leerContextoMock }),
);
vi.mock("../../src/modules/solicitudes/http/notificarResolucion.js", () => ({
  notificarResolucion: notificarMock,
}));

vi.mock("../../src/modules/solicitudes/http/modelosSolicitudes/documentos.url.js", () => ({
  firmarUrlDocumento: vi.fn(),
}));

import { adoptionRequest } from "../../src/modules/solicitudes/http/solicitudAdmin.controller.js";

function crearRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

const contexto = { idUsuario: "cliente-1", idEstadoAnterior: "estado-A", nombrePerro: "Rocky" };
const reqCon = (body) => ({ params: { id: "solicitud-1" }, body });

describe("HU07 - hook de push en POST /solicitudes/admin/solicitudes/:id/resolucion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    leerContextoMock.mockResolvedValue(contexto);
    resolverMock.mockResolvedValue({ id_solicitud: "solicitud-1", id_estado: "estado-B" });
    notificarMock.mockResolvedValue(true);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("lee el contexto ANTES de resolver y notifica DESPUÉS, con la respuesta de siempre", async () => {
    const res = crearRes();

    await adoptionRequest(reqCon({ state: "aprobada" }), res);

    expect(leerContextoMock).toHaveBeenCalledWith("solicitud-1");
    expect(notificarMock).toHaveBeenCalledWith({
      contexto,
      state: "aprobada",
      idEstadoNuevo: "estado-B",
      comentario: null,
    });
    expect(leerContextoMock.mock.invocationCallOrder[0]).toBeLessThan(
      resolverMock.mock.invocationCallOrder[0],
    );
    expect(resolverMock.mock.invocationCallOrder[0]).toBeLessThan(
      notificarMock.mock.invocationCallOrder[0],
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: "Resolución guardada",
      data: { id_solicitud: "solicitud-1", id_estado: "estado-B" },
    });
  });

  it("la resolución sigue si no se pudo leer el contexto (sólo no notifica)", async () => {
    leerContextoMock.mockRejectedValue(new Error("db caída"));
    const res = crearRes();

    await adoptionRequest(reqCon({ state: "aprobada" }), res);

    expect(resolverMock).toHaveBeenCalled();
    expect(notificarMock).toHaveBeenCalledWith(expect.objectContaining({ contexto: null }));
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("responde 200 aunque la notificación no se haya enviado", async () => {
    notificarMock.mockResolvedValue(false);
    const res = crearRes();

    await adoptionRequest(reqCon({ state: "periodo_prueba" }), res);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("si resolver falla, responde 500 y no notifica", async () => {
    resolverMock.mockRejectedValue(new Error("db caída"));
    const res = crearRes();

    await adoptionRequest(reqCon({ state: "aprobada" }), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(notificarMock).not.toHaveBeenCalled();
  });

  it("un CONFLICT sigue respondiendo 409 y no notifica", async () => {
    resolverMock.mockRejectedValue(Object.assign(new Error("conflicto"), { code: "CONFLICT" }));
    const res = crearRes();

    await adoptionRequest(reqCon({ state: "aprobada" }), res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(notificarMock).not.toHaveBeenCalled();
  });

  it("una decisión inválida responde 400 sin leer ni notificar", async () => {
    const res = crearRes();

    await adoptionRequest(reqCon({ state: "otra_cosa" }), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(leerContextoMock).not.toHaveBeenCalled();
    expect(notificarMock).not.toHaveBeenCalled();
  });

  it("rechazar sin comentario sigue respondiendo 400", async () => {
    const res = crearRes();

    await adoptionRequest(reqCon({ state: "rechazada", comment: "  " }), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(resolverMock).not.toHaveBeenCalled();
  });
});
