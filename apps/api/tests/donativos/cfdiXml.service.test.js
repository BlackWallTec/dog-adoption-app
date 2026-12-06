import { describe, expect, it } from "vite-plus/test";
import {
  ErrorValidacionCfdi,
  validarArchivosPdfXml,
} from "../../src/modules/donativos/http/serviciosDonativos/cfdiXml.service.js";

function archivos() {
  return {
    pdf: {
      originalname: "constancia.PDF",
      mimetype: "application/octet-stream",
      size: 0,
      buffer: Buffer.from("contenido que no se inspecciona"),
    },
    xml: {
      originalname: "constancia.XML",
      mimetype: "application/octet-stream",
      size: 8,
      buffer: Buffer.from("xml libre"),
    },
  };
}

describe("validarArchivosPdfXml", () => {
  it("acepta PDF y XML por extensión sin inspeccionar MIME ni contenido", () => {
    expect(validarArchivosPdfXml(archivos())).toBeUndefined();
  });

  it("acepta un archivo vacío cuando el nombre tiene la extensión requerida", () => {
    const archivosPrueba = archivos();
    archivosPrueba.pdf.buffer = Buffer.alloc(0);

    expect(validarArchivosPdfXml(archivosPrueba)).toBeUndefined();
  });

  it("rechaza si falta uno de los archivos", () => {
    expect(() => validarArchivosPdfXml({ pdf: null, xml: archivos().xml })).toThrow(
      "Adjunta el archivo PDF.",
    );
  });

  it("rechaza archivos con extensión distinta", () => {
    const archivosPrueba = archivos();
    archivosPrueba.xml.originalname = "constancia.txt";

    try {
      validarArchivosPdfXml(archivosPrueba);
      throw new Error("Se esperaba un error de validación.");
    } catch (error) {
      expect(error).toBeInstanceOf(ErrorValidacionCfdi);
      expect(error.codigo).toBe("FORMATO_XML");
      expect(error.status).toBe(415);
    }
  });
});
