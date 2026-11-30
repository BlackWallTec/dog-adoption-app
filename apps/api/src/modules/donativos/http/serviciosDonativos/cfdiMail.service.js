import nodemailer from "nodemailer";

const TIMEOUT_MS = 8_000;

export async function enviarCfdiPorCorreo({ destinatario, nombre, uuid, pdf, xml }) {
  const remitente = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s/g, "");

  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(remitente || "") || !pass) {
    throw new Error("Falta configurar SMTP_USER y SMTP_PASS para enviar el CFDI por Gmail.");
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
    subject: "Tu comprobante fiscal digital",
    text: `Hola${nombre ? ` ${nombre}` : ""}.\n\nAdjuntamos el PDF y XML de tu CFDI (${uuid}).`,
    attachments: [
      { filename: `CFDI-${uuid}.pdf`, content: pdf },
      { filename: `CFDI-${uuid}.xml`, content: xml },
    ],
  });
}
