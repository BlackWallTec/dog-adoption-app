import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  ApiError,
  guardarPerroBD,
  obtenerUrlFirmada,
  subirArchivoMultimedia,
} from "./Api.service.js";

const respuesta = (status, data = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
});

describe("API de multimedia R2", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("mapea el error 507 de la solicitud de firma con un aviso claro", async () => {
    fetch.mockResolvedValue(respuesta(507, { message: "Quota exceeded" }));

    await expect(
      obtenerUrlFirmada("perro-1", "foto.webp", "image/webp", 500_000),
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 507,
      message: expect.stringMatching(/almacenamiento multimedia está lleno/i),
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
  });

  test("propaga 413 al registrar sin convertirlo en una respuesta exitosa", async () => {
    fetch.mockResolvedValue(respuesta(413, { message: "Object too large" }));

    await expect(
      guardarPerroBD({ nombre: "Luna", imagenes_urls: ["https://cdn.example/luna.webp"] }),
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 413,
      message: expect.stringMatching(/supera el límite/i),
    });
  });

  test("reutiliza la URL subida al reintentar y el PUT no envía credenciales", async () => {
    fetch
      .mockResolvedValueOnce(
        respuesta(200, {
          uploadUrl: "https://r2.example/signed-put",
          publicUrl: "https://cdn.example/clip.mp4",
        }),
      )
      .mockResolvedValueOnce(respuesta(200));

    const archivo = new File(["video"], "clip.mp4", { type: "video/mp4" });
    const subidas = new Map();
    const primera = await subirArchivoMultimedia(archivo, "perro-1", subidas);
    const segundoIntento = await subirArchivoMultimedia(archivo, "perro-1", subidas);

    expect(segundoIntento).toBe(primera);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      id_perro_temporal: "perro-1",
      nombreArchivo: "clip.mp4",
      tipoMime: "video/mp4",
      tamanoBytes: archivo.size,
    });
    expect(fetch.mock.calls[1][1]).toMatchObject({
      method: "PUT",
      credentials: "omit",
      headers: { "Content-Type": "video/mp4" },
      body: archivo,
    });
    expect(fetch.mock.calls[1][1].headers).not.toHaveProperty("Authorization");
    expect(fetch.mock.calls[1][1].headers).not.toHaveProperty("Cookie");
  });

  test("los errores del PUT también conservan su estado HTTP", async () => {
    fetch
      .mockResolvedValueOnce(
        respuesta(200, {
          uploadUrl: "https://r2.example/signed-put",
          publicUrl: "https://cdn.example/clip.mp4",
        }),
      )
      .mockResolvedValueOnce(respuesta(413));

    await expect(
      subirArchivoMultimedia(
        new File(["video"], "clip.mp4", { type: "video/mp4" }),
        "perro-1",
        new Map(),
      ),
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("firma y sube el archivo final WebP, incluyendo su tamaño comprimido", async () => {
    const canvas = {
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (callback, mime) => callback(new Blob(["compressed"], { type: mime })),
    };
    vi.stubGlobal("document", { createElement: () => canvas });
    vi.stubGlobal("createImageBitmap", async () => ({ width: 800, height: 600, close: vi.fn() }));
    fetch
      .mockResolvedValueOnce(
        respuesta(200, {
          uploadUrl: "https://r2.example/signed-put",
          publicUrl: "https://cdn.example/photo.webp",
        }),
      )
      .mockResolvedValueOnce(respuesta(200));

    await subirArchivoMultimedia(
      new File(["source"], "photo.png", { type: "image/png" }),
      "perro-1",
      new Map(),
    );

    const solicitudFirma = JSON.parse(fetch.mock.calls[0][1].body);
    const archivoSubido = fetch.mock.calls[1][1].body;
    expect(solicitudFirma).toMatchObject({
      nombreArchivo: "photo.webp",
      tipoMime: "image/webp",
      tamanoBytes: archivoSubido.size,
    });
    expect(archivoSubido).toBeInstanceOf(File);
    expect(archivoSubido.type).toBe("image/webp");
  });
});
