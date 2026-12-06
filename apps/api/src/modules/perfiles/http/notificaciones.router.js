import { Router } from "express";
import verificarToken from "../../../middleware/is-auth.js";
import requireRole from "../../../middleware/require-role.js";
import ROLES from "../../../config/roles.js";
import * as notificaciones from "./notificaciones.controller.js";

const router = Router();

// Sólo Cliente con sesión (la app manda Bearer + x-client: mobile).
router.use(verificarToken, requireRole(ROLES.CLIENT));

// /no-leidas va antes que /:id para que no la tome como id.
router.get("/", notificaciones.getNotificaciones);
router.get("/no-leidas", notificaciones.getNoLeidas);
router.patch("/:id/leida", notificaciones.patchLeida);

export default router;
