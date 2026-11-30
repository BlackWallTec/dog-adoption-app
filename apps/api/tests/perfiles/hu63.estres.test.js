// Prueba de estrés de HU63: muchas peticiones simultáneas contra las rutas reales de
// login y correo (router → controlador → servicio). La base de datos y Gmail se
// sustituyen por dobles en memoria, así que no se envían correos ni se toca Supabase.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import express from "express";
import request from "supertest";
import bcrypt from "bcryptjs";

const doble = vi.hoisted(() => {
  process.env.JWT_SECRET = "secreto-estres";
  process.env.MAIL_TRANSPORT = "gmail";
  process.env.SMTP_USER = "qarino@example.com";
  process.env.SMTP_PASS = "abcdefghijklmnop";
  process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example";
  process.env.UPSTASH_REDIS_REST_TOKEN = "token-de-prueba";
  return {
    usuarios: new Map(),
    desafios: new Map(),
    contrasenas: new Map(),
    correosEnviados: [],
    candados: new Map(),
    limites: new Map(),
  };
});

// Simula el SELECT … FOR UPDATE de las funciones SQL: una operación por cuenta a la vez.
function conCandado(id, operacion) {
  const anterior = doble.candados.get(id) ?? Promise.resolve();
  const actual = anterior.then(async () => {
    await new Promise((r) => setImmediate(r));
    return operacion();
  });
  doble.candados.set(
    id,
    actual.catch(() => {}),
  );
  return actual;
}

vi.mock("../../src/modules/perfiles/http/modelosPerfiles/user.model.js", () => ({
  default: {
    fetchByEmail: vi.fn(async (correo) => {
      await new Promise((r) => setImmediate(r));
      const usuario = doble.usuarios.get(correo);
      return usuario ? { ...usuario, contrasena: doble.contrasenas.get(usuario.id_usuario) } : null;
    }),
  },
}));

vi.mock("../../src/modules/perfiles/http/modelosPerfiles/correoMovil.model.js", () => {
  const clave = (id, tipo) => `${id}:${tipo}`;
  const consumir = (id, tipo, hash) => {
    const fila = doble.desafios.get(clave(id, tipo));
    if (!fila || fila.intentos >= 5) return false;
    if (fila.hash !== hash) {
      fila.intentos += 1;
      return false;
    }
    doble.desafios.delete(clave(id, tipo));
    return true;
  };
  return {
    default: {
      emitir: (id, tipo, hash) =>
        conCandado(id, () => {
          const previa = doble.desafios.get(clave(id, tipo));
          if (previa && Date.now() - previa.enviado < 60_000) return "espera";
          doble.desafios.set(clave(id, tipo), { hash, enviado: Date.now(), intentos: 0 });
          return "ok";
        }),
      confirmar: (id, hash) => conCandado(id, () => consumir(id, "confirmar", hash)),
      restablecer: (id, hash, hashContrasena) =>
        conCandado(id, () => {
          if (!consumir(id, "recuperar", hash)) return false;
          doble.contrasenas.set(id, hashContrasena);
          return true;
        }),
    },
  };
});

vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => ({
      sendMail: async (mensaje) => {
        await new Promise((r) => setImmediate(r));
        doble.correosEnviados.push({
          para: mensaje.to[0],
          codigo: mensaje.text.match(/\d{6}/)?.[0],
        });
        return { accepted: mensaje.to };
      },
    }),
  },
}));

// Limitador de Upstash simulado con una ventana en memoria.
vi.mock("@upstash/redis", () => ({ Redis: { fromEnv: () => ({}) } }));
vi.mock("@upstash/ratelimit", () => {
  class Ratelimit {
    constructor({ limiter, prefix }) {
      this.max = limiter.max;
      this.prefix = prefix;
    }
    async limit(id) {
      const clave = `${this.prefix}:${id}`;
      const usadas = (doble.limites.get(clave) ?? 0) + 1;
      doble.limites.set(clave, usadas);
      return {
        success: usadas <= this.max,
        limit: this.max,
        remaining: Math.max(0, this.max - usadas),
      };
    }
    static slidingWindow(max) {
      return { max };
    }
  }
  return { Ratelimit };
});

import correoMovilRouter from "../../src/modules/perfiles/http/correoMovil.router.js";
import { postLogin } from "../../src/modules/perfiles/http/auth.controller.js";

const app = express();
app.use(express.json());
app.post("/login", postLogin);
app.use("/correo-movil", correoMovilRouter);

const CONTRASENA = "Prueba1234";
const enParalelo = (n, crear) => Promise.all(Array.from({ length: n }, (_, i) => crear(i)));
const contar = (respuestas) =>
  respuestas.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {});

function crearCliente(i, { pendiente = false } = {}) {
  const usuario = {
    id_usuario: `cliente-${i}`,
    rol: "Cliente",
    correo_pendiente_desde: pendiente ? "2026-11-30T10:00:00Z" : null,
  };
  doble.usuarios.set(`cliente${i}@gmail.com`, usuario);
  return usuario;
}

describe("HU63 - prueba de estrés de login y correo", () => {
  let hashBase;

  beforeAll(async () => {
    hashBase = await bcrypt.hash(CONTRASENA, 4);
  });

  beforeEach(() => {
    doble.usuarios.clear();
    doble.desafios.clear();
    doble.contrasenas.clear();
    doble.candados.clear();
    doble.limites.clear();
    doble.correosEnviados.length = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function registrar(i, opciones) {
    const usuario = crearCliente(i, opciones);
    doble.contrasenas.set(usuario.id_usuario, hashBase);
    return usuario;
  }

  it("200 inicios de sesión simultáneos responden todos y sin errores 500", async () => {
    for (let i = 0; i < 100; i += 1) registrar(i);
    for (let i = 100; i < 120; i += 1) registrar(i, { pendiente: true });

    const respuestas = await enParalelo(200, (i) => {
      const n = i % 120;
      const contrasena = i % 4 === 3 ? "Incorrecta1" : CONTRASENA;
      return request(app)
        .post("/login")
        .set("x-client", "mobile")
        .send({ correo: `cliente${n}@gmail.com`, contrasena });
    });

    const esperados = { 200: 0, 401: 0, 403: 0 };
    for (let i = 0; i < 200; i += 1) {
      const n = i % 120;
      if (i % 4 === 3) esperados[401] += 1;
      else if (n >= 100) esperados[403] += 1;
      else esperados[200] += 1;
    }
    expect(contar(respuestas)).toEqual(esperados);
    for (const r of respuestas.filter((r) => r.status === 200)) {
      expect(r.body.token).toEqual(expect.any(String));
    }
  }, 30_000);

  it("100 reenvíos simultáneos de la misma cuenta mandan un solo correo", async () => {
    registrar(1, { pendiente: true });

    const respuestas = await enParalelo(100, () =>
      request(app).post("/correo-movil/reenviar").send({ correo: "cliente1@gmail.com" }),
    );

    expect(contar(respuestas)).toEqual({ 202: 100 });
    expect(new Set(respuestas.map((r) => r.body.message)).size).toBe(1);
    expect(doble.correosEnviados).toHaveLength(1);
  });

  it("300 recuperaciones simultáneas (la mitad de cuentas inexistentes) no revelan nada", async () => {
    for (let i = 0; i < 150; i += 1) registrar(i);

    const respuestas = await enParalelo(300, (i) =>
      request(app)
        .post("/correo-movil/recuperar")
        .send({ correo: `cliente${i}@gmail.com` }),
    );

    expect(contar(respuestas)).toEqual({ 202: 300 });
    expect(new Set(respuestas.map((r) => JSON.stringify(r.body))).size).toBe(1);
    expect(doble.correosEnviados).toHaveLength(150);
    expect(new Set(doble.correosEnviados.map((c) => c.para)).size).toBe(150);
  }, 30_000);

  it("50 restablecimientos simultáneos con el mismo código sólo cambian la contraseña una vez", async () => {
    registrar(1);
    await request(app).post("/correo-movil/recuperar").send({ correo: "cliente1@gmail.com" });
    const [{ codigo }] = doble.correosEnviados;

    const respuestas = await enParalelo(50, (i) =>
      request(app)
        .post("/correo-movil/restablecer")
        .send({
          correo: "cliente1@gmail.com",
          codigo,
          contrasena: `Nueva${1000 + i}`,
          confirmContrasena: `Nueva${1000 + i}`,
        }),
    );

    expect(contar(respuestas)).toEqual({ 200: 1, 400: 49 });
    for (const r of respuestas.filter((r) => r.status === 400)) {
      expect(r.body.code).toBe("INVALID_EMAIL_CODE");
    }
    const ganadora = respuestas.findIndex((r) => r.status === 200);
    const nueva = `Nueva${1000 + ganadora}`;
    const login = await request(app)
      .post("/login")
      .set("x-client", "mobile")
      .send({ correo: "cliente1@gmail.com", contrasena: nueva });
    expect(login.status).toBe(200);
  }, 30_000);

  it("una ráfaga de 40 códigos incorrectos bloquea el código real", async () => {
    registrar(1, { pendiente: true });
    await request(app).post("/correo-movil/reenviar").send({ correo: "cliente1@gmail.com" });
    const [{ codigo }] = doble.correosEnviados;
    const incorrecto = codigo === "000000" ? "111111" : "000000";

    const respuestas = await enParalelo(40, () =>
      request(app)
        .post("/correo-movil/confirmar")
        .send({ correo: "cliente1@gmail.com", codigo: incorrecto }),
    );
    expect(contar(respuestas)).toEqual({ 400: 40 });

    const real = await request(app)
      .post("/correo-movil/confirmar")
      .send({ correo: "cliente1@gmail.com", codigo });
    expect(real.status).toBe(400);
    expect(real.body.code).toBe("INVALID_EMAIL_CODE");
  });

  it("el limitador corta en 30 peticiones por IP cada 15 minutos", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const respuestas = [];
    for (let i = 0; i < 45; i += 1) {
      respuestas.push(
        await request(app).post("/correo-movil/recuperar").send({ correo: "nadie@gmail.com" }),
      );
    }

    expect(contar(respuestas)).toEqual({ 202: 30, 429: 15 });
    expect(respuestas.at(-1).headers["x-ratelimit-remaining"]).toBe("0");
  });
});
