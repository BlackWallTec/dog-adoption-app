import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { ERROR_CODES, INTERNAL } from "@qarino/shared/errores.js";

const { eliminarCuentaMock, fetchAdministradoresMock } = vi.hoisted(() => ({
  eliminarCuentaMock: vi.fn(),
  fetchAdministradoresMock: vi.fn(),
}));

vi.mock("../../src/modules/perfiles/http/modelosPerfiles/user.model.js", () => ({
  default: {
    eliminarCuenta: eliminarCuentaMock,
    fetchAdministradores: fetchAdministradoresMock,
  },
}));

import {
  deleteCuenta,
  getAdministradores,
} from "../../src/modules/perfiles/http/auth.controller.js";

const ROOT = { uuid: "11111111-1111-4111-8111-111111111111", rol: "Root" };
const CLIENTE = { uuid: "22222222-2222-4222-8222-222222222222", rol: "Cliente" };
const ADMIN_ID = "33333333-3333-4333-8333-333333333333";

function crearRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.clearCookie = vi.fn(() => res);
  return res;
}

async function borrar(user, body) {
  const res = crearRes();
  await deleteCuenta({ user, body }, res);
  return res;
}

describe("HU69 / HU69b - DELETE /api/perfiles/cuenta", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sin confirmar: true responde 400 y no toca la base", async () => {
    for (const body of [undefined, {}, { confirmar: "true" }, { id_usuario: ADMIN_ID }]) {
      const res = await borrar(ROOT, body);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].code).toBe(ERROR_CODES.BAD_REQUEST);
    }
    expect(eliminarCuentaMock).not.toHaveBeenCalled();
  });

  it("entrega el id a la base, aunque no tenga forma de UUID", async () => {
    eliminarCuentaMock.mockResolvedValue("ok");

    const res = await borrar(ROOT, { confirmar: true, id_usuario: "no-es-uuid" });

    expect(eliminarCuentaMock).toHaveBeenCalledWith(ROOT.uuid, "no-es-uuid");
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("Root borra a un Administrador: 200 y conserva su propia cookie", async () => {
    eliminarCuentaMock.mockResolvedValue("ok");

    const res = await borrar(ROOT, { confirmar: true, id_usuario: ADMIN_ID });

    expect(eliminarCuentaMock).toHaveBeenCalledWith(ROOT.uuid, ADMIN_ID);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ ok: true });
    expect(res.clearCookie).not.toHaveBeenCalled();
  });

  it("el Cliente se borra a sí mismo sin id: 200 y se limpia la cookie", async () => {
    eliminarCuentaMock.mockResolvedValue("ok");

    const res = await borrar(CLIENTE, { confirmar: true });

    expect(eliminarCuentaMock).toHaveBeenCalledWith(CLIENTE.uuid, CLIENTE.uuid);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.clearCookie).toHaveBeenCalledWith("token", expect.objectContaining({ path: "/" }));
  });

  it.each([
    ["prohibido", 403, ERROR_CODES.FORBIDDEN],
    ["no_existe", 404, ERROR_CODES.NOT_FOUND],
    ["tiene_cfdi", 409, ERROR_CODES.ACCOUNT_HAS_CFDI],
  ])("si la base devuelve %s responde %i con %s", async (resultado, status, code) => {
    eliminarCuentaMock.mockResolvedValue(resultado);

    const res = await borrar(ROOT, { confirmar: true, id_usuario: ADMIN_ID });

    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json.mock.calls[0][0].code).toBe(code);
    expect(res.clearCookie).not.toHaveBeenCalled();
  });

  it("si falla la base responde 500 sin exponer el detalle", async () => {
    eliminarCuentaMock.mockRejectedValue(new INTERNAL("Error al eliminar la cuenta"));

    const res = await borrar(ROOT, { confirmar: true, id_usuario: ADMIN_ID });

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      code: ERROR_CODES.INTERNAL,
      error: "Error interno del servidor",
    });
    expect(res.clearCookie).not.toHaveBeenCalled();
  });
});

describe("HU69b - GET /api/perfiles/administradores", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("devuelve el listado con el conteo de programas", async () => {
    const administradores = [
      {
        id_usuario: ADMIN_ID,
        nombre: "Luis",
        apellidos: "Gutiérrez",
        correo: "l@x.com",
        programas: 0,
      },
    ];
    fetchAdministradoresMock.mockResolvedValue(administradores);
    const res = crearRes();

    await getAdministradores({ user: ROOT }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ administradores });
  });

  it("si falla la base responde 500", async () => {
    fetchAdministradoresMock.mockRejectedValue(new INTERNAL("Error al consultar administradores"));
    const res = crearRes();

    await getAdministradores({ user: ROOT }, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
