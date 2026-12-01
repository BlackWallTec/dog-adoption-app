// ======== CODIGO GENERADO CON IA ====== //
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { ERROR_CODES, errorBody } from "@qarino/shared/errores.js";

const tieneCredenciales =
  Boolean(process.env.UPSTASH_REDIS_REST_URL) && Boolean(process.env.UPSTASH_REDIS_REST_TOKEN);

// Solo inicializa Redis si existen las variables en el entorno
const redis = tieneCredenciales ? Redis.fromEnv() : null;

/**
 * Fábrica de middlewares para limitar peticiones por ruta.
 * @param {Object} opciones
 * @param {number} opciones.max - Máximo de peticiones permitidas (por defecto 60)
 * @param {string} opciones.ventana - Ventana de tiempo ej. "10 s", "1 m", "1 h" (por defecto "1 m")
 * @param {string} opciones.prefijo - Identificador único de la ruta en Redis (por defecto "global")
 * @param {boolean} opciones.forzarEnDev - Permite probar el limitador en local aunque NODE_ENV sea "development"
 * @param {boolean} opciones.fallaCerrado - Si Redis falla o no responde, rechaza con 503 (usar en login)
 */
export function rateLimiter({
  max = 60,
  ventana = "1 m",
  prefijo = "global",
  forzarEnDev = false,
  fallaCerrado = false,
} = {}) {
  // Creamos dos instancias para esta ruta: una para usuarios con sesión y otra más estricta para públicos
  const limitador = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(max, ventana),
        prefix: `rl:${prefijo}`,
      })
    : null;

  const noDisponible = (res) =>
    res
      .status(503)
      .json(
        errorBody(
          ERROR_CODES.SERVICE_UNAVAILABLE,
          "Servicio temporalmente no disponible. Intenta de nuevo en unos minutos.",
        ),
      );

  return async function (req, res, next) {
    // Apagado en tests (CI/Vitest) o si faltan credenciales. En dev solo corre si forzarEnDev es true
    const esTest = process.env.NODE_ENV === "test";
    const esDevBloqueado = process.env.NODE_ENV === "development" && !forzarEnDev;

    if (esTest || esDevBloqueado || !limitador) {
      return next();
    }

    try {
      const userId = req.user?.id || req.user?.userId || req.user?.sub || req.user?.uuid;
      const ip = req.ip || req.socket?.remoteAddress || "unknown";

      // Si hay sesión usa UUID, si es pública usa IP
      const identificador = userId || ip;

      const { success, limit, remaining, reason } = await limitador.limit(identificador);

      // Si Redis tarda demasiado, la librería no lanza error: responde success con este motivo.
      if (fallaCerrado && reason === "timeout") return noDisponible(res);

      // Agregamos encabezados estándar para que Web/Android sepan su estado
      res.setHeader("X-RateLimit-Limit", limit);
      res.setHeader("X-RateLimit-Remaining", remaining);

      // Guardamos el dato en req por si algún controlador o ruta dummy quiere leerlo
      req.tokensRestantes = remaining;

      if (!success) {
        return res.status(429).json({
          ok: false,
          error: `Demasiadas peticiones. Límite permitido: ${max} cada ${ventana}.`,
        });
      }

      next();
    } catch (error) {
      console.error("Error en Rate Limiter:", error);
      if (fallaCerrado) return noDisponible(res);
      // Fail-open en el resto: si Redis falla por red, no tumbamos la app
      next();
    }
  };
}
// ======== FIN DE CODIGO GENERADO CON IA ====== //
