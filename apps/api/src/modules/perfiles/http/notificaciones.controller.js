import Notificacion from "./modelosPerfiles/notificacion.model.js";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const atender = (operacion) => async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    return await operacion(req, res);
  } catch {
    console.error("Error en la bandeja de avisos.");
    return res.status(500).json({ success: false, message: "No se pudieron cargar tus avisos." });
  }
};

export const getNotificaciones = atender(async (req, res) =>
  res.json({ success: true, data: await Notificacion.listar(req.user.uuid) }),
);

export const getNoLeidas = atender(async (req, res) =>
  res.json({
    success: true,
    data: { no_leidas: await Notificacion.contarNoLeidas(req.user.uuid) },
  }),
);

export const patchLeida = atender(async (req, res) => {
  const { id } = req.params;
  const marcada = UUID_REGEX.test(id) && (await Notificacion.marcarLeida(req.user.uuid, id));
  if (!marcada)
    return res.status(404).json({ success: false, message: "No se encontró el aviso." });
  return res.json({ success: true, message: "Aviso marcado como leído." });
});
