export function crearHealthDb({ consultar, secretoValido }) {
  return async function healthDb(req, res) {
    const esperado = process.env.HEALTH_DB_CRON;
    if (!esperado) return res.status(503).json({ status: "disabled" });
    const recibido = req.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!secretoValido(recibido, esperado)) return res.status(401).json({ status: "unauthorized" });
    try {
      const { error } = await consultar();
      if (error) throw error;
      return res.json({ status: "ok", db: "up" });
    } catch (e) {
      console.error("health/db falló:", e?.message ?? e);
      return res.status(503).json({ status: "error", db: "down" });
    }
  };
}
