const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_XML_BYTES = 10 * 1024 * 1024;

export class ErrorValidacionCfdi extends Error {
  constructor(codigo, mensaje, status = 400) {
    super(mensaje);
    this.name = "ErrorValidacionCfdi";
    this.codigo = codigo;
    this.status = status;
  }
}

function validarExtension(file, extension, etiqueta) {
  if (!file?.buffer) {
    throw new ErrorValidacionCfdi(`FALTA_${etiqueta}`, `Adjunta el archivo ${etiqueta}.`);
  }

  const extensionArchivo = file.originalname?.split(".").pop()?.toLowerCase();
  if (extensionArchivo !== extension) {
    throw new ErrorValidacionCfdi(
      `FORMATO_${etiqueta}`,
      `El archivo ${etiqueta} debe tener extensión .${extension}.`,
      415,
    );
  }
}

export function validarArchivosPdfXml({ pdf, xml }) {
  validarExtension(pdf, "pdf", "PDF");
  validarExtension(xml, "xml", "XML");
}

export const LIMITES_ARCHIVOS_CFDI = {
  pdf: MAX_PDF_BYTES,
  xml: MAX_XML_BYTES,
};
