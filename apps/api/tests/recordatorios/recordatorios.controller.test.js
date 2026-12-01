import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("../../src/modules/recordatorios/http/recordatorios.service.js", () => ({
  ejecutarRecordatorios: vi.fn(),
}));

import {
  ejecutar,
  secretoValido,
} from "../../src/modules/recordatorios/http/recordatorios.controller.js";
import { ejecutarRecordatorios } from "../../src/modules/recordatorios/http/recordatorios.service.js";

const SECRETO = "s3creto-largo-de-prueba";

const crearRes = () => {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
};
const crearReq = (authorization) => ({
  get: (nombre) => (nombre.toLowerCase() === "authorization" ? authorization : undefined),
});

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRON_SECRET = SECRETO;
  ejecutarRecordatorios.mockResolvedValue({ fecha: "2026-12-01", programas: {}, pruebas: {} });
});

afterEach(() => {
  delete process.env.CRON_SECRET;
});

describe("secretoValido (bloque 12)", () => {
  it("acepta sólo el secreto exacto", () => {
    expect(secretoValido(SECRETO, SECRETO)).toBe(true);
    expect(secretoValido(`${SECRETO}x`, SECRETO)).toBe(false);
    expect(secretoValido("", SECRETO)).toBe(false);
    expect(secretoValido(undefined, SECRETO)).toBe(false);
  });

  it("nunca acepta si no hay secreto esperado", () => {
    expect(secretoValido("", "")).toBe(false);
    expect(secretoValido(undefined, undefined)).toBe(false);
  });
});

describe("GET /recordatorios/ejecutar (bloque 12)", () => {
  it("con el secreto correcto ejecuta y responde 200", async () => {
    const res = crearRes();

    await ejecutar(crearReq(`Bearer ${SECRETO}`), res);

    expect(ejecutarRecordatorios).toHaveBeenCalledTimes(1);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { fecha: "2026-12-01", programas: {}, pruebas: {} },
    });
  });

  it("sin encabezado Authorization responde 401 y no ejecuta", async () => {
    const res = crearRes();

    await ejecutar(crearReq(undefined), res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(ejecutarRecordatorios).toHaveBeenCalledTimes(0);
  });

  it("con un secreto incorrecto responde 401 y no ejecuta", async () => {
    const res = crearRes();

    await ejecutar(crearReq("Bearer otro-secreto"), res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(ejecutarRecordatorios).toHaveBeenCalledTimes(0);
  });

  it("sin el prefijo Bearer responde 401", async () => {
    const res = crearRes();

    await ejecutar(crearReq(SECRETO), res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(ejecutarRecordatorios).toHaveBeenCalledTimes(0);
  });

  it("si CRON_SECRET no está definida, la ruta queda cerrada (503) aunque llegue un secreto vacío", async () => {
    delete process.env.CRON_SECRET;
    const res = crearRes();

    await ejecutar(crearReq("Bearer "), res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(ejecutarRecordatorios).toHaveBeenCalledTimes(0);
  });

  it("si la corrida falla responde 500 sin el mensaje interno del error", async () => {
    ejecutarRecordatorios.mockRejectedValue(new Error("detalle interno secreto"));
    const res = crearRes();

    await ejecutar(crearReq(`Bearer ${SECRETO}`), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(JSON.stringify(res.json.mock.calls[0][0]).includes("detalle interno")).toBe(false);
  });
});
