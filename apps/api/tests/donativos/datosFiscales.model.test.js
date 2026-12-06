import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { fromMock, storageFromMock, crearUrlFirmadaMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  storageFromMock: vi.fn(),
  crearUrlFirmadaMock: vi.fn(),
}));

vi.mock("../../src/config/supabaseClient.js", () => ({
  supabaseAdmin: {
    from: fromMock,
    storage: { from: storageFromMock },
  },
}));

import DatosFiscalesModel from "../../src/modules/donativos/http/modelosDonativos/datosFiscales.model.js";

function crearQuery(resultado) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(resultado),
    update: vi.fn().mockReturnThis(),
  };
}

describe("DatosFiscalesModel.crearUrlFirmadaConstancia", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storageFromMock.mockReturnValue({ createSignedUrl: crearUrlFirmadaMock });
  });

  it("genera una URL temporal en el bucket privado de constancias", async () => {
    crearUrlFirmadaMock.mockResolvedValue({
      data: { signedUrl: "https://storage.example/constancia" },
      error: null,
    });

    await expect(
      DatosFiscalesModel.crearUrlFirmadaConstancia(
        "00000000-0000-4000-8000-000000000001",
        "00000000-0000-4000-8000-000000000001/constancia.pdf",
      ),
    ).resolves.toBe("https://storage.example/constancia");

    expect(storageFromMock).toHaveBeenCalledWith("constancias-fiscales");
    expect(crearUrlFirmadaMock).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000001/constancia.pdf",
      300,
    );
  });

  it("rechaza rutas de constancia que no pertenecen al donante", async () => {
    await expect(
      DatosFiscalesModel.crearUrlFirmadaConstancia(
        "00000000-0000-4000-8000-000000000001",
        "00000000-0000-4000-8000-000000000002/constancia.pdf",
      ),
    ).rejects.toThrow("La ruta de la constancia fiscal no es válida.");

    expect(storageFromMock).not.toHaveBeenCalled();
  });
});

describe("DatosFiscalesModel datos de cuenta", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("consulta el correo de cuenta junto con los datos fiscales", async () => {
    const resultado = {
      data: {
        id_usuario: "usuario-1",
        rfc: "GOMS990101AB1",
        correo: "sofia@example.com",
      },
      error: null,
    };
    const query = crearQuery(resultado);
    fromMock.mockReturnValue(query);

    await expect(DatosFiscalesModel.getByUsuario("usuario-1")).resolves.toBe(resultado.data);

    expect(query.select).toHaveBeenCalledWith(
      "id_usuario, rfc, razon_social, regimen_fiscal, codigo_postal, correo, constancia_url",
    );
    expect(query.eq).toHaveBeenCalledWith("id_usuario", "usuario-1");
  });

  it("actualiza solo campos fiscales y conserva el correo de cuenta", async () => {
    const resultado = { data: [{ id_usuario: "usuario-1" }], error: null };
    const query = crearQuery(resultado);
    query.select.mockResolvedValue(resultado);
    fromMock.mockReturnValue(query);

    await expect(
      DatosFiscalesModel.update("usuario-1", {
        rfc: "GOMS990101AB1",
        razonSocial: "Sofía Gómez",
        regimenFiscal: "626",
        codigoPostal: "76000",
      }),
    ).resolves.toBe(true);

    expect(query.update).toHaveBeenCalledWith({
      rfc: "GOMS990101AB1",
      razon_social: "Sofía Gómez",
      regimen_fiscal: "626",
      codigo_postal: "76000",
    });
  });
});
