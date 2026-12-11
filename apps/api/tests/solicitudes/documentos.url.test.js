import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { createSignedUrlMock } = vi.hoisted(() => ({
  createSignedUrlMock: vi.fn(),
}));

vi.mock("../../src/config/supabaseClient.js", () => ({
  supabaseAdmin: {
    storage: {
      from: vi.fn(() => ({
        createSignedUrl: createSignedUrlMock,
      })),
    },
  },
}));

import { firmarUrlDocumento } from "../../src/modules/solicitudes/http/modelosSolicitudes/documentos.url.js";

describe("firmarUrlDocumento", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createSignedUrlMock.mockResolvedValue({
      data: { signedUrl: "https://storage.example/signed/document.pdf" },
      error: null,
    });
  });

  it("extrae y decodifica la ruta de una URL pública, ignorando los query params", async () => {
    const url =
      "https://project.supabase.co/storage/v1/object/public/documento/solicitud%201/ine.pdf?download=1";

    await expect(firmarUrlDocumento(url)).resolves.toBe(
      "https://storage.example/signed/document.pdf",
    );
    expect(createSignedUrlMock).toHaveBeenCalledWith("solicitud 1/ine.pdf", 3600);
  });

  it("firma una ruta relativa con el vencimiento especificado", async () => {
    await firmarUrlDocumento("solicitud-1/ine.pdf", 120);

    expect(createSignedUrlMock).toHaveBeenCalledWith("solicitud-1/ine.pdf", 120);
  });

  it("devuelve el valor vacío tal cual sin intentar firmarlo", async () => {
    await expect(firmarUrlDocumento("")).resolves.toBe("");
    await expect(firmarUrlDocumento(null)).resolves.toBeNull();
    expect(createSignedUrlMock).not.toHaveBeenCalled();
  });

  it("devuelve null si Supabase no puede firmar la ruta", async () => {
    createSignedUrlMock.mockResolvedValue({
      data: null,
      error: { message: "NoSuchBucket" },
    });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(firmarUrlDocumento("solicitud-1/ine.pdf")).resolves.toBeNull();
    expect(consoleError).toHaveBeenCalled();

    consoleError.mockRestore();
  });
});
