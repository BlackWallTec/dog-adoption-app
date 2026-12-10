import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import {
  ACCEPT,
  MAX_IMAGEN_BYTES,
  MAX_VIDEO_BYTES,
  clasificarArchivo,
  esVideo,
  nombreSeguro,
  prepararArchivoMultimedia,
  resumenGaleria,
  validarArchivoMultimedia,
} from "./perroMultimedia.js";

const archivo = (name, type = "", size = 1) => ({ name, type, size });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HU19C: clasificarArchivo", () => {
  test.each([
    ["luna.JPG", "image/jpeg"],
    ["luna.jpeg", "image/jpeg"],
    ["luna.png", "image/png"],
    ["luna.webp", "image/webp"],
  ])("acepta imágenes de entrada %s y las destina a WebP", (name, type) => {
    expect(clasificarArchivo(archivo(name, type))).toMatchObject({
      mime: "image/webp",
      tipo: "imagen",
    });
  });

  test("acepta MP4 y rechaza MOV, WebM, OGG y MIME contradictorios", () => {
    expect(clasificarArchivo(archivo("juego.mp4", "video/mp4"))).toMatchObject({
      mime: "video/mp4",
      tipo: "video",
    });
    expect(clasificarArchivo(archivo("clip.mov", "video/quicktime"))).toBeNull();
    expect(clasificarArchivo(archivo("clip.webm", "video/webm"))).toBeNull();
    expect(clasificarArchivo(archivo("clip.ogg", "video/ogg"))).toBeNull();
    expect(clasificarArchivo(archivo("luna.png", "image/jpeg"))).toBeNull();
    expect(clasificarArchivo(archivo("juego.mp4", "image/jpeg"))).toBeNull();
    expect(clasificarArchivo(archivo("sinextension"))).toBeNull();
    expect(clasificarArchivo(null)).toBeNull();
  });

  test("rechaza videos mayores a 12 MiB y publica solo formatos válidos en accept", () => {
    expect(validarArchivoMultimedia(archivo("ok.mp4", "video/mp4", MAX_VIDEO_BYTES))).toBeNull();
    expect(
      validarArchivoMultimedia(archivo("grande.mp4", "video/mp4", MAX_VIDEO_BYTES + 1)),
    ).toMatch(/12 MiB/);
    expect(ACCEPT).toContain(".png");
    expect(ACCEPT).toContain(".webp");
    expect(ACCEPT).not.toContain(".mov");
    expect(ACCEPT).not.toContain(".webm");
  });
});

describe("prepararArchivoMultimedia", () => {
  test("genera un WebP real bajo 1 MiB y limita el lienzo a 1280 px", async () => {
    const calidades = [];
    let dimensionesPintadas;
    const contexto = {
      drawImage: (_imagen, _x, _y, ancho, alto) => {
        dimensionesPintadas = { ancho, alto };
      },
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => contexto),
      toBlob: (callback, mime, calidad) => {
        calidades.push(calidad);
        const size = calidad >= 0.75 ? MAX_IMAGEN_BYTES + 25_000 : 900_000;
        callback(new Blob([new Uint8Array(size)], { type: mime }));
      },
    };
    vi.stubGlobal("document", { createElement: vi.fn(() => canvas) });
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 2560, height: 1600, close: vi.fn() })),
    );

    const original = new File(["jpeg"], "Perro León.jpg", {
      type: "image/jpeg",
      lastModified: 123,
    });
    const preparado = await prepararArchivoMultimedia(original);

    expect(preparado).toBeInstanceOf(File);
    expect(preparado.name).toBe("Perro León.webp");
    expect(preparado.type).toBe("image/webp");
    expect(preparado.size).toBeLessThanOrEqual(MAX_IMAGEN_BYTES);
    expect(dimensionesPintadas.ancho).toBeLessThanOrEqual(1280);
    expect(dimensionesPintadas.alto).toBeLessThanOrEqual(1280);
    expect(calidades.slice(0, 3)).toEqual([0.8, 0.75, 0.7]);
  });

  test("rechaza conversión que no produzca WebP", async () => {
    const canvas = {
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (callback) => callback(new Blob(["not-webp"], { type: "image/png" })),
    };
    vi.stubGlobal("document", { createElement: () => canvas });
    vi.stubGlobal("createImageBitmap", async () => ({ width: 10, height: 10, close: vi.fn() }));

    await expect(
      prepararArchivoMultimedia(new File(["image"], "foto.png", { type: "image/png" })),
    ).rejects.toThrow(/WebP/);
  });

  test("no permite imágenes no compatibles ni videos que excedan el peso", async () => {
    await expect(prepararArchivoMultimedia(archivo("foto.gif", "image/gif"))).rejects.toThrow(
      /Formato no compatible/,
    );
    await expect(
      prepararArchivoMultimedia(archivo("clip.mp4", "video/mp4", MAX_VIDEO_BYTES + 1)),
    ).rejects.toThrow(/12 MiB/);
  });
});

describe("HU19C: nombreSeguro", () => {
  test("quita acentos, espacios y símbolos pero conserva la extensión", () => {
    expect(nombreSeguro("Perro León (1).webp")).toBe("Perro_Leon_1_.webp");
    expect(nombreSeguro("foto con espacios.mp4")).toBe("foto_con_espacios.mp4");
    expect(nombreSeguro("ya-esta_bien.v2.mp4")).toBe("ya-esta_bien.v2.mp4");
  });

  test("nunca devuelve un nombre vacío", () => {
    expect(nombreSeguro("")).toBe("archivo");
    expect(nombreSeguro(null)).toBe("archivo");
    expect(nombreSeguro("🐶")).toBe("_");
  });
});

describe("HU19C: esVideo", () => {
  test("usa el tipo de la BD y conserva compatibilidad visual con URLs anteriores", () => {
    expect(esVideo({ tipo: "video", url: "https://x/a.jpg" })).toBe(true);
    expect(esVideo({ tipo: "imagen ", url: "https://x/a.mp4" })).toBe(false);
    expect(esVideo({ url: "https://x/a.MOV?token=1" })).toBe(true);
    expect(esVideo({ url: "https://x/a.webm" })).toBe(true);
    expect(esVideo({ url: "https://x/a.jpg" })).toBe(false);
    expect(esVideo(null)).toBe(false);
  });
});

describe("HU19C: resumenGaleria", () => {
  test("cuenta lo que quedará tras guardar", () => {
    expect(resumenGaleria({ existentes: 3 })).toBe("3 archivos");
    expect(resumenGaleria({ existentes: 1 })).toBe("1 archivo");
    expect(resumenGaleria({ existentes: 3, nuevos: 1 })).toBe("4 archivos · 1 nuevo");
    expect(resumenGaleria({ existentes: 3, quitadas: 2, nuevos: 2 })).toBe(
      "3 archivos · 2 nuevos · 2 por quitar",
    );
  });

  test("sin archivos dice que no hay fotos ni videos", () => {
    expect(resumenGaleria()).toBe("Sin fotos ni videos");
    expect(resumenGaleria({ existentes: 2, quitadas: 2 })).toBe(
      "Sin fotos ni videos · 2 por quitar",
    );
  });

  test("nunca da un total negativo", () => {
    expect(resumenGaleria({ existentes: 1, quitadas: 5 })).toBe(
      "Sin fotos ni videos · 5 por quitar",
    );
  });
});
