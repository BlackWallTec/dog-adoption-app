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

import { obtenerUrlSubidaMultimedia } from "../../src/modules/catalogo/http/catalogAdmin.controller.js";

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

  test("rechaza con 507 si el total más el archivo excede 9.5 GB", async () => {
    getTotalMultimediaBytes.mockResolvedValue(9_500_000_000 - 99);

    await obtenerUrlSubidaMultimedia(req, res);

    expect(getTotalMultimediaBytes).toHaveBeenCalledOnce();
    expect(getSignedUrlMock).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(507);
  });

  test("firma el PutObject por 300 segundos al no superar la cuota", async () => {
    getTotalMultimediaBytes.mockResolvedValue(9_500_000_000 - 100);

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
});
