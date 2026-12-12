import { afterAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import request from "supertest";

const { especieMock } = vi.hoisted(() => ({
  especieMock: {
    listar: vi.fn(),
    contar: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    eliminar: vi.fn(),
    obtenerContacto: vi.fn(),
    guardarContacto: vi.fn(),
  },
}));

// verificarToken encuentra la cuenta del token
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

vi.mock("../../src/modules/donativos/http/modelosDonativos/necesidadEspecie.model.js", () => ({
  default: especieMock,
}));

vi.mock("../../src/modules/donativos/http/modelosDonativos/donativo.model.js", () => ({
  default: {},
}));

vi.mock("../../src/modules/donativos/http/modelosDonativos/solicitudCfdi.model.js", () => ({
  default: {},
}));

vi.mock("../../src/modules/donativos/http/modelosDonativos/datosFiscales.model.js", () => ({
  default: {},
}));

import { router as donativosRouter } from "../../src/modules/donativos/index.js";

const JWT_SECRET_TEST = "test-secret-for-route-authorization";
const JWT_SECRET_ORIGINAL = process.env.JWT_SECRET;
const ID = "b2e87183-0b85-4840-a5e7-5eae19dce391";

const NECESIDAD = {
  idNecesidad: ID,
  nombre: "Croquetas",
  descripcion: "Para cachorro",
  categoria: "Alimento",
  fechaActualizacion: "2026-12-09T10:00:00.000Z",
};
const CONTACTO = {
  telefono: "5512345678",
  whatsapp: null,
  direccion: "Calle 1, Monterrey",
  fechaActualizacion: "2026-12-09T10:00:00.000Z",
};

function crearApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/donativos", donativosRouter);
  return app;
}

function crearToken(rol) {
  return jwt.sign({ uuid: "test-user", rol }, JWT_SECRET_TEST, {
    algorithm: "HS256",
    expiresIn: "1m",
  });
}

const comoAdmin = () => `token=${crearToken("Administrador")}`;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.JWT_SECRET = JWT_SECRET_TEST;
  especieMock.listar.mockResolvedValue([NECESIDAD]);
  especieMock.obtenerContacto.mockResolvedValue(CONTACTO);
  especieMock.contar.mockResolvedValue(0);
});

afterAll(() => {
  if (JWT_SECRET_ORIGINAL === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = JWT_SECRET_ORIGINAL;
  }
});

describe("HU43 - Necesidades en especie para el donante", () => {
  it("regresa la lista y el contacto sin fechas", async () => {
    const response = await request(crearApp())
      .get("/api/donativos/cliente/especie")
      .set("Cookie", `token=${crearToken("Cliente")}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        necesidades: [
          {
            idNecesidad: ID,
            nombre: "Croquetas",
            descripcion: "Para cachorro",
            categoria: "Alimento",
          },
        ],
        contacto: { telefono: "5512345678", whatsapp: null, direccion: "Calle 1, Monterrey" },
      },
    });
  });

  it("regresa el contacto en null si el refugio no lo ha publicado", async () => {
    especieMock.listar.mockResolvedValue([]);
    especieMock.obtenerContacto.mockResolvedValue({
      telefono: null,
      whatsapp: null,
      direccion: null,
      fechaActualizacion: null,
    });

    const response = await request(crearApp())
      .get("/api/donativos/cliente/especie")
      .set("Cookie", `token=${crearToken("Cliente")}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      necesidades: [],
      contacto: { telefono: null, whatsapp: null, direccion: null },
    });
  });

  it("rechaza la consulta si no hay sesión", async () => {
    const response = await request(crearApp()).get("/api/donativos/cliente/especie");

    expect(response.status).toBe(401);
    expect(especieMock.listar).not.toHaveBeenCalled();
  });

  it("rechaza a un administrador en la ruta del cliente", async () => {
    const response = await request(crearApp())
      .get("/api/donativos/cliente/especie")
      .set("Cookie", comoAdmin());

    expect(response.status).toBe(403);
  });

  it("responde 500 con el formato del cliente si falla la consulta", async () => {
    especieMock.listar.mockRejectedValue(new Error("Fallo"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(crearApp())
      .get("/api/donativos/cliente/especie")
      .set("Cookie", `token=${crearToken("Cliente")}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: "No fue posible consultar las necesidades del refugio.",
    });
  });
});

describe("HU52 - Protección de rutas de especie", () => {
  const RUTAS_ADMIN = [
    ["get", "/api/donativos/admin/especie"],
    ["post", "/api/donativos/admin/especie/necesidades"],
    ["put", `/api/donativos/admin/especie/necesidades/${ID}`],
    ["delete", `/api/donativos/admin/especie/necesidades/${ID}`],
    ["put", "/api/donativos/admin/especie/contacto"],
  ];

  it.each(RUTAS_ADMIN)("%s %s sin token regresa 401", async (metodo, ruta) => {
    const response = await request(crearApp())[metodo](ruta);

    expect(response.status).toBe(401);
  });

  it.each(RUTAS_ADMIN)("%s %s con un cliente regresa 403", async (metodo, ruta) => {
    const response = await request(crearApp())
      [metodo](ruta)
      .set("Cookie", `token=${crearToken("Cliente")}`);

    expect(response.status).toBe(403);
    expect(especieMock.crear).not.toHaveBeenCalled();
    expect(especieMock.guardarContacto).not.toHaveBeenCalled();
  });
});

describe("HU52 - Administrar necesidades en especie", () => {
  it("regresa la lista y el contacto con fechas", async () => {
    const response = await request(crearApp())
      .get("/api/donativos/admin/especie")
      .set("Cookie", `token=${crearToken("Root")}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ necesidades: [NECESIDAD], contacto: CONTACTO });
  });

  it("agrega un artículo limpiando espacios y guardando la descripción vacía como null", async () => {
    especieMock.crear.mockResolvedValue({ ...NECESIDAD, descripcion: null });

    const response = await request(crearApp())
      .post("/api/donativos/admin/especie/necesidades")
      .set("Cookie", comoAdmin())
      .send({ nombre: "  Croquetas  ", descripcion: "   ", categoria: "Alimento" });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ necesidad: { ...NECESIDAD, descripcion: null } });
    expect(especieMock.crear).toHaveBeenCalledWith({
      nombre: "Croquetas",
      descripcion: null,
      categoria: "Alimento",
    });
  });

  it("no deja agregar más de 50 artículos", async () => {
    especieMock.contar.mockResolvedValue(50);

    const response = await request(crearApp())
      .post("/api/donativos/admin/especie/necesidades")
      .set("Cookie", comoAdmin())
      .send({ nombre: "Croquetas", categoria: "Alimento" });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/50 artículos/);
    expect(especieMock.crear).not.toHaveBeenCalled();
  });

  it("sí deja agregar el artículo 50", async () => {
    especieMock.contar.mockResolvedValue(49);
    especieMock.crear.mockResolvedValue(NECESIDAD);

    const response = await request(crearApp())
      .post("/api/donativos/admin/especie/necesidades")
      .set("Cookie", comoAdmin())
      .send({ nombre: "Croquetas", categoria: "Alimento" });

    expect(response.status).toBe(201);
  });

  it.each([
    ["nombre corto", { nombre: " a ", categoria: "Alimento" }, /nombre/],
    ["sin nombre", { categoria: "Alimento" }, /nombre/],
    ["nombre largo", { nombre: "x".repeat(81), categoria: "Alimento" }, /nombre/],
    ["categoría inválida", { nombre: "Croquetas", categoria: "Juguetes" }, /categoría/],
    ["sin categoría", { nombre: "Croquetas" }, /categoría/],
    [
      "descripción larga",
      { nombre: "Croquetas", categoria: "Alimento", descripcion: "x".repeat(301) },
      /descripción/,
    ],
  ])("rechaza %s con 400", async (_caso, body, mensaje) => {
    const response = await request(crearApp())
      .post("/api/donativos/admin/especie/necesidades")
      .set("Cookie", comoAdmin())
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(mensaje);
    expect(especieMock.crear).not.toHaveBeenCalled();
  });

  it("edita un artículo", async () => {
    especieMock.actualizar.mockResolvedValue({ ...NECESIDAD, categoria: "Otro" });

    const response = await request(crearApp())
      .put(`/api/donativos/admin/especie/necesidades/${ID}`)
      .set("Cookie", comoAdmin())
      .send({ nombre: "Croquetas", descripcion: "Para cachorro", categoria: "Otro" });

    expect(response.status).toBe(200);
    expect(response.body.necesidad.categoria).toBe("Otro");
    expect(especieMock.actualizar).toHaveBeenCalledWith(ID, {
      nombre: "Croquetas",
      descripcion: "Para cachorro",
      categoria: "Otro",
    });
  });

  it("responde 404 al editar un artículo que no existe", async () => {
    especieMock.actualizar.mockResolvedValue(null);

    const response = await request(crearApp())
      .put(`/api/donativos/admin/especie/necesidades/${ID}`)
      .set("Cookie", comoAdmin())
      .send({ nombre: "Croquetas", categoria: "Alimento" });

    expect(response.status).toBe(404);
  });

  it("valida los datos también al editar", async () => {
    const response = await request(crearApp())
      .put(`/api/donativos/admin/especie/necesidades/${ID}`)
      .set("Cookie", comoAdmin())
      .send({ nombre: "Croquetas", categoria: "Juguetes" });

    expect(response.status).toBe(400);
    expect(especieMock.actualizar).not.toHaveBeenCalled();
  });

  it("elimina un artículo", async () => {
    especieMock.eliminar.mockResolvedValue(true);

    const response = await request(crearApp())
      .delete(`/api/donativos/admin/especie/necesidades/${ID}`)
      .set("Cookie", comoAdmin());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
    expect(especieMock.eliminar).toHaveBeenCalledWith(ID);
  });

  it("responde 404 al eliminar un artículo que no existe", async () => {
    especieMock.eliminar.mockResolvedValue(false);

    const response = await request(crearApp())
      .delete(`/api/donativos/admin/especie/necesidades/${ID}`)
      .set("Cookie", comoAdmin());

    expect(response.status).toBe(404);
  });

  it.each([
    ["put", { nombre: "Croquetas", categoria: "Alimento" }],
    ["delete", undefined],
  ])("%s con un id que no es uuid regresa 400", async (metodo, body) => {
    const response = await request(crearApp())
      [metodo]("/api/donativos/admin/especie/necesidades/no-es-uuid")
      .set("Cookie", comoAdmin())
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Identificador de artículo inválido.");
    expect(especieMock.actualizar).not.toHaveBeenCalled();
    expect(especieMock.eliminar).not.toHaveBeenCalled();
  });
});

describe("HU52 - Datos para coordinar la entrega", () => {
  it("limpia los teléfonos y guarda el contacto", async () => {
    especieMock.guardarContacto.mockResolvedValue({
      telefono: "5512345678",
      whatsapp: "+525512345678",
      direccion: "Calle 1, Monterrey",
      fechaActualizacion: "2026-12-09T10:00:00.000Z",
    });

    const response = await request(crearApp())
      .put("/api/donativos/admin/especie/contacto")
      .set("Cookie", comoAdmin())
      .send({
        telefono: "(55) 1234-5678",
        whatsapp: "+52 55.1234.5678",
        direccion: "  Calle 1, Monterrey  ",
      });

    expect(response.status).toBe(200);
    expect(response.body.contacto.whatsapp).toBe("+525512345678");
    expect(especieMock.guardarContacto).toHaveBeenCalledWith({
      telefono: "5512345678",
      whatsapp: "+525512345678",
      direccion: "Calle 1, Monterrey",
    });
  });

  it("deja guardar el contacto vacío", async () => {
    especieMock.guardarContacto.mockResolvedValue({
      telefono: null,
      whatsapp: null,
      direccion: null,
      fechaActualizacion: "2026-12-09T10:00:00.000Z",
    });

    const response = await request(crearApp())
      .put("/api/donativos/admin/especie/contacto")
      .set("Cookie", comoAdmin())
      .send({ telefono: "", whatsapp: " ", direccion: "" });

    expect(response.status).toBe(200);
    expect(especieMock.guardarContacto).toHaveBeenCalledWith({
      telefono: null,
      whatsapp: null,
      direccion: null,
    });
  });

  it.each([
    ["teléfono con letras", { telefono: "55-ABC-5678" }, /teléfono/],
    ["teléfono corto", { telefono: "551234" }, /teléfono/],
    ["teléfono largo", { telefono: "55123456789012" }, /teléfono/],
    ["WhatsApp malo", { whatsapp: "12345" }, /WhatsApp/],
    ["dirección larga", { direccion: "x".repeat(301) }, /dirección/],
  ])("rechaza %s con 400", async (_caso, body, mensaje) => {
    const response = await request(crearApp())
      .put("/api/donativos/admin/especie/contacto")
      .set("Cookie", comoAdmin())
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(mensaje);
    expect(especieMock.guardarContacto).not.toHaveBeenCalled();
  });
});
