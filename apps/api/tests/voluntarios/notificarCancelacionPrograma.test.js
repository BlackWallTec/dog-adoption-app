import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("../../src/utils/avisos.js", () => ({
  enviarAviso: vi.fn(),
}));

vi.mock("../../src/modules/voluntarios/http/modelosVoluntariado/inscripcion.model.js", () => ({
  getInscritosByProgramaModel: vi.fn(),
}));

import {
  armarMensajeCancelacion,
  notificarCancelacionPrograma,
} from "../../src/modules/voluntarios/http/notificarCancelacionPrograma.js";
import { enviarAviso } from "../../src/utils/avisos.js";
import { getInscritosByProgramaModel } from "../../src/modules/voluntarios/http/modelosVoluntariado/inscripcion.model.js";

const ID_PROGRAMA = "22222222-2222-4222-8222-222222222222";
const inscrito = (id) => ({ id_usuario: id, fecha_inscripcion: null, asistencia: null });
const programa = (cambios = {}) => ({
  idPrograma: ID_PROGRAMA,
  nombre: "Paseo de perros",
  motivoCancelacion: "Lluvia",
  ...cambios,
});

beforeEach(() => {
  vi.clearAllMocks();
  enviarAviso.mockResolvedValue(true);
});

describe("armarMensajeCancelacion (bloque 12)", () => {
  it("incluye el nombre del programa y el motivo", () => {
    expect(armarMensajeCancelacion({ nombre: "Paseo de perros", motivo: "Lluvia" })).toEqual({
      titulo: "Programa cancelado",
      cuerpo: 'El programa "Paseo de perros" fue cancelado. Motivo: Lluvia',
    });
  });

  it("sin motivo no deja 'Motivo:' vacío", () => {
    const { cuerpo } = armarMensajeCancelacion({ nombre: "Paseo", motivo: null });
    expect(cuerpo).toBe('El programa "Paseo" fue cancelado.');
  });

  it("un motivo solo de espacios cuenta como sin motivo", () => {
    const { cuerpo } = armarMensajeCancelacion({ nombre: "Paseo", motivo: "   " });
    expect(cuerpo).toBe('El programa "Paseo" fue cancelado.');
  });

  it("sin nombre usa un texto genérico", () => {
    const { cuerpo } = armarMensajeCancelacion({ nombre: undefined, motivo: "Lluvia" });
    expect(cuerpo).toBe("Un programa en el que estás inscrito fue cancelado. Motivo: Lluvia");
  });

  it("recorta nombres y motivos muy largos", () => {
    const { cuerpo } = armarMensajeCancelacion({
      nombre: "n".repeat(120),
      motivo: "m".repeat(500),
    });
    expect(cuerpo.includes("n".repeat(51))).toBe(false);
    expect(cuerpo.includes("m".repeat(201))).toBe(false);
  });
});

describe("notificarCancelacionPrograma (bloque 12)", () => {
  it("avisa a cada inscrito activo con el mismo mensaje", async () => {
    getInscritosByProgramaModel.mockResolvedValue([inscrito("u1"), inscrito("u2")]);

    const total = await notificarCancelacionPrograma(programa());

    const mensaje = {
      titulo: "Programa cancelado",
      cuerpo: 'El programa "Paseo de perros" fue cancelado. Motivo: Lluvia',
    };
    expect(total).toBe(2);
    expect(getInscritosByProgramaModel).toHaveBeenCalledWith(ID_PROGRAMA);
    expect(enviarAviso).toHaveBeenCalledTimes(2);
    expect(enviarAviso).toHaveBeenCalledWith("u1", mensaje);
    expect(enviarAviso).toHaveBeenCalledWith("u2", mensaje);
  });

  it("si no hay inscritos no manda nada", async () => {
    getInscritosByProgramaModel.mockResolvedValue([]);

    expect(await notificarCancelacionPrograma(programa())).toBe(0);
    expect(enviarAviso).toHaveBeenCalledTimes(0);
  });

  it("no avisa dos veces a la misma persona", async () => {
    getInscritosByProgramaModel.mockResolvedValue([inscrito("u1"), inscrito("u1")]);

    expect(await notificarCancelacionPrograma(programa())).toBe(1);
    expect(enviarAviso).toHaveBeenCalledTimes(1);
  });

  it("avisa a todos aunque sean más que un lote", async () => {
    const ids = Array.from({ length: 25 }, (_, i) => `u${i}`);
    getInscritosByProgramaModel.mockResolvedValue(ids.map(inscrito));

    expect(await notificarCancelacionPrograma(programa())).toBe(25);
    expect(enviarAviso).toHaveBeenCalledTimes(25);
  });

  it("si falla el aviso de una persona, las demás lo reciben", async () => {
    getInscritosByProgramaModel.mockResolvedValue([inscrito("u1"), inscrito("u2"), inscrito("u3")]);
    enviarAviso.mockImplementation((id) =>
      id === "u2" ? Promise.reject(new Error("FCM caído")) : Promise.resolve(true),
    );

    expect(await notificarCancelacionPrograma(programa())).toBe(3);
    expect(enviarAviso).toHaveBeenCalledTimes(3);
  });

  it("nunca lanza: si falla la consulta de inscritos regresa 0", async () => {
    getInscritosByProgramaModel.mockRejectedValue(new Error("BD caída"));

    expect(await notificarCancelacionPrograma(programa())).toBe(0);
    expect(enviarAviso).toHaveBeenCalledTimes(0);
  });

  it("sin programa o sin id no consulta nada", async () => {
    expect(await notificarCancelacionPrograma(null)).toBe(0);
    expect(await notificarCancelacionPrograma({})).toBe(0);
    expect(getInscritosByProgramaModel).toHaveBeenCalledTimes(0);
  });
});
