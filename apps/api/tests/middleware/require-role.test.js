import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import requireRole from "../../src/middleware/require-role.js";

const ROLES = { ROOT: "Root", ADMIN: "Administrador", CLIENT: "Cliente" };

function crearRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

describe("middleware require-role (requireRole)", () => {
  let next;

  beforeEach(() => {
    next = vi.fn();
  });

  it("deja pasar cuando el rol del usuario está entre los permitidos", () => {
    const res = crearRes();

    requireRole(ROLES.ADMIN, ROLES.ROOT)({ user: { rol: ROLES.ROOT } }, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("responde 403 cuando el rol no está permitido (un Cliente no entra a rutas de admin)", () => {
    const res = crearRes();

    requireRole(ROLES.ADMIN, ROLES.ROOT)({ user: { rol: ROLES.CLIENT } }, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "No tienes permisos para esta acción" });
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ["no hay req.user", {}],
    ["req.user no trae rol", { user: {} }],
    ["el rol llega con otra capitalización", { user: { rol: "root" } }],
  ])("responde 403 cuando %s", (_caso, req) => {
    const res = crearRes();

    requireRole(ROLES.ROOT)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("sin roles configurados no autoriza a nadie", () => {
    const res = crearRes();

    requireRole()({ user: { rol: ROLES.ROOT } }, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
