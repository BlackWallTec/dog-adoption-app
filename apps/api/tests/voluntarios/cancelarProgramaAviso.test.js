import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

// Integración del controlador con el aviso: el controlador llama al aviso sólo si la
// cancelación sí se hizo, y un fallo del aviso no cambia la respuesta.
vi.mock("../../src/modules/voluntarios/http/modelosVoluntariado/programaEdicion.model.js", () => ({
  getProgramaParaEditar: vi.fn(),
  actualizarPrograma: vi.fn(),
  cancelarPrograma: vi.fn(),
  ahoraMexico: vi.fn(),
}));

vi.mock("../../src/modules/voluntarios/http/modelosVoluntariado/programaCreacion.model.js", () => ({
  obtenerEmpalmes: vi.fn(),
  combinarFechaHora: vi.fn(),
}));

vi.mock("../../src/modules/voluntarios/http/modelosVoluntariado/inscripcion.model.js", () => ({
  contarInscritosActivosModel: vi.fn(),
}));

vi.mock("../../src/modules/voluntarios/http/validacionPrograma.js", () => ({
  validarDatosPrograma: vi.fn(),
}));

vi.mock("../../src/modules/voluntarios/http/notificarCancelacionPrograma.js", () => ({
  notificarCancelacionPrograma: vi.fn(),
}));

import { cancelarPrograma } from "../../src/modules/voluntarios/http/programaEdicion.controller.js";
import * as EdicionModel from "../../src/modules/voluntarios/http/modelosVoluntariado/programaEdicion.model.js";
import { contarInscritosActivosModel } from "../../src/modules/voluntarios/http/modelosVoluntariado/inscripcion.model.js";
import { notificarCancelacionPrograma } from "../../src/modules/voluntarios/http/notificarCancelacionPrograma.js";

const ID_PROGRAMA = "22222222-2222-4222-8222-222222222222";
const programaCancelado = { idPrograma: ID_PROGRAMA, nombre: "Paseo", estado: "Cancelado" };

const crearRes = () => {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
};
const crearReq = (body = {}) => ({ params: { idPrograma: ID_PROGRAMA }, body });

beforeEach(() => {
  vi.clearAllMocks();
  contarInscritosActivosModel.mockResolvedValue(3);
  notificarCancelacionPrograma.mockResolvedValue(3);
});

describe("cancelarPrograma avisa a los inscritos (bloque 12)", () => {
  it("al cancelar, avisa con el programa ya cancelado y responde igual que antes", async () => {
    EdicionModel.cancelarPrograma.mockResolvedValue({
      ...programaCancelado,
      motivoCancelacion: "Lluvia",
    });
    const res = crearRes();

    await cancelarPrograma(crearReq({ motivo: "Lluvia" }), res);

    expect(notificarCancelacionPrograma).toHaveBeenCalledTimes(1);
    expect(notificarCancelacionPrograma).toHaveBeenCalledWith({
      ...programaCancelado,
      motivoCancelacion: "Lluvia",
    });
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: {
        programa: { ...programaCancelado, motivoCancelacion: "Lluvia" },
        inscritosActivos: 3,
      },
    });
  });

  it("si el programa ya no se podía cancelar (409), no avisa a nadie", async () => {
    EdicionModel.cancelarPrograma.mockResolvedValue(null);
    EdicionModel.getProgramaParaEditar.mockResolvedValue({ idPrograma: ID_PROGRAMA });
    const res = crearRes();

    await cancelarPrograma(crearReq({}), res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(notificarCancelacionPrograma).toHaveBeenCalledTimes(0);
  });

  it("si el programa no existe (404), no avisa a nadie", async () => {
    EdicionModel.cancelarPrograma.mockResolvedValue(null);
    EdicionModel.getProgramaParaEditar.mockResolvedValue(null);
    const res = crearRes();

    await cancelarPrograma(crearReq({}), res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(notificarCancelacionPrograma).toHaveBeenCalledTimes(0);
  });

  it("con un motivo inválido (400) no cancela ni avisa", async () => {
    const res = crearRes();

    await cancelarPrograma(crearReq({ motivo: "a".repeat(201) }), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(EdicionModel.cancelarPrograma).toHaveBeenCalledTimes(0);
    expect(notificarCancelacionPrograma).toHaveBeenCalledTimes(0);
  });
});
