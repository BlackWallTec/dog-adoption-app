import nodemailer from "nodemailer";

const TIMEOUT_MS = 8_000;

export async function enviarCfdiPorCorreo({ destinatario, nombre, pdf, xml }) {
  const remitente = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s/g, "");

  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(remitente || "") || !pass) {
    throw new Error("Falta configurar SMTP_USER y SMTP_PASS para enviar el comprobante por Gmail.");
  }

  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user: remitente, pass },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
    dnsTimeout: TIMEOUT_MS,
  });

  return transport.sendMail({
    from: `Qariño Animal <${remitente}>`,
    to: [destinatario],
    subject: "Tu comprobante deducible de donativo (CFDI)",
    text: `Hola${nombre ? ` ${nombre}` : ""}.\n\nGracias por tu donativo. Te compartimos tu comprobante deducible (CFDI) en PDF y XML.\n\nSaludos,\nQariño Animal`,
    attachments: [
      { filename: "Comprobante-deducible.pdf", content: pdf },
      { filename: "Comprobante-deducible.xml", content: xml },
    ],
  });
}
