// 1. Replace top mock lines (lines 3-5):
const { enviarAvisoMock } = vi.hoisted(() => ({ enviarAvisoMock: vi.fn() }));
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("../../src/utils/avisos.js", () => ({ enviarAviso: enviarAvisoMock }));

import {
  armarMensaje,
  debeNotificar,
  notificarResolucion,
} from "../../src/modules/solicitudes/http/notificarResolucion.js";

const contexto = { idUsuario: "cliente-1", idEstadoAnterior: "estado-A", nombrePerro: "Rocky" };

describe("HU07 - debeNotificar", () => {
  it.each([
    ["periodo_prueba", "estado-A", "estado-B", true],
    ["aprobada", "estado-A", "estado-B", true],
    ["rechazada", "estado-A", "estado-B", true],
    ["en_revision", "estado-A", "estado-B", false],
    ["aprobada", "estado-A", "estado-A", false],
    ["rechazada", "estado-A", "estado-A", false],
    ["aprobada", undefined, "estado-B", false],
    ["aprobada", "estado-A", undefined, false],
  ])("state=%s, antes=%s, después=%s → %s", (state, idEstadoAnterior, idEstadoNuevo, esperado) => {
    expect(debeNotificar({ state, idEstadoAnterior, idEstadoNuevo })).toBe(esperado);
  });
});

// 2. Replace the entire `describe("HU07 - notificarResolucion", ...)` block:
describe("HU07 - notificarResolucion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enviarAvisoMock.mockResolvedValue(true);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("envía aviso cuando la solicitud pasa a aprobada", async () => {
    const enviado = await notificarResolucion({
      contexto,
      state: "aprobada",
      idEstadoNuevo: "estado-B",
    });

    expect(enviado).toBe(true);
    expect(enviarAvisoMock).toHaveBeenCalledWith("cliente-1", {
      titulo: "Qariño Animal",
      cuerpo: "Actualización de solicitud de Rocky",
      detalle: undefined,
    });
  });

  it("no envía si el estado no cambió", async () => {
    const enviado = await notificarResolucion({
      contexto,
      state: "aprobada",
      idEstadoNuevo: "estado-A",
    });

    expect(enviado).toBe(false);
    expect(enviarAvisoMock).not.toHaveBeenCalled();
  });

  it("no envía para en_revision", async () => {
    await notificarResolucion({ contexto, state: "en_revision", idEstadoNuevo: "estado-B" });

    expect(enviarAvisoMock).not.toHaveBeenCalled();
  });

  it("no envía si no se pudo leer el contexto", async () => {
    const enviado = await notificarResolucion({
      contexto: null,
      state: "aprobada",
      idEstadoNuevo: "estado-B",
    });

    expect(enviado).toBe(false);
    expect(enviarAvisoMock).not.toHaveBeenCalled();
  });

  it("nunca lanza aunque el envío falle", async () => {
    enviarAvisoMock.mockRejectedValue(new Error("FCM caído"));

    await expect(
      notificarResolucion({ contexto, state: "rechazada", idEstadoNuevo: "estado-B" }),
    ).resolves.toBe(false);
  });

  it("el comentario del rechazo va sólo en la bandeja, no en la push", async () => {
    await notificarResolucion({
      contexto,
      state: "rechazada",
      idEstadoNuevo: "estado-B",
      comentario: "Falta tu INE",
    });

    const { cuerpo, detalle } = enviarAvisoMock.mock.calls[0][1];
    expect(cuerpo).not.toContain("INE");
    expect(detalle).toBe("Actualización de solicitud de Rocky. Comentario: Falta tu INE");
  });

  it("el texto nunca incluye el motivo del rechazo", async () => {
    await notificarResolucion({ contexto, state: "rechazada", idEstadoNuevo: "estado-B" });

    const { titulo, cuerpo } = enviarAvisoMock.mock.calls[0][1];
    expect(`${titulo} ${cuerpo}`).not.toMatch(/motivo|comentario|rechaz/i);
  });
});
