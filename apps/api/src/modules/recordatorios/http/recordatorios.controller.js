import { createHash, timingSafeEqual } from "node:crypto";
import { ejecutarRecordatorios } from "./recordatorios.service.js";

const resumen = (texto) => createHash("sha256").update(texto).digest();

// Compara los hashes (misma longitud siempre) en tiempo constante.
export function secretoValido(recibido, esperado) {
  if (typeof recibido !== "string" || typeof esperado !== "string" || !esperado) return false;
  return timingSafeEqual(resumen(recibido), resumen(esperado));
}

// GET /api/recordatorios/ejecutar
export async function ejecutar(req, res) {
  const esperado = process.env.CRON_SECRET;

  // Sin secreto configurado la ruta queda cerrada: nunca se abre "por defecto".
  if (!esperado) {
    console.error("CRON_SECRET no está definida: los recordatorios están desactivados.");
    return res.status(503).json({
      success: false,
      code: "RECORDATORIOS_NO_CONFIGURADOS",
      message: "Los recordatorios no están configurados.",
    });
  }

  const recibido = req.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!secretoValido(recibido, esperado)) {
    return res.status(401).json({
      success: false,
      code: "NO_AUTORIZADO",
      message: "No autorizado.",
    });
  }

  try {
    const data = await ejecutarRecordatorios();
    return res.json({ success: true, data });
  } catch (error) {
    // Sin error.message al cliente (bloque 2): sólo al log del servidor.
    console.error("Error al ejecutar los recordatorios:", error);
    return res.status(500).json({
      success: false,
      code: "ERROR_INTERNO",
      message: "Ocurrió un error. Intenta de nuevo.",
    });
  }
}
