import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { servicio } = vi.hoisted(() => ({
  servicio: { solicitar: vi.fn(), consumir: vi.fn() },
}));

vi.mock("../../src/modules/perfiles/services/correoMovil.service.js", () => ({
  servicioCorreoMovil: () => servicio,
}));

import {
  postConfirmar,
  postRecuperar,
  postReenviar,
  postRestablecer,
} from "../../src/modules/perfiles/http/correoMovil.controller.js";
import { BAD_REQUEST, ERROR_CODES, RATE_LIMITED } from "@qarino/shared/errores.js";

const GENERICO = { message: "Si la cuenta corresponde, recibirás un código en tu correo." };

function crearRes() {
  const res = {};
  res.set = vi.fn(() => res);
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

async function llamar(controlador, body) {
  const res = crearRes();
  await controlador({ body }, res);
  return { res, status: res.status.mock.calls[0][0], cuerpo: res.json.mock.calls[0][0] };
}

// Contrato HTTP que consume Android (CorreoDTO / UsuarioAPIservice).
describe("HU63 - endpoints de correo para Android", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    servicio.solicitar.mockResolvedValue(GENERICO);
    servicio.consumir.mockResolvedValue({ ok: true });
  });

  it.each([
    ["reenviar", postReenviar, "confirmar"],
    ["recuperar", postRecuperar, "recuperar"],
  ])("%s responde 202 con mensaje genérico y no se guarda en caché", async (_n, ctrl, tipo) => {
    const { res, status, cuerpo } = await llamar(ctrl, { correo: " Ana@Gmail.com " });

    expect(status).toBe(202);
    expect(cuerpo).toEqual(GENERICO);
    expect(res.set).toHaveBeenCalledWith("Cache-Control", "no-store");
    expect(servicio.solicitar).toHaveBeenCalledWith("ana@gmail.com", tipo);
  });

  it.each([[""], ["sin-arroba"], ["ana@otro.com"], [undefined]])(
    "rechaza el correo %s con 422 sin llamar al servicio",
    async (correo) => {
      const { status, cuerpo } = await llamar(postRecuperar, { correo });

      expect(status).toBe(422);
      expect(cuerpo).toHaveProperty("fields.correo");
      expect(servicio.solicitar).not.toHaveBeenCalled();
    },
  );

  it("confirmar responde 200 { ok: true }", async () => {
    const { status, cuerpo } = await llamar(postConfirmar, {
      correo: "ana@gmail.com",
      codigo: "123456",
    });

    expect(status).toBe(200);
    expect(cuerpo).toEqual({ ok: true });
    expect(servicio.consumir).toHaveBeenCalledWith("ana@gmail.com", "123456", "confirmar");
  });

  it("restablecer pasa la contraseña y su confirmación", async () => {
    const { status } = await llamar(postRestablecer, {
      correo: "ana@gmail.com",
      codigo: "123456",
      contrasena: "Nueva1234",
      confirmContrasena: "Nueva1234",
    });

    expect(status).toBe(200);
    expect(servicio.consumir).toHaveBeenCalledWith(
      "ana@gmail.com",
      "123456",
      "recuperar",
      "Nueva1234",
      "Nueva1234",
    );
  });

  it("un código inválido responde 400 INVALID_EMAIL_CODE", async () => {
    servicio.consumir.mockRejectedValue(
      new BAD_REQUEST("El código no es válido o venció.", ERROR_CODES.INVALID_EMAIL_CODE),
    );

    const { status, cuerpo } = await llamar(postConfirmar, {
      correo: "ana@gmail.com",
      codigo: "000000",
    });

    expect(status).toBe(400);
    expect(cuerpo).toMatchObject({ code: "INVALID_EMAIL_CODE" });
  });

  it("la espera entre códigos responde 429", async () => {
    servicio.solicitar.mockRejectedValue(new RATE_LIMITED("Espera un minuto."));

    const { status } = await llamar(postReenviar, { correo: "ana@gmail.com" });

    expect(status).toBe(429);
  });

  it("un error inesperado responde 500 sin detalles internos", async () => {
    servicio.consumir.mockRejectedValue(new Error("timeout de supabase"));

    const { status, cuerpo } = await llamar(postConfirmar, {
      correo: "ana@gmail.com",
      codigo: "123456",
    });

    expect(status).toBe(500);
    expect(JSON.stringify(cuerpo)).not.toContain("supabase");
  });
});
