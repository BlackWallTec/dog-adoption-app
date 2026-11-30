import nodemailer from "nodemailer";

const TIMEOUT_MS = 8_000;

export async function enviarCfdiPorCorreo({ destinatario, nombre, pdf, xml }) {
  const remitente = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s/g, "");

  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(remitente || "") || !pass) {
    throw new Error("Falta configurar SMTP_USER y SMTP_PASS para enviar la CSF por Gmail.");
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
    subject: "Tu Constancia de Situación Fiscal (CSF)",
    text: `Hola${nombre ? ` ${nombre}` : ""}.\n\nTe confirmamos que tu Constancia de Situación Fiscal (CSF) está disponible. Adjuntamos los archivos PDF y XML correspondientes.\n\nSaludos,\nQariño Animal`,
    attachments: [
      { filename: "CSF.pdf", content: pdf },
      { filename: "CSF.xml", content: xml },
    ],
  });
}
