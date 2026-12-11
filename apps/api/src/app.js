import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { router as perfiles } from "./modules/perfiles/index.js";
import { router as donativos } from "./modules/donativos/index.js";
import { router as solicitudes } from "./modules/solicitudes/index.js";
import { router as catalogo } from "./modules/catalogo/index.js";
import { router as voluntarios } from "./modules/voluntarios/index.js";
import { router as recordatorios } from "./modules/recordatorios/index.js";
import { notificacionesRouter as notificaciones } from "./modules/perfiles/index.js";
import { secretoValido } from "./modules/recordatorios/http/recordatorios.controller.js";
import { supabaseAdmin } from "./config/supabaseClient.js";
import { crearHealthDb } from "./utils/healthDb.js";

export function createApp() {
  const app = express();

  // Vercel pone un proxy delante: sin esto req.ip puede ser la del proxy.
  app.set("trust proxy", 1);

  // Encabezados de seguridad; también quita X-Powered-By.
  app.use(helmet());

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || "http://localhost:5173",
      credentials: true,
    }),
  );

  app.use(express.json());
  app.use(cookieParser());

  // Para ver qué rutas se piden
  app.use((req, res, next) => {
    console.log(`Se solicitó: ${req.method} ${req.url}`);
    next();
  });

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  app.get(
    "/api/health/db",
    crearHealthDb({
      secretoValido,
      consultar: () => supabaseAdmin.from("raza").select("id_raza").limit(1),
    }),
  );

  app.use("/api/perfiles", perfiles);
  app.use("/api/donativos", donativos);
  app.use("/api/solicitudes", solicitudes);
  app.use("/api/catalogo", catalogo);
  app.use("/api/voluntarios", voluntarios);
  app.use("/api/recordatorios", recordatorios);
  app.use("/api/notificaciones", notificaciones);

  return app;
}
