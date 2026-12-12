import express, { Router } from "express";
import multer from "multer";
import {
  aprobarDonativoPendiente,
  obtenerDonativosPendientes,
  obtenerResumenDonativosPendientes,
  rechazarDonativoPendiente,
} from "./adminDonativos.controller.js";
import {
  confirmarCargaCfdi,
  descargarCfdiCliente,
  listarCfdiCliente,
  manejarErrorSubidaCfdi,
  reemplazarArchivosCfdi,
  reintentarCorreoCfdi,
  validarCargaCfdi,
} from "./adminCfdi.controller.js";
import {
  obtenerDetalleSolicitudCfdiPendiente,
  obtenerSolicitudesCfdiPendientes,
} from "./adminSolicitudesCfdi.controller.js";
import { TIPOS_COMPROBANTE, postDonativo } from "./donativoCliente.controller.js";
import {
  TIPOS_CONSTANCIA,
  getDatosFiscales,
  putConstancia,
  putDatosFiscales,
} from "./datosFiscales.controller.js";

import { getMisDonativos, postSolicitudCfdi } from "./cfdiCliente.controller.js";
import {
  actualizarNecesidadEspecie,
  crearNecesidadEspecie,
  eliminarNecesidadEspecie,
  getNecesidadesEspecie,
  guardarContactoEspecie,
  obtenerEspecieAdmin,
} from "./necesidadesEspecie.controller.js";

import verificarToken from "../../../middleware/is-auth.js";
import { rateLimiter } from "../../../middleware/rate-limiter.js";
import requireRole from "../../../middleware/require-role.js";
import ROLES from "../../perfiles/http/modelosPerfiles/roles.model.js";

export const router = Router();

// Límites por usuario (o por IP si no hay sesión). Van después de verificarToken y requireRole
// para contar por cuenta y antes de leer el archivo para no cargar 10 MB de más
const limitarCliente = rateLimiter({ max: 60, ventana: "1 m", prefijo: "donativos:cliente" });
const limitarSubidaCliente = rateLimiter({
  max: 10,
  ventana: "15 m",
  prefijo: "donativos:cliente:subida",
});
const limitarAdmin = rateLimiter({ max: 60, ventana: "1 m", prefijo: "donativos:admin" });
const limitarArchivosAdmin = rateLimiter({
  max: 20,
  ventana: "1 m",
  prefijo: "donativos:admin:archivos",
});
const limitarPublico = rateLimiter({ max: 30, ventana: "1 m", prefijo: "donativos:publico" });

// Solo un cliente con sesión; el usuario sale del token, no de la URL
const soloCliente = [verificarToken, requireRole(ROLES.CLIENT), limitarCliente];
const soloAdmin = [verificarToken, requireRole(ROLES.ADMIN, ROLES.ROOT), limitarAdmin];
const subirArchivosCfdi = multer({
  storage: multer.memoryStorage(),
  limits: { files: 2, fields: 1, fileSize: 10 * 1024 * 1024 },
}).fields([
  { name: "pdf", maxCount: 1 },
  { name: "xml", maxCount: 1 },
]);

// Rutas Cliente

// HU45 - datos fiscales del donante
router.get("/cliente/datos-fiscales", soloCliente, getDatosFiscales);
router.put("/cliente/datos-fiscales", soloCliente, putDatosFiscales);

// El archivo llega crudo, máximo 10 MB como en la app
router.put(
  "/cliente/datos-fiscales/constancia",
  soloCliente,
  limitarSubidaCliente,
  express.raw({ type: TIPOS_CONSTANCIA, limit: "10mb" }),
  putConstancia,
);

// HU46 - registrar donativo con comprobante
router.post(
  "/cliente/donativos",
  soloCliente,
  limitarSubidaCliente,
  express.raw({ type: TIPOS_COMPROBANTE, limit: "10mb" }),
  postDonativo,
);

//HU49 - mis donativos y pedir CFDI
router.get("/cliente/mis-donativos", soloCliente, getMisDonativos);
router.post(
  "/cliente/mis-donativos/:idDonativo/cfdi",
  soloCliente,
  limitarSubidaCliente,
  postSolicitudCfdi,
);

// HU43 - lo que necesita el refugio en especie y cómo coordinar la entrega
router.get("/cliente/especie", soloCliente, getNecesidadesEspecie);

router.get("/", limitarPublico, (req, res) => {
  res.json({ module: "donativos", items: [] });
});

// HU44 - Resumen y listado administrativo de donativos pendientes
router.get("/pendientes/resumen", soloAdmin, obtenerResumenDonativosPendientes);
router.get("/admin/pendientes", soloAdmin, obtenerDonativosPendientes);
router.patch("/admin/pendientes/:idDonativo/aprobar", soloAdmin, aprobarDonativoPendiente);
router.patch("/admin/pendientes/:idDonativo/rechazar", soloAdmin, rechazarDonativoPendiente);

router.get("/admin/solicitudes-cfdi", soloAdmin, obtenerSolicitudesCfdiPendientes);
router.get("/admin/solicitudes-cfdi/:idSolicitud", soloAdmin, obtenerDetalleSolicitudCfdiPendiente);

router.post(
  "/admin/solicitudes-cfdi/:idSolicitud/validar-cfdi",
  soloAdmin,
  limitarArchivosAdmin,
  subirArchivosCfdi,
  manejarErrorSubidaCfdi,
  validarCargaCfdi,
);
router.post(
  "/admin/solicitudes-cfdi/:idSolicitud/cargar-cfdi",
  soloAdmin,
  limitarArchivosAdmin,
  subirArchivosCfdi,
  manejarErrorSubidaCfdi,
  confirmarCargaCfdi,
);
router.post(
  "/admin/solicitudes-cfdi/:idSolicitud/reemplazar-archivos",
  soloAdmin,
  limitarArchivosAdmin,
  subirArchivosCfdi,
  manejarErrorSubidaCfdi,
  reemplazarArchivosCfdi,
);
router.post(
  "/admin/solicitudes-cfdi/:idSolicitud/reintentar-correo",
  soloAdmin,
  reintentarCorreoCfdi,
);

router.get("/cliente/cfdi", soloCliente, listarCfdiCliente);
router.get("/cliente/cfdi/:idSolicitud/:tipoArchivo", soloCliente, descargarCfdiCliente);

// HU52 - el admin publica las necesidades en especie y los datos de entrega
router.get("/admin/especie", soloAdmin, obtenerEspecieAdmin);
router.post("/admin/especie/necesidades", soloAdmin, crearNecesidadEspecie);
router.put("/admin/especie/necesidades/:idNecesidad", soloAdmin, actualizarNecesidadEspecie);
router.delete("/admin/especie/necesidades/:idNecesidad", soloAdmin, eliminarNecesidadEspecie);
router.put("/admin/especie/contacto", soloAdmin, guardarContactoEspecie);
