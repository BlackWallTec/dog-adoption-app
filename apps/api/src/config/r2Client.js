// --- cliente de R2 para subir archivos a Cloudflare R2. Se usa en el endpoint de obtener URL de subida de multimedia -----

import { S3Client } from "@aws-sdk/client-s3";

// Falla explícitamente si falta una variable: es mejor detectar la configuración
// incompleta al iniciar la API que generar URLs incorrectas.
function variableRequerida(nombre) {
  const valor = process.env[nombre]?.trim();
  if (!valor) {
    throw new Error(`Falta configurar la variable de entorno ${nombre}`);
  }
  return valor;
}

const accountId = variableRequerida("R2_ACCOUNT_ID");

export const R2_BUCKET_NAME = variableRequerida("R2_BUCKET_NAME");

// Puede ser un dominio público de R2. Se quitan barras finales para
// evitar URLs con "//" al agregar la clave del objeto.
export const R2_PUBLIC_URL = variableRequerida("R2_PUBLIC_URL").replace(/\/+$/, "");

export const r2Client = new S3Client({
  region: "auto",
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  forcePathStyle: true,
  credentials: {
    accessKeyId: variableRequerida("R2_ACCESS_KEY_ID"),
    secretAccessKey: variableRequerida("R2_SECRET_ACCESS_KEY"),
  },

  // Evita que el SDK añada checksums incompatibles con algunos PUT desde navegador.
  requestChecksumCalculation: "WHEN_REQUIRED",
});
