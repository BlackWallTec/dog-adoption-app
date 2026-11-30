import { Router } from "express";
import verificarToken from "../../../middleware/is-auth.js";
import requireRole from "../../../middleware/require-role.js";
import { rateLimiter } from "../../../middleware/rate-limiter.js";
import ROLES from "../../../config/roles.js";
import * as dispositivosController from "./dispositivos.controller.js";

const router = Router();

// La app registra el token en cada login y arranque con sesión; 30 por 15 min por usuario sobra.
const limitarRegistro = rateLimiter({ max: 30, ventana: "15 m", prefijo: "perfiles:dispositivos" });

// Sólo Cliente con sesión (la app móvil manda Bearer + x-client: mobile).
router.use(verificarToken, requireRole(ROLES.CLIENT));

router.post("/", limitarRegistro, dispositivosController.postDispositivo);
router.delete("/", dispositivosController.deleteDispositivo);

export default router;
