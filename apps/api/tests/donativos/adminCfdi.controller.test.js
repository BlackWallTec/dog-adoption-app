import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { cfdiModel, validarArchivosMock, enviarCorreoMock } = vi.hoisted(() => ({
  cfdiModel: {
    obtenerContextoParaCarga: vi.fn(),
    guardarArchivos: vi.fn(),
    iniciarIntentoCorreo: vi.fn(),
    completarIntentoCorreo: vi.fn(),
    fallarIntentoCorreo: vi.fn(),
    obtenerArchivosParaReenvio: vi.fn(),
    listarDelCliente: vi.fn(),
    descargarParaCliente: vi.fn(),
  },
  validarArchivosMock: vi.fn(),
  enviarCorreoMock: vi.fn(),
}));

vi.mock("../../src/modules/donativos/http/modelosDonativos/cfdi.model.js", () => ({
  default: cfdiModel,
  ErrorFlujoCfdi: class ErrorFlujoCfdi extends Error {
    constructor(codigo, mensaje, status = 409) {
      super(mensaje);
      this.codigo = codigo;
      this.status = status;
    }
  },
}));

vi.mock("../../src/modules/donativos/http/serviciosDonativos/cfdiXml.service.js", () => ({
  ErrorValidacionCfdi: class ErrorValidacionCfdi extends Error {
    constructor(codigo, mensaje, status = 400) {
      super(mensaje);
      this.codigo = codigo;
      this.status = status;
    }
  },
  LIMITES_ARCHIVOS_CFDI: { pdf: 10 * 1024 * 1024, xml: 5 * 1024 * 1024 },
  validarArchivosPdfXml: validarArchivosMock,
}));

vi.mock("../../src/modules/donativos/http/serviciosDonativos/cfdiMail.service.js", () => ({
  enviarCfdiPorCorreo: enviarCorreoMock,
}));

import {
  confirmarCargaCfdi,
  reemplazarArchivosCfdi,
  reintentarCorreoCfdi,
  validarCargaCfdi,
} from "../../src/modules/donativos/http/adminCfdi.controller.js";
import { ErrorFlujoCfdi } from "../../src/modules/donativos/http/modelosDonativos/cfdi.model.js";

const idSolicitud = "b2e87183-0b85-4840-a5e7-5eae19dce391";
const contexto = {
  solicitud: { id_solicitud_cfdi: idSolicitud },
  donativo: {
    id_donativo: "f5348be0-4b19-4bf8-b72b-5721b51c5e93",
    monto: 125.5,
    usuario: { nombre: "Ana", apellidos: "Luna" },
  },
  datosFiscales: {
    rfc: "XAXX010101000",
    correo: "ana-cuenta@example.test",
  },
};
const archivos = {
  pdf: { buffer: Buffer.from("%PDF-1.7") },
  xml: { buffer: Buffer.from("<cfdi/>") },
};

function crearReq(body = {}) {
  return {
    params: { idSolicitud },
    body,
    files: { pdf: [archivos.pdf], xml: [archivos.xml] },
    user: { uuid: "admin-1" },
  };
}

function crearRes() {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
    set: vi.fn(),
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
}

describe("HU57 - CFDI administrativo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cfdiModel.obtenerContextoParaCarga.mockResolvedValue(contexto);
    cfdiModel.guardarArchivos.mockResolvedValue(contexto);
    cfdiModel.iniciarIntentoCorreo.mockResolvedValue({});
    cfdiModel.completarIntentoCorreo.mockResolvedValue(undefined);
    cfdiModel.fallarIntentoCorreo.mockResolvedValue(undefined);
    cfdiModel.obtenerArchivosParaReenvio.mockResolvedValue({
      ...contexto,
      pdf: archivos.pdf.buffer,
      xml: archivos.xml.buffer,
    });
    enviarCorreoMock.mockResolvedValue(undefined);
  });

  it("solo confirma las extensiones y no guarda archivos en la ruta de revisión", async () => {
    const res = crearRes();

    await validarCargaCfdi(crearReq(), res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ valido: true });
    expect(validarArchivosMock).toHaveBeenCalledWith(archivos);
    expect(cfdiModel.guardarArchivos).not.toHaveBeenCalled();
  });

  it("guarda los dos archivos y los envía sin un paso previo de confirmación", async () => {
    const res = crearRes();

    await confirmarCargaCfdi(crearReq(), res);

    expect(cfdiModel.guardarArchivos).toHaveBeenCalledWith({
      idSolicitud,
      idAdministrador: "admin-1",
      ...archivos,
    });
    expect(enviarCorreoMock).toHaveBeenCalledWith({
      destinatario: "ana-cuenta@example.test",
      nombre: "Ana Luna",
      pdf: archivos.pdf.buffer,
      xml: archivos.xml.buffer,
    });
    expect(cfdiModel.completarIntentoCorreo).toHaveBeenCalledWith(idSolicitud);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      almacenado: true,
      correo: { estado: "Enviado" },
    });
  });

  it("conserva los archivos e informa que el correo puede reintentarse", async () => {
    enviarCorreoMock.mockRejectedValue(new Error("Proveedor no disponible"));
    const res = crearRes();

    await confirmarCargaCfdi(crearReq(), res);

    expect(cfdiModel.guardarArchivos).toHaveBeenCalledOnce();
    expect(cfdiModel.fallarIntentoCorreo).toHaveBeenCalledWith(idSolicitud);
    expect(cfdiModel.completarIntentoCorreo).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      almacenado: true,
      correo: {
        estado: "Error",
        mensaje: "No se pudo enviar el correo. Los archivos siguen disponibles en la app.",
      },
    });
  });

  it("reintenta el correo usando los archivos ya guardados", async () => {
    const res = crearRes();

    await reintentarCorreoCfdi({ params: { idSolicitud } }, res);

    expect(cfdiModel.guardarArchivos).not.toHaveBeenCalled();
    expect(cfdiModel.iniciarIntentoCorreo).toHaveBeenCalledWith(idSolicitud, contexto.solicitud);
    expect(enviarCorreoMock).toHaveBeenCalledWith({
      destinatario: "ana-cuenta@example.test",
      nombre: "Ana Luna",
      pdf: archivos.pdf.buffer,
      xml: archivos.xml.buffer,
    });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("reemplaza ambos archivos y envía los nuevos al correo de la cuenta", async () => {
    const res = crearRes();

    await reemplazarArchivosCfdi(crearReq(), res);

    expect(validarArchivosMock).toHaveBeenCalledWith(archivos);
    expect(cfdiModel.guardarArchivos).toHaveBeenCalledWith({
      idSolicitud,
      idAdministrador: "admin-1",
      reemplazar: true,
      ...archivos,
    });
    expect(enviarCorreoMock).toHaveBeenCalledWith({
      destinatario: "ana-cuenta@example.test",
      nombre: "Ana Luna",
      pdf: archivos.pdf.buffer,
      xml: archivos.xml.buffer,
    });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("no envía los archivos si cambian antes de iniciar el correo", async () => {
    cfdiModel.iniciarIntentoCorreo.mockRejectedValue(
      new ErrorFlujoCfdi("CORREO_EN_PROCESO", "Los archivos cambiaron"),
    );
    const res = crearRes();

    await reemplazarArchivosCfdi(crearReq(), res);

    expect(enviarCorreoMock).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(409);
  });

  it("permite reintentar con los archivos reemplazados cuando Gmail falla", async () => {
    const nuevos = {
      pdf: Buffer.from("nuevo pdf"),
      xml: Buffer.from("nuevo xml"),
    };
    const solicitudReemplazada = {
      ...contexto.solicitud,
      pdf_storage_path: "nueva-ruta.pdf",
      xml_storage_path: "nueva-ruta.xml",
    };
    const guardado = { ...contexto, solicitud: solicitudReemplazada };
    cfdiModel.guardarArchivos.mockResolvedValue(guardado);
    cfdiModel.obtenerArchivosParaReenvio.mockResolvedValue({ ...guardado, ...nuevos });
    enviarCorreoMock.mockRejectedValueOnce(new Error("SMTP no disponible"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const primeraRespuesta = crearRes();

    try {
      await reemplazarArchivosCfdi(
        {
          ...crearReq(),
          files: { pdf: [{ buffer: nuevos.pdf }], xml: [{ buffer: nuevos.xml }] },
        },
        primeraRespuesta,
      );

      expect(primeraRespuesta.json).toHaveBeenCalledWith(
        expect.objectContaining({
          almacenado: true,
          correo: expect.objectContaining({ estado: "Error" }),
        }),
      );
      expect(cfdiModel.fallarIntentoCorreo).toHaveBeenCalledWith(idSolicitud);

      const segundaRespuesta = crearRes();
      await reintentarCorreoCfdi({ params: { idSolicitud } }, segundaRespuesta);

      expect(cfdiModel.iniciarIntentoCorreo).toHaveBeenLastCalledWith(
        idSolicitud,
        solicitudReemplazada,
      );
      expect(enviarCorreoMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ pdf: nuevos.pdf, xml: nuevos.xml }),
      );
      expect(segundaRespuesta.json).toHaveBeenCalledWith({
        almacenado: true,
        correo: { estado: "Enviado" },
      });
    } finally {
      log.mockRestore();
    }
  });
});
