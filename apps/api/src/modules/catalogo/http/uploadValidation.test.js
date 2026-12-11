import { describe, expect, test } from "vite-plus/test";
import { validarSubida } from "./uploadValidation.js";

const MiB = 1024 * 1024;

const solicitud = (nombreArchivo, tipoMime, tamanoBytes) =>
  validarSubida({
    id_perro_temporal: "registro-123",
    nombreArchivo,
    tipoMime,
    tamanoBytes,
  });

describe("validarSubida", () => {
  test("acepta WebP en el máximo de 1 MiB", () => {
    expect(solicitud("foto.webp", "image/webp", MiB)).toMatchObject({
      idCarpeta: "registro-123",
      nombre: "foto.webp",
      mime: "image/webp",
      tamanoBytes: MiB,
    });
  });

  test("acepta MP4 en el máximo de 12 MiB", () => {
    expect(solicitud("video.mp4", "video/mp4", 12 * MiB).error).toBeUndefined();
  });

  test.each([
    ["foto.webp", "image/webp", MiB + 1],
    ["video.mp4", "video/mp4", 12 * MiB + 1],
    ["foto.jpg", "image/jpeg", 100],
    ["video.mov", "video/quicktime", 100],
    ["video.webm", "video/webm", 100],
    ["foto.webp", "image/jpeg", 100],
  ])("rechaza formato/tamaño no permitido: %s (%s, %i bytes)", (nombre, mime, bytes) => {
    expect(solicitud(nombre, mime, bytes).error).toBeDefined();
  });
});
