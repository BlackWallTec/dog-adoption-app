import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import jwt from "jsonwebtoken";
import verificarToken from "../../src/middleware/is-auth.js";

process.env.JWT_SECRET = "secreto-de-prueba";

function crearRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

// req.get imita el comportamiento de Express: busca el header sin importar mayúsculas
function crearReq({ headers = {}, cookies } = {}) {
  const normalizados = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return { get: (nombre) => normalizados[nombre.toLowerCase()], cookies };
}

const claims = { uuid: "usuario-1", rol: "Administrador" };
const firmar = (payload = claims, opciones = {}) =>
  jwt.sign(payload, process.env.JWT_SECRET, { algorithm: "HS256", ...opciones });

describe("middleware is-auth (verificarToken)", () => {
  let next;

  beforeEach(() => {
    next = vi.fn();
  });

  it("web: acepta el token de la cookie, guarda los claims en req.user y continúa", () => {
    const req = crearReq({ cookies: { token: firmar() } });
    const res = crearRes();

    verificarToken(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toMatchObject(claims);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("móvil: lee el token del header Bearer cuando llega x-client: mobile", () => {
    const req = crearReq({
      headers: { "x-client": "mobile", Authorization: `bearer ${firmar()}` },
    });
    const res = crearRes();

    verificarToken(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toMatchObject(claims);
  });

  it("móvil: ignora la cookie, aunque sea válida, si no manda el Bearer", () => {
    const req = crearReq({
      headers: { "x-client": "mobile" },
      cookies: { token: firmar() },
    });
    const res = crearRes();

    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "No autenticado" });
    expect(next).not.toHaveBeenCalled();
  });

  it("responde 401 'No autenticado' si no hay token ni cookies", () => {
    const req = crearReq();
    const res = crearRes();

    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "No autenticado" });
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ["basura", () => "no-es-un-jwt"],
    ["firmado con otro secreto", () => jwt.sign(claims, "otro-secreto", { algorithm: "HS256" })],
    ["expirado", () => firmar(claims, { expiresIn: -10 })],
    ["con otro algoritmo (HS512)", () => firmar(claims, { algorithm: "HS512" })],
  ])("responde 401 'Token inválido o expirado' con un token %s", (_caso, crearToken) => {
    const req = crearReq({ cookies: { token: crearToken() } });
    const res = crearRes();

    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "Token inválido o expirado" });
    expect(next).not.toHaveBeenCalled();
    expect(req.user).toBeUndefined();
  });
});
