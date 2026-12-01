import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { supabaseAdmin, downloadMock, uploadMock, removeMock, getDatosFiscalesMock } = vi.hoisted(
  () => {
    const solicitudQuery = {
      select: vi.fn(),
      eq: vi.fn(),
      update: vi.fn(),
      is: vi.fn(),
      neq: vi.fn(),
      maybeSingle: vi.fn(),
    };
    const donativoQuery = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(),
    };
    const fromMock = vi.fn();
    const downloadMock = vi.fn();
    const uploadMock = vi.fn();
    const removeMock = vi.fn();
    const getDatosFiscalesMock = vi.fn();
    const bucket = {
      download: downloadMock,
      upload: uploadMock,
      remove: removeMock,
    };
    const supabaseAdmin = {
      from: fromMock,
      storage: {
        from: vi.fn(() => bucket),
      },
    };

    solicitudQuery.select.mockReturnValue(solicitudQuery);
    solicitudQuery.eq.mockReturnValue(solicitudQuery);
    solicitudQuery.update.mockReturnValue(solicitudQuery);
    solicitudQuery.is.mockReturnValue(solicitudQuery);
    solicitudQuery.neq.mockReturnValue(solicitudQuery);
    donativoQuery.select.mockReturnValue(donativoQuery);
    donativoQuery.eq.mockReturnValue(donativoQuery);
    fromMock.mockImplementation((table) =>
      table === "solicitud_cfdi" ? solicitudQuery : donativoQuery,
    );

    return { supabaseAdmin, downloadMock, uploadMock, removeMock, getDatosFiscalesMock };
  },
);

vi.mock("../../src/config/supabaseClient.js", () => ({ supabaseAdmin }));

vi.mock("../../src/modules/donativos/http/modelosDonativos/datosFiscales.model.js", () => ({
  default: { getByUsuario: getDatosFiscalesMock },
}));

import CfdiModel from "../../src/modules/donativos/http/modelosDonativos/cfdi.model.js";

const solicitudQuery = supabaseAdmin.from("solicitud_cfdi");
const donativoQuery = supabaseAdmin.from("donativo");
const idSolicitud = "b2e87183-0b85-4840-a5e7-5eae19dce391";
const solicitud = {
  id_solicitud_cfdi: idSolicitud,
  id_donativo: "donativo-1",
  cfdi_uuid: "E9BF9F1A-1445-4DE3-A372-47FA82FCBD0C",
  pdf_storage_path: `${idSolicitud}/cfdi.pdf`,
  xml_storage_path: `${idSolicitud}/cfdi.xml`,
};
const solicitudSinCfdi = {
  id_solicitud_cfdi: idSolicitud,
  id_donativo: "donativo-1",
  estado: "Pendiente de atención",
  cfdi_uuid: null,
  pdf_storage_path: null,
  xml_storage_path: null,
};

describe("CfdiModel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    solicitudQuery.maybeSingle.mockReset();
    donativoQuery.maybeSingle.mockReset();
    uploadMock.mockReset();
    solicitudQuery.maybeSingle.mockResolvedValue({ data: solicitud, error: null });
    donativoQuery.maybeSingle.mockResolvedValue({
      data: { id_usuario: "titular-1" },
      error: null,
    });
    downloadMock.mockResolvedValue({
      data: new Blob(["%PDF-1.7"]),
      error: null,
    });
    getDatosFiscalesMock.mockResolvedValue({
      rfc: "XAXX010101000",
      correo: "ana-cuenta@example.test",
    });
  });

  it("permite cargar archivos si solo está disponible el correo registrado", async () => {
    solicitudQuery.maybeSingle.mockResolvedValueOnce({
      data: solicitudSinCfdi,
      error: null,
    });
    donativoQuery.maybeSingle.mockResolvedValueOnce({
      data: { id_usuario: "titular-1", estado: "Validado" },
      error: null,
    });
    getDatosFiscalesMock.mockResolvedValueOnce({
      rfc: null,
      correo: "ana-cuenta@example.test",
    });

    await expect(CfdiModel.obtenerContextoParaCarga(idSolicitud)).resolves.toMatchObject({
      datosFiscales: { rfc: null, correo: "ana-cuenta@example.test" },
    });
  });

  it("no descarga un CFDI cuando la solicitud pertenece a otro usuario", async () => {
    const resultado = await CfdiModel.descargarParaCliente(idSolicitud, "otro-usuario", "pdf");

    expect(resultado).toBeNull();
    expect(downloadMock).not.toHaveBeenCalled();
  });

  it("descarga el archivo privado solo para el titular de la donación", async () => {
    const resultado = await CfdiModel.descargarParaCliente(idSolicitud, "titular-1", "pdf");

    expect(supabaseAdmin.storage.from).toHaveBeenCalledWith("cfdi-documentos");
    expect(downloadMock).toHaveBeenCalledWith(solicitud.pdf_storage_path);
    expect(resultado).toEqual({
      uuid: solicitud.cfdi_uuid,
      buffer: Buffer.from("%PDF-1.7"),
      contentType: "application/pdf",
    });
  });

  it("limpia el PDF privado si falla la carga del XML", async () => {
    solicitudQuery.maybeSingle
      .mockResolvedValueOnce({ data: solicitudSinCfdi, error: null })
      .mockResolvedValueOnce({ data: null, error: null });
    donativoQuery.maybeSingle.mockResolvedValue({
      data: { id_usuario: "titular-1", estado: "Validado", monto: 125 },
      error: null,
    });
    uploadMock
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: "Fallo de almacenamiento" } });
    removeMock.mockResolvedValue({ error: null });

    await expect(
      CfdiModel.guardarArchivos({
        idSolicitud,
        idAdministrador: "admin-1",
        pdf: { buffer: Buffer.from("%PDF-1.7") },
        xml: { buffer: Buffer.from("<cfdi/>") },
      }),
    ).rejects.toThrow("No se pudo guardar el XML del CFDI: Fallo de almacenamiento");

    expect(removeMock).toHaveBeenCalledWith([uploadMock.mock.calls[0][0]]);
  });

  it("reemplaza solo tras asociar ambos archivos nuevos y elimina los anteriores", async () => {
    solicitudQuery.maybeSingle
      .mockResolvedValueOnce({
        data: { ...solicitud, estado: "Pendiente de atención", correo_estado: "Error" },
        error: null,
      })
      .mockResolvedValueOnce({ data: { id_solicitud_cfdi: idSolicitud }, error: null });
    donativoQuery.maybeSingle.mockResolvedValue({
      data: { id_usuario: "titular-1", estado: "Validado" },
      error: null,
    });
    uploadMock.mockResolvedValue({ error: null });
    removeMock.mockResolvedValue({ error: null });

    const resultado = await CfdiModel.guardarArchivos({
      idSolicitud,
      idAdministrador: "admin-1",
      reemplazar: true,
      pdf: { buffer: Buffer.from("nuevo pdf") },
      xml: { buffer: Buffer.from("nuevo xml") },
    });

    expect(resultado.solicitud.pdf_storage_path).toMatch(
      new RegExp(`^${idSolicitud}/CSF-[0-9a-f-]+\\.pdf$`),
    );
    expect(resultado.solicitud.xml_storage_path).toBe(
      resultado.solicitud.pdf_storage_path.replace(/\.pdf$/, ".xml"),
    );
    expect(solicitudQuery.eq).toHaveBeenCalledWith("pdf_storage_path", solicitud.pdf_storage_path);
    expect(solicitudQuery.eq).toHaveBeenCalledWith("xml_storage_path", solicitud.xml_storage_path);
    expect(solicitudQuery.eq).toHaveBeenCalledWith("correo_estado", "Error");
    expect(removeMock).toHaveBeenCalledWith([
      solicitud.pdf_storage_path,
      solicitud.xml_storage_path,
    ]);

    solicitudQuery.maybeSingle.mockResolvedValueOnce({
      data: { ...resultado.solicitud, correo_estado: "Error" },
      error: null,
    });
    downloadMock
      .mockResolvedValueOnce({ data: new Blob(["nuevo pdf"]), error: null })
      .mockResolvedValueOnce({ data: new Blob(["nuevo xml"]), error: null });
    const archivosGuardados = await CfdiModel.obtenerArchivosParaReenvio(idSolicitud);
    expect(downloadMock).toHaveBeenCalledWith(resultado.solicitud.pdf_storage_path);
    expect(downloadMock).toHaveBeenCalledWith(resultado.solicitud.xml_storage_path);
    expect(archivosGuardados.pdf).toEqual(Buffer.from("nuevo pdf"));
    expect(archivosGuardados.xml).toEqual(Buffer.from("nuevo xml"));
  });

  it("conserva los archivos anteriores si falla la primera subida", async () => {
    solicitudQuery.maybeSingle.mockResolvedValueOnce({
      data: { ...solicitud, estado: "Pendiente de atención", correo_estado: "Error" },
      error: null,
    });
    donativoQuery.maybeSingle.mockResolvedValue({
      data: { id_usuario: "titular-1", estado: "Validado" },
      error: null,
    });
    uploadMock.mockResolvedValueOnce({ error: { message: "Fallo de almacenamiento" } });

    await expect(
      CfdiModel.guardarArchivos({
        idSolicitud,
        idAdministrador: "admin-1",
        reemplazar: true,
        pdf: { buffer: Buffer.from("nuevo pdf") },
        xml: { buffer: Buffer.from("nuevo xml") },
      }),
    ).rejects.toThrow("No se pudo guardar el PDF");
    expect(uploadMock).toHaveBeenCalledOnce();
    expect(solicitudQuery.update).not.toHaveBeenCalled();
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("conserva los archivos anteriores si falla la segunda subida", async () => {
    solicitudQuery.maybeSingle.mockResolvedValueOnce({
      data: { ...solicitud, estado: "Pendiente de atención", correo_estado: "Error" },
      error: null,
    });
    donativoQuery.maybeSingle.mockResolvedValue({
      data: { id_usuario: "titular-1", estado: "Validado" },
      error: null,
    });
    uploadMock
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: "Fallo de almacenamiento" } });
    removeMock.mockResolvedValue({ error: null });

    await expect(
      CfdiModel.guardarArchivos({
        idSolicitud,
        idAdministrador: "admin-1",
        reemplazar: true,
        pdf: { buffer: Buffer.from("nuevo pdf") },
        xml: { buffer: Buffer.from("nuevo xml") },
      }),
    ).rejects.toThrow("No se pudo guardar el XML");
    expect(solicitudQuery.update).not.toHaveBeenCalled();
    expect(removeMock).toHaveBeenCalledWith([uploadMock.mock.calls[0][0]]);
    expect(removeMock).not.toHaveBeenCalledWith([
      solicitud.pdf_storage_path,
      solicitud.xml_storage_path,
    ]);
  });

  it("no reemplaza archivos mientras un correo está en proceso", async () => {
    solicitudQuery.maybeSingle.mockResolvedValueOnce({
      data: { ...solicitud, estado: "Pendiente de atención", correo_estado: "Enviando" },
      error: null,
    });
    await expect(
      CfdiModel.guardarArchivos({ idSolicitud, idAdministrador: "admin-1", reemplazar: true }),
    ).rejects.toThrow("Solo se pueden reemplazar archivos cuando falló el envío");
    expect(uploadMock).not.toHaveBeenCalled();
  });

  it("no reemplaza archivos de una solicitud ya atendida", async () => {
    solicitudQuery.maybeSingle.mockResolvedValueOnce({
      data: { ...solicitud, estado: "Atendida", correo_estado: "Enviado" },
      error: null,
    });

    await expect(
      CfdiModel.guardarArchivos({ idSolicitud, idAdministrador: "admin-1", reemplazar: true }),
    ).rejects.toThrow("La solicitud ya no está pendiente");
    expect(uploadMock).not.toHaveBeenCalled();
    expect(solicitudQuery.update).not.toHaveBeenCalled();
  });

  it("descarta la nueva pareja si otra operación cambió la solicitud durante la carga", async () => {
    solicitudQuery.maybeSingle
      .mockResolvedValueOnce({
        data: { ...solicitud, estado: "Pendiente de atención", correo_estado: "Error" },
        error: null,
      })
      .mockResolvedValueOnce({ data: null, error: null });
    donativoQuery.maybeSingle.mockResolvedValue({
      data: { id_usuario: "titular-1", estado: "Validado" },
      error: null,
    });
    uploadMock.mockResolvedValue({ error: null });
    removeMock.mockResolvedValue({ error: null });

    await expect(
      CfdiModel.guardarArchivos({
        idSolicitud,
        idAdministrador: "admin-1",
        reemplazar: true,
        pdf: { buffer: Buffer.from("nuevo pdf") },
        xml: { buffer: Buffer.from("nuevo xml") },
      }),
    ).rejects.toThrow("La solicitud cambió durante la carga");
    expect(removeMock).toHaveBeenCalledWith([
      uploadMock.mock.calls[0][0],
      uploadMock.mock.calls[1][0],
    ]);
  });

  it("no elimina los archivos nuevos si no se pudo confirmar la actualización de la base de datos", async () => {
    solicitudQuery.maybeSingle
      .mockResolvedValueOnce({
        data: { ...solicitud, estado: "Pendiente de atención", correo_estado: "Error" },
        error: null,
      })
      .mockResolvedValueOnce({ data: null, error: { message: "Conexión perdida" } });
    donativoQuery.maybeSingle.mockResolvedValue({
      data: { id_usuario: "titular-1", estado: "Validado" },
      error: null,
    });
    uploadMock.mockResolvedValue({ error: null });

    await expect(
      CfdiModel.guardarArchivos({
        idSolicitud,
        idAdministrador: "admin-1",
        reemplazar: true,
        pdf: { buffer: Buffer.from("nuevo pdf") },
        xml: { buffer: Buffer.from("nuevo xml") },
      }),
    ).rejects.toThrow("No se pudo confirmar la asociación");
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("no inicia un envío con archivos que ya fueron reemplazados", async () => {
    solicitudQuery.maybeSingle
      .mockResolvedValueOnce({
        data: { ...solicitud, correo_estado: "Pendiente de envío", correo_intentos: 0 },
        error: null,
      })
      .mockResolvedValueOnce({ data: null, error: null });

    await expect(
      CfdiModel.iniciarIntentoCorreo(idSolicitud, {
        pdf_storage_path: "anteriores.pdf",
        xml_storage_path: "anteriores.xml",
      }),
    ).rejects.toThrow("Los archivos cambiaron");
    expect(solicitudQuery.eq).toHaveBeenCalledWith("pdf_storage_path", "anteriores.pdf");
    expect(solicitudQuery.eq).toHaveBeenCalledWith("xml_storage_path", "anteriores.xml");
  });
});
