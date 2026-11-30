import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const m = vi.hoisted(() => ({
  cert: vi.fn((cuenta) => ({ credencial: cuenta })),
  initializeApp: vi.fn(() => ({ name: "fcm" })),
  getApps: vi.fn(() => []),
  sendEach: vi.fn(),
  getMessaging: vi.fn(),
  listarTokens: vi.fn(),
  eliminarPorTokens: vi.fn(),
}));

vi.mock("firebase-admin/app", () => ({
  cert: m.cert,
  initializeApp: m.initializeApp,
  getApps: m.getApps,
}));
vi.mock("firebase-admin/messaging", () => ({ getMessaging: m.getMessaging }));
vi.mock("../../src/modules/perfiles/http/modelosPerfiles/dispositivo.model.js", () => ({
  default: { listarTokens: m.listarTokens, eliminarPorTokens: m.eliminarPorTokens },
}));

const CUENTA = JSON.stringify({
  project_id: "proyecto",
  client_email: "push@proyecto.iam.gserviceaccount.com",
  private_key: "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n",
});
const MENSAJE = { titulo: "Qariño Animal", cuerpo: "Actualización de solicitud de Rocky" };

// La app de Firebase se guarda en el módulo: se importa de nuevo en cada prueba.
async function cargarServicio() {
  vi.resetModules();
  return import("../../src/modules/perfiles/services/push.service.js");
}

describe("HU07 - enviarPushAUsuario", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.getApps.mockReturnValue([]);
    m.getMessaging.mockReturnValue({ sendEach: m.sendEach });
    m.listarTokens.mockResolvedValue(["token-a", "token-b"]);
    m.eliminarPorTokens.mockResolvedValue(undefined);
    m.sendEach.mockResolvedValue({
      successCount: 2,
      responses: [{ success: true }, { success: true }],
    });
    process.env.FCM_SERVICE_ACCOUNT_JSON = CUENTA;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    delete process.env.FCM_SERVICE_ACCOUNT_JSON;
  });

  it("no hace nada si no hay llave de Firebase", async () => {
    delete process.env.FCM_SERVICE_ACCOUNT_JSON;
    const { enviarPushAUsuario } = await cargarServicio();

    const resultado = await enviarPushAUsuario("cliente-1", MENSAJE);

    expect(resultado).toEqual({ enviados: 0, eliminados: 0 });
    expect(m.listarTokens).not.toHaveBeenCalled();
    expect(m.sendEach).not.toHaveBeenCalled();
  });

  it("envía el mismo texto genérico a cada dispositivo, sin data", async () => {
    const { enviarPushAUsuario } = await cargarServicio();

    const resultado = await enviarPushAUsuario("cliente-1", MENSAJE);

    expect(m.listarTokens).toHaveBeenCalledWith("cliente-1");
    const mensajes = m.sendEach.mock.calls[0][0];
    expect(mensajes).toHaveLength(2);
    expect(mensajes[0]).toEqual({
      token: "token-a",
      notification: { title: "Qariño Animal", body: "Actualización de solicitud de Rocky" },
      android: { priority: "high" },
    });
    expect(mensajes[1].token).toBe("token-b");
    expect(mensajes.some((mensaje) => "data" in mensaje)).toBe(false);
    expect(resultado).toEqual({ enviados: 2, eliminados: 0 });
  });

  it("no llama a FCM si el cliente no tiene dispositivos", async () => {
    m.listarTokens.mockResolvedValue([]);
    const { enviarPushAUsuario } = await cargarServicio();

    await enviarPushAUsuario("cliente-1", MENSAJE);

    expect(m.sendEach).not.toHaveBeenCalled();
  });

  it("borra los tokens que FCM marca como inválidos (app desinstalada)", async () => {
    m.sendEach.mockResolvedValue({
      successCount: 1,
      responses: [
        { success: true },
        { success: false, error: { code: "messaging/registration-token-not-registered" } },
      ],
    });
    const { enviarPushAUsuario } = await cargarServicio();

    const resultado = await enviarPushAUsuario("cliente-1", MENSAJE);

    expect(m.eliminarPorTokens).toHaveBeenCalledWith(["token-b"]);
    expect(resultado).toEqual({ enviados: 1, eliminados: 1 });
  });

  it("no borra tokens por otros errores de FCM; sólo los registra", async () => {
    m.sendEach.mockResolvedValue({
      successCount: 1,
      responses: [
        { success: false, error: { code: "messaging/internal-error" } },
        { success: true },
      ],
    });
    const { enviarPushAUsuario } = await cargarServicio();

    await enviarPushAUsuario("cliente-1", MENSAJE);

    expect(m.eliminarPorTokens).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it("nunca lanza si FCM falla", async () => {
    m.sendEach.mockRejectedValue(new Error("FCM caído"));
    const { enviarPushAUsuario } = await cargarServicio();

    await expect(enviarPushAUsuario("cliente-1", MENSAJE)).resolves.toEqual({
      enviados: 0,
      eliminados: 0,
    });
    expect(m.eliminarPorTokens).not.toHaveBeenCalled();
  });

  it("nunca lanza si la base falla al leer los tokens", async () => {
    m.listarTokens.mockRejectedValue(new Error("db caída"));
    const { enviarPushAUsuario } = await cargarServicio();

    await expect(enviarPushAUsuario("cliente-1", MENSAJE)).resolves.toEqual({
      enviados: 0,
      eliminados: 0,
    });
  });

  it("normaliza los saltos de línea escapados de la llave privada", async () => {
    const { enviarPushAUsuario } = await cargarServicio();

    await enviarPushAUsuario("cliente-1", MENSAJE);

    expect(m.cert.mock.calls[0][0].private_key).toBe(
      "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n",
    );
  });

  it("con una llave inválida no envía y no imprime su contenido", async () => {
    process.env.FCM_SERVICE_ACCOUNT_JSON = "{ llave-secreta-rota";
    const { enviarPushAUsuario } = await cargarServicio();

    const resultado = await enviarPushAUsuario("cliente-1", MENSAJE);

    expect(resultado).toEqual({ enviados: 0, eliminados: 0 });
    expect(m.sendEach).not.toHaveBeenCalled();
    const impreso = JSON.stringify([...console.error.mock.calls, ...console.warn.mock.calls]);
    expect(impreso).not.toContain("llave-secreta-rota");
  });
});
