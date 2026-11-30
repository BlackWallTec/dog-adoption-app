import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { enviarPushMock } = vi.hoisted(() => ({ enviarPushMock: vi.fn() }));

vi.mock("../../src/modules/perfiles/index.js", () => ({ enviarPushAUsuario: enviarPushMock }));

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

describe("HU07 - armarMensaje", () => {
  it("usa el nombre del perro", () => {
    expect(armarMensaje("Rocky")).toEqual({
      titulo: "Qariño Animal",
      cuerpo: "Actualización de solicitud de Rocky",
    });
  });

  it.each([[null], [undefined], [""], ["   "], [42]])(
    "sin nombre utilizable (%j) usa el texto de respaldo",
    (nombre) => {
      expect(armarMensaje(nombre).cuerpo).toBe("Actualización de tu solicitud");
    },
  );

  it("recorta nombres muy largos", () => {
    const { cuerpo } = armarMensaje("A".repeat(200));

    expect(cuerpo).toBe(`Actualización de solicitud de ${"A".repeat(50)}`);
  });
});

describe("HU07 - notificarResolucion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enviarPushMock.mockResolvedValue({ enviados: 1, eliminados: 0 });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("envía la push al usuario de la solicitud cuando el estado cambió", async () => {
    const enviado = await notificarResolucion({
      contexto,
      state: "aprobada",
      idEstadoNuevo: "estado-B",
    });

    expect(enviado).toBe(true);
    expect(enviarPushMock).toHaveBeenCalledWith("cliente-1", {
      titulo: "Qariño Animal",
      cuerpo: "Actualización de solicitud de Rocky",
    });
  });

  it("no envía si el admin guarda el mismo estado", async () => {
    const enviado = await notificarResolucion({
      contexto,
      state: "aprobada",
      idEstadoNuevo: "estado-A",
    });

    expect(enviado).toBe(false);
    expect(enviarPushMock).not.toHaveBeenCalled();
  });

  it("no envía para en_revision", async () => {
    await notificarResolucion({ contexto, state: "en_revision", idEstadoNuevo: "estado-B" });

    expect(enviarPushMock).not.toHaveBeenCalled();
  });

  it("no envía si no se pudo leer el contexto", async () => {
    const enviado = await notificarResolucion({
      contexto: null,
      state: "aprobada",
      idEstadoNuevo: "estado-B",
    });

    expect(enviado).toBe(false);
    expect(enviarPushMock).not.toHaveBeenCalled();
  });

  it("nunca lanza aunque el envío falle", async () => {
    enviarPushMock.mockRejectedValue(new Error("FCM caído"));

    await expect(
      notificarResolucion({ contexto, state: "rechazada", idEstadoNuevo: "estado-B" }),
    ).resolves.toBe(false);
  });

  it("el texto nunca incluye el motivo del rechazo", async () => {
    await notificarResolucion({ contexto, state: "rechazada", idEstadoNuevo: "estado-B" });

    const { titulo, cuerpo } = enviarPushMock.mock.calls[0][1];
    expect(`${titulo} ${cuerpo}`).not.toMatch(/motivo|comentario|rechaz/i);
  });
});
