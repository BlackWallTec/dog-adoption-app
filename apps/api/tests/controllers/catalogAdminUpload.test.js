import { beforeEach, describe, expect, test, vi } from "vite-plus/test";

const { getTotalMultimediaBytes, getSignedUrlMock } = vi.hoisted(() => ({
  getTotalMultimediaBytes: vi.fn(),
  getSignedUrlMock: vi.fn(),
}));

vi.mock("../../src/config/supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn(), rpc: vi.fn() },
}));

vi.mock("../../src/config/r2Client.js", () => ({
  r2Client: { send: vi.fn() },
  R2_BUCKET_NAME: "bucket-test",
  R2_PUBLIC_URL: "https://cdn.test",
}));

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: getSignedUrlMock,
}));

vi.mock("../../src/modules/catalogo/http/modelosCatalogo/multimedia.model.js", () => ({
  default: { getTotalMultimediaBytes },
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/dog.model.js", () => ({
  default: {},
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/behaviour.model.js", () => ({
  default: {},
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/size.model.js", () => ({
  default: {},
}));
vi.mock("../../src/modules/catalogo/http/modelosCatalogo/breed.model.js", () => ({
  default: {},
}));

import {
  getUsoAlmacenamientoAdmin,
  obtenerUrlSubidaMultimedia,
} from "../../src/modules/catalogo/http/catalogAdmin.controller.js";

function crearRes() {
  return { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
}

const req = {
  body: {
    id_perro_temporal: "registro-123",
    nombreArchivo: "foto.webp",
    tipoMime: "image/webp",
    tamanoBytes: 100,
  },
};

describe("obtenerUrlSubidaMultimedia", () => {
  let res;

  beforeEach(() => {
    vi.clearAllMocks();
    getTotalMultimediaBytes.mockResolvedValue(0);
    getSignedUrlMock.mockResolvedValue("https://r2.test/signed-upload");
    res = crearRes();
  });

  test("rechaza con 507 si el total más el archivo excede 9.5 GiB", async () => {
    getTotalMultimediaBytes.mockResolvedValue(10_200_547_328 - 99);

    await obtenerUrlSubidaMultimedia(req, res);

    expect(getTotalMultimediaBytes).toHaveBeenCalledOnce();
    expect(getSignedUrlMock).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(507);
  });

  test("firma el PutObject por 300 segundos al no superar la cuota", async () => {
    getTotalMultimediaBytes.mockResolvedValue(10_200_547_328 - 100);

    await obtenerUrlSubidaMultimedia(req, res);

    expect(getSignedUrlMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        input: expect.objectContaining({
          Bucket: "bucket-test",
          ContentType: "image/webp",
          Key: expect.stringMatching(/^perros\/registro-123\/\d+_foto\.webp$/),
        }),
      }),
      { expiresIn: 300 },
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test("devuelve el uso, disponible y porcentaje de almacenamiento", async () => {
    getTotalMultimediaBytes.mockResolvedValue(12_582_912);

    await getUsoAlmacenamientoAdmin({}, res);

    expect(getTotalMultimediaBytes).toHaveBeenCalledOnce();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      usadoBytes: 12_582_912,
      limiteBytes: 10_200_547_328,
      disponibleBytes: 10_187_964_416,
      porcentaje: 0.12,
    });
  });

  test("responde 500 si hay registros sin tamaño calculado", async () => {
    getTotalMultimediaBytes.mockRejectedValue(
      Object.assign(new Error("sin tamaño"), { code: "MULTIMEDIA_TAMANO_NO_CALCULADO" }),
    );

    await getUsoAlmacenamientoAdmin({}, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: "Existen registros de multimedia sin tamaño calculado.",
    });
  });
});
