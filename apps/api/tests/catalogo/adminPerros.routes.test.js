import { afterAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import request from "supertest";

const { getDogsMock, getTotalMultimediaBytesMock } = vi.hoisted(() => ({
  getDogsMock: vi.fn().mockResolvedValue([{ id_perro: "1", nombre: "Luna" }]),
  getTotalMultimediaBytesMock: vi.fn(),
}));

vi.mock("../../src/config/supabaseClient.js", () => ({
  supabase: {},
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { id_usuario: "x" }, error: null }) }),
      }),
    }),
  },
}));

vi.mock("../../src/config/r2Client.js", () => ({
  r2Client: { send: vi.fn() },
  R2_BUCKET_NAME: "bucket-test",
  R2_PUBLIC_URL: "https://cdn.test",
}));

vi.mock("../../src/modules/catalogo/http/modelosCatalogo/dog.model.js", () => ({
  default: { getDogsAdmin: getDogsMock },
}));

vi.mock("../../src/modules/catalogo/http/modelosCatalogo/multimedia.model.js", () => ({
  default: { getTotalMultimediaBytes: getTotalMultimediaBytesMock },
}));

import { router as catalogoRouter } from "../../src/modules/catalogo/index.js";

const JWT_SECRET_TEST = "test-secret-for-route-authorization";
const JWT_SECRET_ORIGINAL = process.env.JWT_SECRET;

function crearApp() {
  const app = express();
  app.use(cookieParser());
  app.use("/api/catalogo", catalogoRouter);
  return app;
}

function crearToken(rol) {
  return jwt.sign({ uuid: "test-user", rol }, JWT_SECRET_TEST, {
    algorithm: "HS256",
    expiresIn: "1m",
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.JWT_SECRET = JWT_SECRET_TEST;
  getTotalMultimediaBytesMock.mockResolvedValue(12_582_912);
});

afterAll(() => {
  if (JWT_SECRET_ORIGINAL === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = JWT_SECRET_ORIGINAL;
  }
});

describe("GET /api/catalogo/admin/perros pasa por la sesión existente", () => {
  it("no carga el listado si la web no manda la cookie", async () => {
    const response = await request(crearApp()).get("/api/catalogo/admin/perros");

    expect(response.status).toBe(401);
    expect(getDogsMock).not.toHaveBeenCalled();
  });

  it("no carga el listado si el header móvil no trae Bearer", async () => {
    const response = await request(crearApp())
      .get("/api/catalogo/admin/perros")
      .set("x-client", "mobile")
      .set("Cookie", `token=${crearToken("Administrador")}`);

    expect(response.status).toBe(401);
    expect(getDogsMock).not.toHaveBeenCalled();
  });

  it("rechaza a un cliente con sesión", async () => {
    const response = await request(crearApp())
      .get("/api/catalogo/admin/perros")
      .set("Cookie", `token=${crearToken("Cliente")}`);

    expect(response.status).toBe(403);
    expect(getDogsMock).not.toHaveBeenCalled();
  });

  it("carga el listado con la cookie de un administrador", async () => {
    const response = await request(crearApp())
      .get("/api/catalogo/admin/perros")
      .set("Cookie", `token=${crearToken("Administrador")}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([{ id_perro: "1", nombre: "Luna" }]);
  });

  it("carga el listado móvil con x-client y Authorization", async () => {
    const response = await request(crearApp())
      .get("/api/catalogo/admin/perros")
      .set("x-client", "mobile")
      .set("Authorization", `Bearer ${crearToken("Root")}`);

    expect(response.status).toBe(200);
    expect(getDogsMock).toHaveBeenCalledOnce();
  });
});

describe("GET /api/catalogo/admin/almacenamiento requiere sesión de administrador", () => {
  it("rechaza la petición sin sesión", async () => {
    const response = await request(crearApp()).get("/api/catalogo/admin/almacenamiento");

    expect(response.status).toBe(401);
    expect(getTotalMultimediaBytesMock).not.toHaveBeenCalled();
  });

  it("rechaza una sesión de cliente", async () => {
    const response = await request(crearApp())
      .get("/api/catalogo/admin/almacenamiento")
      .set("Cookie", `token=${crearToken("Cliente")}`);

    expect(response.status).toBe(403);
    expect(getTotalMultimediaBytesMock).not.toHaveBeenCalled();
  });

  it("devuelve el uso solo a una sesión de administrador", async () => {
    const response = await request(crearApp())
      .get("/api/catalogo/admin/almacenamiento")
      .set("Cookie", `token=${crearToken("Administrador")}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      usadoBytes: 12_582_912,
      limiteBytes: 10_200_547_328,
      disponibleBytes: 10_187_964_416,
      porcentaje: 0.12,
    });
    expect(getTotalMultimediaBytesMock).toHaveBeenCalledOnce();
  });
});
