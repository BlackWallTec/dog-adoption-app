import express from "express";
const router = express.Router();

// Importar los controladores
import * as adminController from "./catalogAdmin.controller.js";
import * as clientController from "./catalogClient.controller.js";
import { rateLimiter } from "../../../middleware/rate-limiter.js";
import verificarToken from "../../../middleware/is-auth.js";
import requireRole from "../../../middleware/require-role.js";
import ROLES from "../../perfiles/http/modelosPerfiles/roles.model.js";

const limitarAdmin = rateLimiter({
  max: 60,
  ventana: "1 m",
  prefijo: "catalogo:admin",
});
const limitarLecturaAdmin = rateLimiter({
  max: 30,
  ventana: "1 m",
  prefijo: "catalogo:admin:lectura",
});
const limitarEscrituraAdmin = rateLimiter({
  max: 20,
  ventana: "1 m",
  prefijo: "catalogo:admin:escritura",
});
const limitarOperacionCostosaAdmin = rateLimiter({
  max: 5,
  ventana: "1 m",
  prefijo: "catalogo:admin:operacion-costosa",
});
const limitarCatalogoPublico = rateLimiter({
  max: 60,
  ventana: "1 m",
  prefijo: "catalogo:publico",
});

// HU19C: edición de fichas (solo Administrador o Root con sesión activa)
const soloAdmin = [verificarToken, limitarAdmin, requireRole(ROLES.ADMIN, ROLES.ROOT)];

// ===== Rutas Especiales =======

//POST api/catalogo/admin/solicitar-subida
//Esta ruta permite a un administrador solicitar una URL de subida para un archivo multimedia (imagen o video) que se asociará a un perro en el catálogo.
//Es necesario llamar despues a la ruta POST /api/catalogo/admin/perros para registrar el perro y asociar la URL de subida generada.
router.post(
  "/admin/solicitar-subida",
  soloAdmin,
  limitarOperacionCostosaAdmin,
  adminController.obtenerUrlSubidaMultimedia,
);

// ====== Fin Rutas Especiales =======

// ==== Rutas Admin ======
// GET /api/catalogo/admin/perros
// Web: cookie `token` (no mandar x-client). Móvil: x-client mobile + Authorization Bearer.
router.get("/admin/perros", soloAdmin, limitarLecturaAdmin, adminController.getPerrosAdmin);

// POST /api/catalogo/admin/perros
router.post("/admin/perros", soloAdmin, limitarEscrituraAdmin, adminController.postNuevoPerro);

// GET /api/catalogo/admin/perros/:id
router.get(
  "/admin/perros/:id",
  ...soloAdmin,
  limitarLecturaAdmin,
  adminController.getPerroAdminById,
);

// PATCH /api/catalogo/admin/perros/:id
router.patch(
  "/admin/perros/:id",
  ...soloAdmin,
  limitarEscrituraAdmin,
  adminController.updatePerroAdmin,
);

// PATCH /api/catalogo/admin/perros/:id/desactivar
router.patch(
  "/admin/perros/:id/desactivar",
  soloAdmin,
  limitarEscrituraAdmin,
  adminController.desactivarPerro,
);

// GET /api/catalogo/admin/tamanos
router.get("/admin/tamanos", limitarCatalogoPublico, adminController.getTamanos);

// GET /api/catalogo/admin/caracteristicas
router.get("/admin/caracteristicas", limitarCatalogoPublico, adminController.getCaracteristicas);

// Get /api/catalogo/admin/admin/razas
router.get("/admin/razas", limitarCatalogoPublico, adminController.getRazas);

//Desactivar bulk de perros
// PATCH /api/catalogo/admin/perros/bulk/activar
router.patch(
  "/admin/perros/bulk/activar",
  soloAdmin,
  limitarOperacionCostosaAdmin,
  adminController.patchActivateBulkDog,
);

// ==== Fin Rutas Admin ======

// ===== Rutas Cliente ====

// Get /api/catalogo/cliente/perros/:id
router.get("/cliente/perros/:id", limitarCatalogoPublico, clientController.getDogById);

//obtener todos los perros
router.get("/cliente/perros", limitarCatalogoPublico, clientController.getDogs);

// HU24: opciones de filtro (razas, tamaños y características)
// GET /api/catalogo/cliente/filtros
router.get("/cliente/filtros", limitarCatalogoPublico, clientController.getFiltros);

// ====== Seccion de pruebas de Rate Limiter ======= //
// Esto limita por IP //
router.get(
  "/test-limit",
  rateLimiter({ max: 3, ventana: "1 m", prefijo: "test", forzarEnDev: true }),
  (req, res) => {
    res.json({
      ok: true,
      mensaje: "✅ Petición exitosa",
      peticionesRestantes: req.tokensRestantes,
    });
  },
);

// ===== Fin de seccion de Rate Limiter ====== //

export default router;
