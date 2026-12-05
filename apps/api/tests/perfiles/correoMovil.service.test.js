import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import bcrypt from "bcryptjs";

vi.mock("../../src/modules/perfiles/http/modelosPerfiles/user.model.js", () => ({ default: {} }));
vi.mock("../../src/modules/perfiles/http/modelosPerfiles/correoMovil.model.js", () => ({
  default: {},
}));

import { crearCorreoMovil } from "../../src/modules/perfiles/services/correoMovil.service.js";
import { BAD_REQUEST, ERROR_CODES, VALIDATION } from "@qarino/shared/errores.js";

const GENERICO = { message: "Si la cuenta corresponde, recibirás un código en tu correo." };
const CLIENTE = { id_usuario: "cliente-1", rol: "Cliente" };

// Doble en memoria de las funciones SQL de correo_movil_desafio:
// guarda sólo el hash, aplica la espera de un minuto, 5 intentos y consumo único.
function crearDesafios() {
  const filas = new Map();
  const estado = { ahora: 0, contrasena: null, emitirResultado: null };
  const clave = (id, tipo) => `${id}:${tipo}`;
  const validar = (id, tipo, hash) => {
    const fila = filas.get(clave(id, tipo));
    if (!fila || fila.intentos >= 5) return false;
    if (fila.hash !== hash) {
      fila.intentos += 1;
      return false;
    }
    filas.delete(clave(id, tipo));
    return true;
  };
  return {
    filas,
    estado,
    emitir: vi.fn(async (id, tipo, hash) => {
      if (estado.emitirResultado) return estado.emitirResultado;
      const previa = filas.get(clave(id, tipo));
      if (previa && estado.ahora - previa.enviado < 60_000) return "espera";
      filas.set(clave(id, tipo), { hash, enviado: estado.ahora, intentos: 0 });
      return "ok";
    }),
    confirmar: vi.fn(async (id, hash) => validar(id, "confirmar", hash)),
    restablecer: vi.fn(async (id, hash, hashContrasena) => {
      if (!validar(id, "recuperar", hash)) return false;
      estado.contrasena = hashContrasena;
      return true;
    }),
  };
}

function crearEscenario({ usuario = CLIENTE, codigos = ["123456"] } = {}) {
  const desafios = crearDesafios();
  const enviados = [];
  const enviar = vi.fn(async (mensaje) => {
    enviados.push(mensaje);
  });
  const usuarios = { fetchByEmail: vi.fn(async () => usuario) };
  const cola = [...codigos];
  const servicio = crearCorreoMovil({
    usuarios,
    desafios,
    enviar,
    secreto: "secreto-de-prueba",
    codigo: () => cola.shift() ?? "999999",
  });
  return { servicio, desafios, enviar, enviados, usuarios };
}

const esCodigoInvalido = (error) =>
  error instanceof BAD_REQUEST && error.code === ERROR_CODES.INVALID_EMAIL_CODE;

describe("HU63 - servicio de códigos de correo", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("exige el secreto del servidor", () => {
    expect(() => crearCorreoMovil({ enviar: vi.fn() })).toThrow("Falta el secreto del servidor.");
  });

  it("genera por defecto códigos de 6 dígitos", async () => {
    const desafios = crearDesafios();
    const enviar = vi.fn();
    const servicio = crearCorreoMovil({
      usuarios: { fetchByEmail: async () => CLIENTE },
      desafios,
      enviar,
      secreto: "s",
    });

    await servicio.solicitar("ana@gmail.com", "recuperar");

    expect(enviar.mock.calls[0][0].codigo).toMatch(/^\d{6}$/);
  });

  describe("registro", () => {
    it("envía el código de confirmación al registrarse", async () => {
      const { servicio, enviados } = crearEscenario();

      await expect(servicio.registrar("cliente-1", "ana@gmail.com")).resolves.toEqual({
        enviado: true,
      });
      expect(enviados).toEqual([{ para: "ana@gmail.com", codigo: "123456", tipo: "confirmar" }]);
    });

    it("no rompe el registro si el correo no se pudo enviar", async () => {
      const { servicio, enviar } = crearEscenario();
      enviar.mockRejectedValueOnce(new Error("Gmail caído"));

      await expect(servicio.registrar("cliente-1", "ana@gmail.com")).resolves.toEqual({
        enviado: false,
      });
    });
  });

  describe("solicitar código (reenviar / recuperar)", () => {
    it("guarda sólo el hash, nunca el código en texto plano", async () => {
      const { servicio, desafios } = crearEscenario();

      await servicio.solicitar("ana@gmail.com", "recuperar");

      const [id, tipo, hash] = desafios.emitir.mock.calls[0];
      expect([id, tipo]).toEqual(["cliente-1", "recuperar"]);
      expect(hash).toMatch(/^[0-9a-f]{64}$/);
      expect(hash).not.toContain("123456");
    });

    it.each([
      ["no existe", null],
      ["es Administrador", { id_usuario: "admin-1", rol: "Administrador" }],
      ["es Root", { id_usuario: "root-1", rol: "Root" }],
    ])("responde genérico y no envía nada si la cuenta %s", async (_caso, usuario) => {
      const { servicio, enviar, desafios } = crearEscenario({ usuario });

      await expect(servicio.solicitar("x@gmail.com", "recuperar")).resolves.toEqual(GENERICO);
      expect(desafios.emitir).not.toHaveBeenCalled();
      expect(enviar).not.toHaveBeenCalled();
    });

    it("respeta la espera de un minuto sin revelar si la cuenta existe", async () => {
      const { servicio, enviar } = crearEscenario({ codigos: ["111111", "222222"] });

      await servicio.solicitar("ana@gmail.com", "confirmar");
      await expect(servicio.solicitar("ana@gmail.com", "confirmar")).resolves.toEqual(GENERICO);

      expect(enviar).toHaveBeenCalledTimes(1);
    });

    it("permite otro código después del minuto", async () => {
      const { servicio, enviar, desafios } = crearEscenario({ codigos: ["111111", "222222"] });

      await servicio.solicitar("ana@gmail.com", "confirmar");
      desafios.estado.ahora = 61_000;
      await servicio.solicitar("ana@gmail.com", "confirmar");

      expect(enviar).toHaveBeenCalledTimes(2);
      expect(enviar.mock.calls[1][0].codigo).toBe("222222");
    });

    it("responde genérico si la base rechaza emitir (por ejemplo, cuenta ya confirmada)", async () => {
      const { servicio, enviar, desafios } = crearEscenario();
      desafios.estado.emitirResultado = "invalido";

      await expect(servicio.solicitar("ana@gmail.com", "confirmar")).resolves.toEqual(GENERICO);
      expect(enviar).not.toHaveBeenCalled();
    });

    it("responde genérico aunque falle el envío del correo", async () => {
      const { servicio, enviar } = crearEscenario();
      enviar.mockRejectedValueOnce(new Error("Gmail caído"));

      await expect(servicio.solicitar("ana@gmail.com", "recuperar")).resolves.toEqual(GENERICO);
    });
  });

  describe("confirmar correo", () => {
    it("confirma con el código correcto", async () => {
      const { servicio } = crearEscenario();
      await servicio.solicitar("ana@gmail.com", "confirmar");

      await expect(servicio.consumir("ana@gmail.com", "123456", "confirmar")).resolves.toEqual({
        ok: true,
      });
    });

    it("el código sólo sirve una vez", async () => {
      const { servicio } = crearEscenario();
      await servicio.solicitar("ana@gmail.com", "confirmar");
      await servicio.consumir("ana@gmail.com", "123456", "confirmar");

      await expect(servicio.consumir("ana@gmail.com", "123456", "confirmar")).rejects.toSatisfy(
        esCodigoInvalido,
      );
    });

    it("bloquea el código después de 5 intentos fallidos", async () => {
      const { servicio } = crearEscenario();
      await servicio.solicitar("ana@gmail.com", "confirmar");

      for (let i = 0; i < 5; i += 1) {
        await expect(servicio.consumir("ana@gmail.com", "000000", "confirmar")).rejects.toSatisfy(
          esCodigoInvalido,
        );
      }
      await expect(servicio.consumir("ana@gmail.com", "123456", "confirmar")).rejects.toSatisfy(
        esCodigoInvalido,
      );
    });

    it("un código de recuperación no sirve para confirmar", async () => {
      const { servicio } = crearEscenario();
      await servicio.solicitar("ana@gmail.com", "recuperar");

      await expect(servicio.consumir("ana@gmail.com", "123456", "confirmar")).rejects.toSatisfy(
        esCodigoInvalido,
      );
    });

    it.each([["12345"], ["1234567"], ["abcdef"], [123456], [undefined]])(
      "rechaza el formato %s sin consultar la base",
      async (codigo) => {
        const { servicio, usuarios, desafios } = crearEscenario();

        await expect(servicio.consumir("ana@gmail.com", codigo, "confirmar")).rejects.toSatisfy(
          esCodigoInvalido,
        );
        expect(usuarios.fetchByEmail).not.toHaveBeenCalled();
        expect(desafios.confirmar).not.toHaveBeenCalled();
      },
    );

    it("rechaza cuentas que no son Cliente con el mismo error", async () => {
      const { servicio, desafios } = crearEscenario({
        usuario: { id_usuario: "admin-1", rol: "Administrador" },
      });

      await expect(servicio.consumir("a@gmail.com", "123456", "confirmar")).rejects.toSatisfy(
        esCodigoInvalido,
      );
      expect(desafios.confirmar).not.toHaveBeenCalled();
    });
  });

  describe("recuperar contraseña", () => {
    it("cambia la contraseña guardando sólo su hash bcrypt", async () => {
      const { servicio, desafios } = crearEscenario();
      await servicio.solicitar("ana@gmail.com", "recuperar");

      await expect(
        servicio.consumir("ana@gmail.com", "123456", "recuperar", "Nueva1234", "Nueva1234"),
      ).resolves.toEqual({ ok: true });

      const guardada = desafios.estado.contrasena;
      expect(guardada).not.toBe("Nueva1234");
      await expect(bcrypt.compare("Nueva1234", guardada)).resolves.toBe(true);
    });

    it.each([
      ["menos de 8 caracteres", "Corta1", "Corta1"],
      ["no coinciden", "Nueva1234", "Otra12345"],
      ["salto de línea", "Nueva\n1234", "Nueva\n1234"],
      ["más de 72 bytes", "ñ".repeat(37), "ñ".repeat(37)],
    ])("rechaza contraseñas con %s antes de gastar el código", async (_caso, nueva, repetida) => {
      const { servicio, desafios } = crearEscenario();
      await servicio.solicitar("ana@gmail.com", "recuperar");

      await expect(
        servicio.consumir("ana@gmail.com", "123456", "recuperar", nueva, repetida),
      ).rejects.toBeInstanceOf(VALIDATION);
      expect(desafios.restablecer).not.toHaveBeenCalled();
    });

    it("rechaza un código incorrecto sin cambiar la contraseña", async () => {
      const { servicio, desafios } = crearEscenario();
      await servicio.solicitar("ana@gmail.com", "recuperar");

      await expect(
        servicio.consumir("ana@gmail.com", "654321", "recuperar", "Nueva1234", "Nueva1234"),
      ).rejects.toSatisfy(esCodigoInvalido);
      expect(desafios.estado.contrasena).toBeNull();
    });
  });
});
