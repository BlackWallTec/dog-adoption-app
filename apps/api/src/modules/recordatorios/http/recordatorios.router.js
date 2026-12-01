import { Router } from "express";
import { ejecutar } from "./recordatorios.controller.js";

export const router = Router();

// GET /api/recordatorios/ejecutar
// Sin sesión de usuario: la protege el secreto CRON_SECRET (Authorization: Bearer ...).
// Vercel Cron la llama sola con ese encabezado (el cron lo agenda el bloque 3 en vercel.json).
router.get("/ejecutar", ejecutar);

export default router;
