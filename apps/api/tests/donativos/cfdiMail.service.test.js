import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { createTransport, sendMail } = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));

vi.mock("nodemailer", () => ({
  default: { createTransport },
}));

import { enviarCfdiPorCorreo } from "../../src/modules/donativos/http/serviciosDonativos/cfdiMail.service.js";

const correo = {
  destinatario: "donante@example.test",
  nombre: "Ana",
  uuid: "e9bf9f1a-1445-4de3-a372-47fa82fcbd0c",
  pdf: Buffer.from("%PDF-1.7"),
  xml: Buffer.from("<cfdi/>"),
};

describe("enviarCfdiPorCorreo", () => {
  beforeEach(() => {
    vi.stubEnv("SMTP_USER", "facturacion@example.test");
    vi.stubEnv("SMTP_PASS", "abcd efgh ijkl mnop");
    createTransport.mockReset().mockReturnValue({ sendMail });
    sendMail.mockReset().mockResolvedValue({ messageId: "correo-ficticio" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("envía el CFDI por Gmail con los dos adjuntos como Buffer", async () => {
    await expect(enviarCfdiPorCorreo(correo)).resolves.toEqual({
      messageId: "correo-ficticio",
    });

    expect(createTransport).toHaveBeenCalledWith({
      service: "gmail",
      auth: { user: "facturacion@example.test", pass: "abcdefghijklmnop" },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000,
      dnsTimeout: 8000,
    });
    expect(sendMail).toHaveBeenCalledWith({
      from: "Qariño Animal <facturacion@example.test>",
      to: ["donante@example.test"],
      subject: "Tu comprobante fiscal digital",
      text: "Hola Ana.\n\nAdjuntamos el PDF y XML de tu CFDI (e9bf9f1a-1445-4de3-a372-47fa82fcbd0c).",
      attachments: [
        {
          filename: "CFDI-e9bf9f1a-1445-4de3-a372-47fa82fcbd0c.pdf",
          content: Buffer.from("%PDF-1.7"),
        },
        {
          filename: "CFDI-e9bf9f1a-1445-4de3-a372-47fa82fcbd0c.xml",
          content: Buffer.from("<cfdi/>"),
        },
      ],
    });
  });

  it("falla explícitamente si faltan las credenciales SMTP", async () => {
    vi.stubEnv("SMTP_PASS", "");

    await expect(enviarCfdiPorCorreo(correo)).rejects.toThrow(
      "Falta configurar SMTP_USER y SMTP_PASS para enviar el CFDI por Gmail.",
    );
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("propaga los errores de Gmail para que el controlador registre el fallo", async () => {
    sendMail.mockRejectedValueOnce(new Error("SMTP no disponible"));

    await expect(enviarCfdiPorCorreo(correo)).rejects.toThrow("SMTP no disponible");
  });
});
