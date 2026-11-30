import { beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const { fetchByEmail } = vi.hoisted(() => ({ fetchByEmail: vi.fn() }));

vi.mock("../../src/modules/perfiles/http/modelosPerfiles/user.model.js", () => ({
  default: { fetchByEmail },
}));

import { postLogin } from "../../src/modules/perfiles/http/auth.controller.js";

const SECRETO = "secreto-de-prueba-login";
let hashCorrecto;

function crearReq(body, cliente) {
  return { body, get: (h) => (h.toLowerCase() === "x-client" ? cliente : undefined) };
}

function crearRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.cookie = vi.fn(() => res);
  return res;
}

function cuenta(extra = {}) {
  return {
    id_usuario: "cliente-1",
    rol: "Cliente",
    contrasena: hashCorrecto,
    correo_pendiente_desde: null,
    ...extra,
  };
}

describe("HU63 - inicio de sesión (web y Android)", () => {
  beforeAll(async () => {
    hashCorrecto = await bcrypt.hash("Prueba1234", 4);
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("JWT_SECRET", SECRETO);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it.each([
    [{}],
    [{ correo: "ana@gmail.com" }],
    [{ contrasena: "Prueba1234" }],
    [{ correo: 123, contrasena: "Prueba1234" }],
  ])("responde 400 si faltan datos: %o", async (body) => {
    const res = crearRes();

    await postLogin(crearReq(body), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(fetchByEmail).not.toHaveBeenCalled();
  });

  it("normaliza el correo antes de buscar la cuenta", async () => {
    fetchByEmail.mockResolvedValue(cuenta());

    await postLogin(crearReq({ correo: " Ana@GMAIL.com ", contrasena: "Prueba1234" }), crearRes());

    expect(fetchByEmail).toHaveBeenCalledWith("ana@gmail.com");
  });

  it("responde 401 si la cuenta no existe", async () => {
    fetchByEmail.mockResolvedValue(null);
    const res = crearRes();

    await postLogin(crearReq({ correo: "nadie@gmail.com", contrasena: "Prueba1234" }), res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it("responde 401 INVALID_CREDENTIALS con contraseña incorrecta", async () => {
    fetchByEmail.mockResolvedValue(cuenta());
    const res = crearRes();

    await postLogin(crearReq({ correo: "ana@gmail.com", contrasena: "Otra12345" }, "mobile"), res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json.mock.calls[0][0]).toMatchObject({ code: "INVALID_CREDENTIALS" });
  });

  it("bloquea con 403 EMAIL_NOT_CONFIRMED a un Cliente sin confirmar y no entrega token", async () => {
    fetchByEmail.mockResolvedValue(cuenta({ correo_pendiente_desde: "2026-11-29T10:00:00Z" }));
    const res = crearRes();

    await postLogin(crearReq({ correo: "ana@gmail.com", contrasena: "Prueba1234" }, "mobile"), res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json.mock.calls[0][0]).toMatchObject({ code: "EMAIL_NOT_CONFIRMED" });
    expect(res.json.mock.calls[0][0]).not.toHaveProperty("token");
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it("con contraseña incorrecta no revela que la cuenta está pendiente", async () => {
    fetchByEmail.mockResolvedValue(cuenta({ correo_pendiente_desde: "2026-11-29T10:00:00Z" }));
    const res = crearRes();

    await postLogin(crearReq({ correo: "ana@gmail.com", contrasena: "Otra12345" }, "mobile"), res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  it.each(["Administrador", "Root"])(
    "no aplica la confirmación de correo al rol %s",
    async (rol) => {
      fetchByEmail.mockResolvedValue(
        cuenta({ rol, id_usuario: `${rol}-1`, correo_pendiente_desde: "2026-11-29T10:00:00Z" }),
      );
      const res = crearRes();

      await postLogin(crearReq({ correo: "admin@gmail.com", contrasena: "Prueba1234" }), res);

      expect(res.status).toHaveBeenCalledWith(200);
    },
  );

  it("Android (x-client: mobile) recibe el token en el cuerpo y no cookie", async () => {
    fetchByEmail.mockResolvedValue(cuenta());
    const res = crearRes();

    await postLogin(crearReq({ correo: "ana@gmail.com", contrasena: "Prueba1234" }, "mobile"), res);

    expect(res.status).toHaveBeenCalledWith(200);
    const cuerpo = res.json.mock.calls[0][0];
    expect(cuerpo.user).toEqual({ uuid: "cliente-1", rol: "Cliente" });
    expect(jwt.verify(cuerpo.token, SECRETO)).toMatchObject({ uuid: "cliente-1", rol: "Cliente" });
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it("web recibe la sesión en cookie httpOnly y sin token en el cuerpo", async () => {
    fetchByEmail.mockResolvedValue(cuenta({ rol: "Administrador", id_usuario: "admin-1" }));
    const res = crearRes();

    await postLogin(crearReq({ correo: "admin@gmail.com", contrasena: "Prueba1234" }), res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0]).toEqual({ user: { uuid: "admin-1", rol: "Administrador" } });
    const [nombre, token, opciones] = res.cookie.mock.calls[0];
    expect(nombre).toBe("token");
    expect(jwt.verify(token, SECRETO)).toMatchObject({ uuid: "admin-1", rol: "Administrador" });
    expect(opciones).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(opciones.maxAge).toBe(6 * 60 * 60 * 1000);
  });

  it("el token del Cliente dura 72 horas", async () => {
    fetchByEmail.mockResolvedValue(cuenta());
    const res = crearRes();

    await postLogin(crearReq({ correo: "ana@gmail.com", contrasena: "Prueba1234" }, "mobile"), res);

    const { iat, exp } = jwt.decode(res.json.mock.calls[0][0].token);
    expect(exp - iat).toBe(72 * 60 * 60);
  });

  it("responde 500 sin filtrar detalles si falla la base", async () => {
    fetchByEmail.mockRejectedValue(new Error("conexión rechazada a la base"));
    const res = crearRes();

    await postLogin(crearReq({ correo: "ana@gmail.com", contrasena: "Prueba1234" }), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(JSON.stringify(res.json.mock.calls[0][0])).not.toContain("conexión rechazada");
  });
});
