import { beforeEach, describe, expect, test, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getDogsAdmin: vi.fn(),
}));

vi.mock("../../src/config/supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn(), storage: { from: vi.fn() } },
}));
vi.mock("../../src/config/r2Client.js", () => ({
  r2Client: { send: vi.fn() },
  R2_BUCKET_NAME: "bucket-test",
  R2_PUBLIC_URL: "https://cdn.test",
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/dog.model.js", () => ({
  default: { getDogsAdmin: mocks.getDogsAdmin },
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/multimedia.model.js", () => ({
  default: {},
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/behaviour.model.js", () => ({
  default: {},
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/special.model.js", () => ({
  default: {},
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/size.model.js", () => ({
  default: {},
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/breed.model.js", () => ({
  default: {},
}));

import { getPerrosAdmin } from "../../src/modules/catalogo/http/catalogAdmin.controller.js";

function crearRes() {
  return { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
}

describe("HU19B: GET /api/catalogo/admin/perros", () => {
  let res;

  beforeEach(() => {
    vi.clearAllMocks();
    res = crearRes();
  });

  test("devuelve el listado de perros activos sin modificar la consulta", async () => {
    const perros = [{ id_perro: "1", nombre: "Luna", activo: true }];
    mocks.getDogsAdmin.mockResolvedValue(perros);

    await getPerrosAdmin({}, res);

    expect(mocks.getDogsAdmin).toHaveBeenCalledWith();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: perros });
  });

  test("un listado vacio sigue siendo una consulta exitosa", async () => {
    mocks.getDogsAdmin.mockResolvedValue([]);

    await getPerrosAdmin({}, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: [] });
  });

  test("si la consulta falla responde 500 y no inventa perros", async () => {
    mocks.getDogsAdmin.mockRejectedValue(new Error("sin conexión"));

    await getPerrosAdmin({}, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ success: false, message: "sin conexión" });
  });
});
