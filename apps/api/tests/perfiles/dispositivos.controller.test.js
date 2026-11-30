import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { ERROR_CODES } from "@qarino/shared/errores.js";

const { registrarMock, eliminarMock } = vi.hoisted(() => ({
  registrarMock: vi.fn(),
  eliminarMock: vi.fn(),
}));

vi.mock("../../src/modules/perfiles/http/modelosPerfiles/dispositivo.model.js", () => ({
  default: { registrar: registrarMock, eliminar: eliminarMock },
}));

import {
  deleteDispositivo,
  postDispositivo,
} from "../../src/modules/perfiles/http/dispositivos.controller.js";

function crearRes() {
  const res = {};
  res.set = vi.fn(() => res);
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.end = vi.fn(() => res);
  return res;
}

const reqCon = (body) => ({ user: { uuid: "cliente-1", rol: "Cliente" }, body });

describe("HU07 - POST /api/perfiles/dispositivos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("registra el token con el id del JWT, aunque el body traiga otro id_cliente", async () => {
    const res = crearRes();

    await postDispositivo(reqCon({ token_fcm: "token-abc", id_cliente: "otro-cliente" }), res);

    expect(registrarMock).toHaveBeenCalledWith("cliente-1", "token-abc");
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.json).not.toHaveBeenCalled();
  });

  it("recorta los espacios del token", async () => {
    await postDispositivo(reqCon({ token_fcm: "  token-abc  " }), crearRes());

    expect(registrarMock).toHaveBeenCalledWith("cliente-1", "token-abc");
  });

  it.each([
    ["falta", {}],
    ["es vacío", { token_fcm: "" }],
    ["son sólo espacios", { token_fcm: "   " }],
    ["no es texto", { token_fcm: 123 }],
    ["es demasiado largo", { token_fcm: "a".repeat(1025) }],
  ])("responde 422 cuando el token %s", async (_caso, body) => {
    const res = crearRes();

    await postDispositivo(reqCon(body), res);

    expect(res.status).toHaveBeenCalledWith(422);
    expect(JSON.stringify(res.json.mock.calls[0][0])).toContain(ERROR_CODES.VALIDATION);
    expect(registrarMock).not.toHaveBeenCalled();
  });

  it("responde 422 si la petición no trae body", async () => {
    const res = crearRes();

    await postDispositivo({ user: { uuid: "cliente-1" } }, res);

    expect(res.status).toHaveBeenCalledWith(422);
  });

  it("responde 500 si la base falla", async () => {
    registrarMock.mockRejectedValue(new Error("db caída"));
    const res = crearRes();

    await postDispositivo(reqCon({ token_fcm: "token-abc" }), res);

    expect(res.status).toHaveBeenCalledWith(500);
  });

  it("no guarda en caché la respuesta", async () => {
    const res = crearRes();

    await postDispositivo(reqCon({ token_fcm: "token-abc" }), res);

    expect(res.set).toHaveBeenCalledWith("Cache-Control", "no-store");
  });
});

describe("HU07 - DELETE /api/perfiles/dispositivos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("borra el token sólo de la cuenta del JWT", async () => {
    const res = crearRes();

    await deleteDispositivo(reqCon({ token_fcm: "token-abc", id_cliente: "otro-cliente" }), res);

    expect(eliminarMock).toHaveBeenCalledWith("cliente-1", "token-abc");
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it("responde 422 sin token y no toca la base", async () => {
    const res = crearRes();

    await deleteDispositivo(reqCon({}), res);

    expect(res.status).toHaveBeenCalledWith(422);
    expect(eliminarMock).not.toHaveBeenCalled();
  });

  it("responde 500 si la base falla", async () => {
    eliminarMock.mockRejectedValue(new Error("db caída"));
    const res = crearRes();

    await deleteDispositivo(reqCon({ token_fcm: "token-abc" }), res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
