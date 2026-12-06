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

  it("envía el comprobante deducible por Gmail con los dos adjuntos como Buffer", async () => {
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
      subject: "Tu comprobante deducible de donativo (CFDI)",
      text: "Hola Ana.\n\nGracias por tu donativo. Te compartimos tu comprobante deducible (CFDI) en PDF y XML.\n\nSaludos,\nQariño Animal",
      attachments: [
        {
          filename: "Comprobante-deducible.pdf",
          content: Buffer.from("%PDF-1.7"),
        },
        {
          filename: "Comprobante-deducible.xml",
          content: Buffer.from("<cfdi/>"),
        },
      ],
    });
  });

  it("falla explícitamente si faltan las credenciales SMTP", async () => {
    vi.stubEnv("SMTP_PASS", "");

    await expect(enviarCfdiPorCorreo(correo)).rejects.toThrow(
      "Falta configurar SMTP_USER y SMTP_PASS para enviar el comprobante por Gmail.",
    );
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("propaga los errores de Gmail para que el controlador registre el fallo", async () => {
    sendMail.mockRejectedValueOnce(new Error("SMTP no disponible"));

    await expect(enviarCfdiPorCorreo(correo)).rejects.toThrow("SMTP no disponible");
  });
});
