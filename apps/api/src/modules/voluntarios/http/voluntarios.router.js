import { Router } from "express";
import verificarToken from "../../../middleware/is-auth.js";
import requireRole from "../../../middleware/require-role.js";
import ROLES from "../../perfiles/http/modelosPerfiles/roles.model.js";
import { inscribirse, cancelarInscripcion } from "./voluntarios.controller.js";
import * as clientController from "./voluntariadoClient.controller.js";
import { getInscritos } from "./inscritosAdmin.controller.js";
import { router as programas } from "./programas.routes.js";
import * as edicionController from "./programaEdicion.controller.js";
import * as detalleController from "./programaDetalle.controller.js";
import { getCalendario } from "./calendarioAdmin.controller.js";
import { rateLimiter } from "../../../middleware/rate-limiter.js";

export const router = Router();

const limitarCliente = rateLimiter({
  max: 60,
  ventana: "1 m",
  prefijo: "voluntarios:cliente",
});

const limitarAdmin = rateLimiter({
  max: 60,
  ventana: "1 m",
  prefijo: "voluntarios:admin",
});

const limitarCreacion = rateLimiter({
  max: 10,
  ventana: "1 m",
  prefijo: "voluntarios:crear-programa",
});

// HU38 editar y cancelar programas solo para administador o root
const soloCliente = [verificarToken, limitarCliente];
const soloAdmin = [verificarToken, requireRole(ROLES.ADMIN, ROLES.ROOT), limitarAdmin];

// Rutas Cliente

// GET /api/voluntarios/cliente/programas
router.get("/cliente/programas", ...soloCliente, clientController.getProgramasVigentes);

// GET /api/voluntarios/cliente/mis-programas
router.get("/cliente/mis-programas", ...soloCliente, clientController.getMisProgramas);

// GET /api/voluntarios/cliente/programas/:idPrograma
router.get("/cliente/programas/:idPrograma", ...soloCliente, detalleController.getDetallePrograma);

// POST /api/voluntarios/programas/:idPrograma/inscripciones
router.post("/programas/:idPrograma/inscripciones", ...soloCliente, inscribirse);

// PATCH /api/voluntarios/programas/:idPrograma/inscripciones
router.patch("/programas/:idPrograma/inscripciones", ...soloCliente, cancelarInscripcion);

// Rutas Admin

// GET /api/voluntarios/admin/programas/:idPrograma/inscritos
// Requiere sesión (401) y rol Administrador o Root (403).
router.get("/admin/programas/:idPrograma/inscritos", ...soloAdmin, getInscritos);

// HU30: calendario de programas y semanas sin cobertura
// Va antes de /admin/programas/:idPrograma para que "calendario" no se tome como id
// GET /api/voluntarios/admin/programas/calendario?desde=AAAA-MM-DD&hasta=AAAA-MM-DD
router.get("/admin/programas/calendario", ...soloAdmin, getCalendario);

// GET /api/voluntarios/admin/programas/:idPrograma
router.get("/admin/programas/:idPrograma", ...soloAdmin, edicionController.obtenerParaEditar);

// PUT /api/voluntarios/admin/programas/:idPrograma
router.put("/admin/programas/:idPrograma", ...soloAdmin, edicionController.editarPrograma);

// POST /api/voluntarios/admin/programas/:idPrograma/cancelacion
router.post(
  "/admin/programas/:idPrograma/cancelacion",
  ...soloAdmin,
  edicionController.cancelarPrograma,
);

// Rutas de creación de programas (HU31)
router.use("/programas", ...soloAdmin, programas);

export default router;
