import { describe, it, expect, vi, beforeEach } from "vite-plus/test";

// Supabase falso: el donativo que regresa y el insert de la solicitud
const mocks = vi.hoisted(() => ({
  donativo: null,
  datosFiscales: null,
  insert: vi.fn(),
}));

vi.mock("../../src/config/supabaseClient.js", () => {
  const consulta = {
    select: () => consulta,
    eq: () => consulta,
    maybeSingle: async () => ({ data: mocks.donativo, error: null }),
  };
  return {
    supabaseAdmin: {
      from: () => ({ ...consulta, insert: mocks.insert }),
    },
  };
});

vi.mock("../../src/modules/donativos/http/modelosDonativos/datosFiscales.model.js", () => ({
  default: {
    getByUsuario: async () => mocks.datosFiscales,
    esRutaConstanciaValida: (idUsuario, ruta) => ruta === `${idUsuario}/constancia.pdf`,
  },
}));

import SolicitudCfdiModel from "../../src/modules/donativos/http/modelosDonativos/solicitudCfdi.model.js";

const ID_USUARIO = "977abfc8-3a2c-45a2-8020-ff544e21ec7e";
const DATOS_COMPLETOS = {
  rfc: "GALS950101AB1",
  razon_social: "Sofia Garcia",
  regimen_fiscal: "626",
  codigo_postal: "64000",
  correo_facturacion: "sofia@gmail.com",
  constancia_url: `${ID_USUARIO}/constancia.pdf`,
};

const crear = () => SolicitudCfdiModel.crear({ idDonativo: "don-1", idUsuario: ID_USUARIO });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.donativo = { id_donativo: "don-1", estado: "Validado" };
  mocks.datosFiscales = { ...DATOS_COMPLETOS };
  mocks.insert.mockResolvedValue({ error: null });
});

describe("SolicitudCfdiModel.crear (HU49)", () => {
  it("con datos fiscales y CSF crea la solicitud", async () => {
    expect(await crear()).toBe("creada");
    expect(mocks.insert).toHaveBeenCalledWith({ id_donativo: "don-1" });
  });

  it("si nunca guardo sus datos fiscales no crea la solicitud", async () => {
    mocks.datosFiscales = null;

    expect(await crear()).toBe("sin-datos-fiscales");
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("si falta el correo de facturacion no crea la solicitud", async () => {
    mocks.datosFiscales.correo_facturacion = "";

    expect(await crear()).toBe("sin-datos-fiscales");
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("si no ha subido su CSF no crea la solicitud", async () => {
    mocks.datosFiscales.constancia_url = null;

    expect(await crear()).toBe("sin-datos-fiscales");
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("un donativo sin validar se rechaza antes de revisar datos fiscales", async () => {
    mocks.donativo.estado = "Pendiente de validación";
    mocks.datosFiscales = null;

    expect(await crear()).toBe("no-validado");
  });
});
