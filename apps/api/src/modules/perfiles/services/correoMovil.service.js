import { createHmac, randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import Usuario from "../http/modelosPerfiles/user.model.js";
import DesafioCorreo from "../http/modelosPerfiles/correoMovil.model.js";
import ROLES from "../../../config/roles.js";
import {
  BAD_REQUEST,
  RATE_LIMITED,
  VALIDATION,
  INTERNAL,
  SERVICE_UNAVAILABLE,
  ERROR_CODES,
} from "@qarino/shared/errores.js";

const GENERICO = { message: "Si la cuenta corresponde, recibirás un código en tu correo." };

// Los códigos viven en Supabase (correo_movil_desafio) y toda regla de plazo,
// intentos y consumo se resuelve en SQL, de forma atómica, pero básicamente se utiliza:
/**
 * Sólo acepta los tipos confirmar y recuperar
 * Sólo permite emitir para un registro de public.usuario cuyo id_usuario coincida y cuyo rol sea exactamente Cliente.
 * Para confirmar, la cuenta debe tener correo_pendiente_desde informado. El código vence al cumplirse 72 horas desde esa marca; pedir otro código no amplía ese plazo.
 * Para recuperar, la cuenta debe tener correo_pendiente_desde en NULL, es decir, estar confirmada según esta columna. El código vence 15 minutos después de emitirlo.
 * Si ya se emitió un código del mismo tipo para esa cuenta durante el último minuto, no se reemplaza y se devuelve espera.
 * Pasado ese minuto, una nueva emisión reemplaza el código anterior, fija nuevos tiempos y restablece los intentos a cero.
 * La función devuelve estados, pero no envía el correo: el envío y la generación del código/hash quedan a cargo del sistema que la llama.
 */

// "Confirmada" significa usuario.correo_pendiente_desde IS NULL.
export function crearCorreoMovil({
  usuarios = Usuario,
  desafios = DesafioCorreo,
  enviar,
  secreto,
  codigo = () => String(randomInt(0, 1_000_000)).padStart(6, "0"),
}) {
  if (!secreto) throw new INTERNAL("Falta el secreto del servidor.");
  const hash = (id, tipo, valor) =>
    createHmac("sha256", secreto).update(`${id}:${tipo}:${valor}`).digest("hex");
  const invalido = () => {
    throw new BAD_REQUEST(
      "El código no es válido o venció. Solicita uno nuevo.",
      ERROR_CODES.INVALID_EMAIL_CODE,
    );
  };
  async function emitir(id, correo, tipo) {
    const valor = codigo();
    // La base valida el tipo de cuenta, el plazo de 72 horas y la espera de un minuto.
    const resultado = await desafios.emitir(id, tipo, hash(id, tipo, valor));
    if (resultado === "espera")
      throw new RATE_LIMITED("Espera un minuto antes de solicitar otro código.");
    if (resultado !== "ok") invalido();
    await enviar({ para: correo, codigo: valor, tipo });
  }
  return {
    async registrar(id, correo) {
      try {
        await emitir(id, correo, "confirmar");
        return { enviado: true };
      } catch {
        console.error(
          "No se entregó la confirmación móvil; la cuenta puede solicitar otro código.",
        );
        return { enviado: false };
      }
    },
    async solicitar(correo, tipo) {
      const usuario = await usuarios.fetchByEmail(correo);
      if (usuario?.rol === ROLES.CLIENT) {
        try {
          await emitir(usuario.id_usuario, correo, tipo);
        } catch (error) {
          // El tiempo de espera tampoco revela si el correo pertenece a una cuenta.
          if (error instanceof BAD_REQUEST || error instanceof RATE_LIMITED) return GENERICO;
          console.error("No se entregó el código de correo móvil.");
        }
      }
      return GENERICO;
    },
    async consumir(correo, valor, tipo, contrasena, confirmContrasena) {
      if (typeof valor !== "string" || !/^\d{6}$/.test(valor)) invalido();
      const usuario = await usuarios.fetchByEmail(correo);
      if (usuario?.rol !== ROLES.CLIENT) invalido();
      const id = usuario.id_usuario;
      const hashCodigo = hash(id, tipo, valor);
      if (tipo === "recuperar") {
        if (
          typeof contrasena !== "string" ||
          contrasena.length < 8 ||
          Buffer.byteLength(contrasena, "utf8") > 72 ||
          /[\r\n]/.test(contrasena) ||
          contrasena !== confirmContrasena
        )
          throw new VALIDATION(
            "Usa al menos 8 caracteres, máximo 72 bytes, y repite la misma contraseña.",
            {
              contrasena:
                "Usa al menos 8 caracteres, máximo 72 bytes, y repite la misma contraseña.",
            },
          );
        // Una sola transacción: valida el código, cambia el hash y consume el código.
        if (!(await desafios.restablecer(id, hashCodigo, await bcrypt.hash(contrasena, 10))))
          invalido();
      } else if (!(await desafios.confirmar(id, hashCodigo))) {
        invalido();
      }
      return { ok: true };
    },
  };
}

let servicio;
export function servicioCorreoMovil() {
  servicio ??= crearCorreoMovil({
    secreto: process.env.JWT_SECRET,
    enviar: enviarCodigoCorreo,
  });
  return servicio;
}

// La clave se usa sólo en el servidor. El código nunca se devuelve en respuestas HTTP.
export async function enviarCodigoCorreo({ para, codigo, tipo }) {
  const transporte = process.env.MAIL_TRANSPORT || "resend";
  if (!["resend", "gmail"].includes(transporte))
    throw new SERVICE_UNAVAILABLE("Proveedor de correo inválido.", ERROR_CODES.EMAIL_UNAVAILABLE);
  const remitente = (
    transporte === "gmail" ? process.env.SMTP_USER : process.env.MAIL_FROM
  )?.trim();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(remitente || ""))
    throw new SERVICE_UNAVAILABLE(
      "Falta configurar el remitente de correo.",
      ERROR_CODES.EMAIL_UNAVAILABLE,
    );
  const mensaje = {
    from: `Qariño Animal <${remitente}>`,
    to: [para],
    subject:
      tipo === "confirmar" ? "Confirma tu cuenta de Qariño Animal" : "Recupera tu contraseña",
    text: `Tu código es: ${codigo}\n\nEscríbelo en la aplicación Qariño Animal. ${tipo === "confirmar" ? "Confirma tu cuenta dentro de las 72 horas posteriores al registro." : "Vence en 15 minutos."}\n\nSi no lo solicitaste, ignora este correo.`,
  };
  // Gmail usa una contraseña de aplicación sólo en el servidor; conserva las rutas y códigos de Android.
  if (transporte === "gmail") {
    const pass = process.env.SMTP_PASS?.replace(/\s/g, "");
    if (!pass)
      throw new SERVICE_UNAVAILABLE(
        "Falta SMTP_PASS para enviar con Gmail.",
        ERROR_CODES.EMAIL_UNAVAILABLE,
      );
    const { default: nodemailer } = await import("nodemailer");
    return nodemailer
      .createTransport({
        service: "gmail",
        auth: { user: remitente, pass },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 8000,
        dnsTimeout: 8000,
      })
      .sendMail(mensaje);
  }
  if (!process.env.RESEND_API_KEY)
    throw new SERVICE_UNAVAILABLE(
      "Falta configurar la clave de Resend.",
      ERROR_CODES.EMAIL_UNAVAILABLE,
    );
  const respuesta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(8_000),
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(mensaje),
  });
  if (!respuesta.ok)
    throw new SERVICE_UNAVAILABLE(
      "No se pudo enviar el correo. Inténtalo más tarde.",
      ERROR_CODES.EMAIL_UNAVAILABLE,
    );
  return respuesta.json();
}
