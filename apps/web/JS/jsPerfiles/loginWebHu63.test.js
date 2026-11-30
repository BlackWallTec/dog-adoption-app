import { describe, expect, it, vi } from "vite-plus/test";
import {
  FORBIDDEN,
  INTERNAL,
  INVALID_CREDENTIALS,
  RATE_LIMITED,
  UNAUTHENTICATED,
} from "@qarino/shared/errores.js";
import { createPerfilesApi } from "./perfiles.api.js";

function respuesta(status, cuerpo = {}) {
  return { ok: status >= 200 && status < 300, status, json: vi.fn().mockResolvedValue(cuerpo) };
}

function api(...respuestas) {
  const fetchImpl = vi.fn();
  for (const r of respuestas) fetchImpl.mockResolvedValueOnce(r);
  return { fetchImpl, perfiles: createPerfilesApi({ fetchImpl }) };
}

const credenciales = { correo: "admin@gmail.com", contrasena: "Prueba1234" };

describe("HU63 - login web (panel administrativo)", () => {
  it("nunca manda el header x-client, así la API responde con cookie y no con token", async () => {
    const { fetchImpl, perfiles } = api(
      respuesta(200, { user: { uuid: "admin-1", rol: "Administrador" } }),
    );

    await perfiles.login(credenciales);

    const [, opciones] = fetchImpl.mock.calls[0];
    expect(opciones.headers).not.toHaveProperty("x-client");
    expect(opciones.credentials).toBe("include");
  });

  it("un 403 de cuenta sin confirmar llega como FORBIDDEN con su código", async () => {
    const { perfiles } = api(
      respuesta(403, { code: "EMAIL_NOT_CONFIRMED", error: "Confirma tu correo." }),
    );

    const error = await perfiles.login(credenciales).catch((e) => e);

    expect(error).toBeInstanceOf(FORBIDDEN);
    expect(error.code).toBe("EMAIL_NOT_CONFIRMED");
  });

  it("credenciales incorrectas llegan como INVALID_CREDENTIALS con mensaje para el usuario", async () => {
    const { perfiles } = api(respuesta(401, { code: "INVALID_CREDENTIALS" }));

    const error = await perfiles.login(credenciales).catch((e) => e);

    expect(error).toBeInstanceOf(INVALID_CREDENTIALS);
    expect(error.message).toBe("Correo o contraseña incorrectos.");
  });

  it("un 401 sin código (cuenta inexistente) llega como UNAUTHENTICATED", async () => {
    const { perfiles } = api(respuesta(401, { code: "UNAUTHENTICATED" }));

    await expect(perfiles.login(credenciales)).rejects.toBeInstanceOf(UNAUTHENTICATED);
  });

  it("un 429 del limitador avisa que espere", async () => {
    const { perfiles } = api(respuesta(429));

    const error = await perfiles.login(credenciales).catch((e) => e);

    expect(error).toBeInstanceOf(RATE_LIMITED);
    expect(error.message).toMatch(/demasiados intentos/i);
  });

  it("sin conexión muestra un error claro", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await createPerfilesApi({ fetchImpl })
      .login(credenciales)
      .catch((e) => e);

    expect(error).toBeInstanceOf(INTERNAL);
    expect(error.message).toMatch(/conectar/);
  });

  it("rechaza una respuesta 200 sin usuario válido", async () => {
    const { perfiles } = api(respuesta(200, { user: { uuid: "admin-1" } }));

    await expect(perfiles.login(credenciales)).rejects.toBeInstanceOf(INTERNAL);
  });
});
