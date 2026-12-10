import dogModel from "./modelosCatalogo/dog.model.js";
import multimediaModel from "./modelosCatalogo/multimedia.model.js";
import behaviourModel from "./modelosCatalogo/behaviour.model.js";
import sizeModel from "./modelosCatalogo/size.model.js";
import breedModel from "./modelosCatalogo/breed.model.js";
import { validarCambiosPerro } from "./dogValidation.js";
import { validarSubida } from "./uploadValidation.js";
import { getTokenFromReq } from "../../../utils/getTokenFromReq.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { validarLote } from "./loteValidation.js";
import { supabaseAdmin } from "../../../config/supabaseClient.js"; //Client de Supabase para operaciones directas si es necesario

import { r2Client, R2_BUCKET_NAME, R2_PUBLIC_URL } from "../../../config/r2Client.js"; // Cliente de R2 para subir archivos a Cloudflare R2

const LIMITE_ALMACENAMIENTO_MULTIMEDIA_BYTES = 10_200_547_328;

//===== Funciones de Subida de Documentos SUPEROPTIMIZADOS a Cloudflare R2 ====
// El archivo va directo del navegador a Storage; aquí solo se validan sus datos antes de firmar.
// Ruta de llamada
export const obtenerUrlSubidaMultimedia = async (req, res) => {
  try {
    const {
      error: errorValidacion,
      idCarpeta,
      nombre,
      mime,
      tamanoBytes,
    } = validarSubida(req.body);

    if (errorValidacion) {
      return res.status(400).json({ error: errorValidacion });
    }

    const bytesActuales = await multimediaModel.getTotalMultimediaBytes();

    // Se incluye el tamaño solicitado, no solo el total ya guardado.
    if (bytesActuales + tamanoBytes > LIMITE_ALMACENAMIENTO_MULTIMEDIA_BYTES) {
      return res.status(507).json({
        error: "Se alcanzó el límite de almacenamiento multimedia.",
      });
    }

    const key = `perros/${idCarpeta}/${Date.now()}_${nombre}`;

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
      ContentType: mime,
    });

    const uploadUrl = await getSignedUrl(r2Client, command, {
      expiresIn: 300,
    });

    const keyParaUrl = key.split("/").map(encodeURIComponent).join("/");
    const publicUrl = `${R2_PUBLIC_URL}/${keyParaUrl}`;

    return res.status(200).json({
      message: "Pase de subida generado exitosamente",
      uploadUrl,
      rutaFinal: key,
      publicUrl,
    });
  } catch (error) {
    console.error("Error al generar URL firmada:", error.message);
    return res.status(500).json({
      error: "No se pudo generar la URL de subida",
    });
  }
};

// ===== FIN Funciones de Subida de Documentos SUPEROPTIMIZADOS ====

// ===== Funciones GET Admin =====

export const getPerrosAdmin = async (req, res) => {
  try {
    const perros = await dogModel.getDogsAdmin();
    return res.status(200).json({
      success: true,
      data: perros,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Error interno al consultar los perros.",
    });
  }
};

export const getUsoAlmacenamientoAdmin = async (req, res) => {
  try {
    const usadoBytes = await multimediaModel.getTotalMultimediaBytes();
    const limiteBytes = LIMITE_ALMACENAMIENTO_MULTIMEDIA_BYTES;

    return res.status(200).json({
      usadoBytes,
      limiteBytes,
      disponibleBytes: Math.max(0, limiteBytes - usadoBytes),
      porcentaje: Number(((usadoBytes / limiteBytes) * 100).toFixed(2)),
    });
  } catch (error) {
    if (error.code === "MULTIMEDIA_TAMANO_NO_CALCULADO") {
      return res.status(500).json({
        error: "Existen registros de multimedia sin tamaño calculado.",
      });
    }

    console.error("Error al consultar el almacenamiento multimedia:", error.message);
    return res.status(500).json({
      error: "No se pudo consultar el almacenamiento multimedia.",
    });
  }
};

// Get Tamaños
export const getTamanos = async (req, res) => {
  try {
    const tamanos = await sizeModel.getSizes();
    return res.status(200).json({
      success: true,
      data: tamanos,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Error interno al consultar los tamaños.",
    });
  }
};

// Get Características
export const getCaracteristicas = async (req, res) => {
  try {
    const caracteristicas = await behaviourModel.getBehaviours();
    return res.status(200).json({
      success: true,
      data: caracteristicas,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Error interno al consultar las características.",
    });
  }
};

//Get getRazas
export const getRazas = async (req, res) => {
  try {
    const razas = await breedModel.getBreeds();
    return res.status(200).json({
      success: true,
      data: razas,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Error interno al consultar las razas.",
    });
  }
};

// ===== Fin Funciones GET Admin =====

// ===== Funciónes POST ====

// ===== Función POST Nuevo Perro (HU19)====

//funcion auxiliar de coercion de tipos
function mapToTypedValue(value, targetType) {
  // Forzar el tipo de dato según targetType, devolviendo un array con [isValid, cleanedValue]
  //En caso de que el valor no pueda ser convertido al tipo deseado, isValid será false y cleanedValue será null.
  switch (targetType) {
    case "string":
      return [true, String(value)];
    case "number":
      const num = Number(value);
      return [Number.isFinite(num), num];
    case "boolean":
      if (value === true || value === "true") return [true, true];
      if (value === false || value === "false") return [true, false];
      return [false, null];
    default:
      return [false, null];
  }
}

// funcion auxiliar para mapear el req entrante a un objeto que pueda ser insertado en la base de datos.
// Regresa 2 datos (bool & objeto) para saber si el mapeo fue exitoso o no.
// Helper para limpiar y capitalizar el texto del cuidador automáticamente
function normalizarTextoCuidador(texto) {
  if (!texto || typeof texto !== "string") return "";

  let limpio = texto.replace(/\s+/g, " ").trim();
  if (!limpio) return "";

  // Capitaliza la primera letra del párrafo y después de cada punto
  limpio = limpio.replace(/(^\w|[.!?]\s+\w)/g, (letra) => letra.toUpperCase());

  // Asegura punto final si el cuidador lo olvidó
  if (!/[.!?]$/.test(limpio)) {
    limpio += ".";
  }

  return limpio;
}

function mapRequestToDogData(reqBody) {
  var dogData = {
    nombre: "",
    sexo: "",
    edad_aprox: 0,
    tamano_medida: 0.0,
    descripcion: "",
    cuidado_especial: "",
    esterilizado: false,
    vacunado: false,
    estado: "",
    id_raza: "",
    id_tamano: "",
    multimedia: [],
    caracteres: [],
  };

  var isValid = true;
  var errorMessages = [];
  // 2. AGREGADO A CAMPOS OPCIONALES
  const optionalFields = new Set([
    "edad_aprox",
    "tamano_medida",
    "descripcion",
    "cuidado_especial",
  ]);

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  for (const key in dogData) {
    if (Object.prototype.hasOwnProperty.call(reqBody, key)) {
      const value = reqBody[key];

      if (value === null || value === undefined || value === "") {
        if (optionalFields.has(key)) continue;
        isValid = false;
        errorMessages.push(`El campo obligatorio '${key}' está vacío.`);
        break;
      }

      let cleanedValue = value;

      if (Array.isArray(dogData[key])) {
        if (!Array.isArray(value)) {
          isValid = false;
          errorMessages.push(`El campo '${key}' debe ser un array.`);
          break;
        }

        if (key === "caracteres") {
          const allElementsValid = value.every(
            (id) => typeof id === "string" && uuidRegex.test(id),
          );
          if (!allElementsValid) {
            isValid = false;
            errorMessages.push(`El array '${key}' contiene uno o más UUIDs inválidos.`);
            break;
          }
        }
      } else if (typeof dogData[key] === "object" && dogData[key] !== null) {
        if (typeof value !== "object" || value === null) {
          isValid = false;
          errorMessages.push(`El campo '${key}' debe ser un objeto.`);
          break;
        }
      } else {
        if (key === "id_raza" || key === "id_tamano") {
          if (typeof value !== "string" || !uuidRegex.test(value)) {
            isValid = false;
            errorMessages.push(`El campo '${key}' no tiene un formato UUID válido.`);
            break;
          }
        }

        const [valid, parsedValue] = mapToTypedValue(value, typeof dogData[key]);
        if (!valid) {
          isValid = false;
          errorMessages.push(`El campo '${key}' tiene un tipo de valor inválido.`);
          break;
        }

        // 3. SANITIZACIÓN Y VALIDACIÓN DE LONGITUD PARA CUIDADO_ESPECIAL
        if (key === "cuidado_especial") {
          if (parsedValue.length > 500) {
            isValid = false;
            errorMessages.push("El campo 'cuidado_especial' no puede exceder los 500 caracteres.");
            break;
          }
          cleanedValue = normalizarTextoCuidador(parsedValue);
        } else {
          cleanedValue = parsedValue;
        }
      }
      dogData[key] = cleanedValue;
    } else {
      // 4. CORRECCIÓN CLAVE: Si la llave no viene en el JSON pero es opcional, no marques error
      if (optionalFields.has(key)) continue;

      isValid = false;
      errorMessages.push(`Falta el campo requerido '${key}' en la solicitud.`);
      break;
    }
  }

  return { isValid, dogData, errorMessages };
}

export const postNuevoPerro = async (req, res) => {
  console.log("POST receiving call: ", req.body);
  try {
    const dogData = req.body;
    console.log("Datos recibidos para nuevo perro:", dogData);

    // Validar y mapear el reqBody a un objeto dogData
    const { isValid, dogData: mappedDogData, errorMessages } = mapRequestToDogData(dogData);

    if (!isValid) {
      //Imprimir los mensajes de error en la consola para debug
      logErrorMessages(errorMessages);
      //Responder con un error 400 al cliente
      return res.status(400).json({
        success: false,
        message: "Datos inválidos en la solicitud.",
        errors: errorMessages,
      });
    }

    // Comprueba en R2 que cada objeto ya existe y usa su ContentLength real
    // antes de entregarlo al RPC que registra el perro y sus archivos.
    mappedDogData.multimedia = await multimediaModel.verificarObjetosSubidos(
      mappedDogData.multimedia,
    );

    // Crear el nuevo perro en la base de datos mediante Stored Procedure (RPC) que maneja la inserción en todas las tablas relacionadas
    // 1. Inserción en tabla Perro: (Incluye Raza & Tamaño)
    console.log("Datos Mapeados para nuevo perro: ", mappedDogData);
    const perroCreado = await dogModel.createFullDog(mappedDogData);

    console.log("Operacion exitosa en supabase:");

    return res.status(200).json({
      success: true,
      data: perroCreado,
    });
  } catch (error) {
    console.error("Error al crear el perro o verificar su multimedia:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Error interno al crear el perro.",
    });
  }
};

// POST Carga por lote
export const postLotePerros = async (req, res) => {
  try {
    const filas = req.body?.perros;
    if (!Array.isArray(filas)) {
      return res.status(400).json({
        success: false,
        message: "Envía la lista de perros en el campo 'perros'.",
      });
    }

    // Catálogos actuales: si mañana agregan una raza, el lote ya la reconoce.
    const [razas, tamanos, caracteres] = await Promise.all([
      breedModel.getBreeds(),
      sizeModel.getSizes(),
      behaviourModel.getBehaviours(),
    ]);

    const { errores, perros } = validarLote(filas, { razas, tamanos, caracteres });

    if (errores.length > 0) {
      return res.status(400).json({
        success: false,
        message: "El archivo tiene errores. No se guardó ningún perro.",
        errores,
      });
    }

    const creados = await dogModel.createDogsLote(perros);

    return res.status(201).json({
      success: true,
      message: `Se registraron ${creados.length} perros.`,
      data: creados,
    });
  } catch (error) {
    console.error("Error en carga por lote:", error.message);
    return res.status(500).json({
      success: false,
      message: "No se pudo guardar el lote. No se guardó ningún perro.",
    });
  }
};
// ===== Fin M2.6 ====

// ===== Fin Función POST Nuevo Perro ====

// ===== SECCION HECHA POR IA ==========
// Función PATCH Desactivar Perro ====

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i; //verifica que tenga un id unico

export const desactivarPerro = async (req, res) => {
  try {
    const { id } = req.params;

    if (!UUID_REGEX.test(id || "")) {
      return res.status(400).json({
        success: false,
        message: "El id del perro no tiene un formato UUID válido.",
      });
    }

    const perro = await dogModel.desactivarPerro(id);

    if (!perro) {
      return res.status(404).json({
        success: false,
        message: "No se encontró el perro.",
      });
    }

    return res.status(200).json({
      success: true,
      data: perro,
    });
  } catch (error) {
    console.error("Error al desactivar el perro:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Error interno al desactivar el perro.",
    });
  }
};

// ===== Fin Función PATCH Desactivar Perro ====

// funciones de debug general
function logErrorMessages(messages) {
  //1. Si messages es un array, iterar y loguear cada mensaje
  if (Array.isArray(messages)) {
    messages.forEach((msg) => console.error(msg));
  } else {
    //2. Si messages es un string, loguear directamente
    console.error(messages);
  }
}

// ===== HU19C: editar ficha de perro (admin) =====
// Postgres: 22P02 = id con formato inválido, 23503 = llave foránea inexistente
const ID_INVALIDO = "22P02";
const FK_INEXISTENTE = "23503";

// GET /api/catalogo/admin/perros/:id
export const getPerroAdminById = async (req, res) => {
  try {
    const perro = await dogModel.getDogAdminById(req.params.id);
    if (!perro) {
      return res.status(404).json({ success: false, message: "El perro ya no existe." });
    }
    return res.status(200).json({ success: true, data: perro });
  } catch (error) {
    if (error.code === ID_INVALIDO) {
      return res.status(404).json({ success: false, message: "El perro ya no existe." });
    }
    return res.status(500).json({
      success: false,
      message: error.message || "Error interno al consultar el perro.",
    });
  }
};

// PATCH /api/catalogo/admin/perros/:id
// Acepta cualquier combinación de: columnas de la ficha (incluidos `estado` y el texto
// `cuidado_especial` de HU20), `caracteres` (lista completa de ids), `multimedia_agregar`
// ([{ url, tipo }]) y `multimedia_eliminar` (ids). Supabase no da transacciones desde aquí, así que los pasos van
// en orden y, si uno falla, los anteriores ya quedaron guardados: volver a enviar los mismos
// cambios es seguro porque cada paso solo aplica la diferencia.
export const updatePerroAdmin = async (req, res) => {
  const { errores, valores, relaciones } = validarCambiosPerro(req.body);
  if (Object.keys(errores).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Hay campos inválidos.",
      errors: errores,
    });
  }

  const { id } = req.params;
  const noExiste = () =>
    res.status(404).json({ success: false, message: "El perro ya no existe." });

  try {
    if (Object.keys(valores).length > 0) {
      if (!(await dogModel.updateDog(id, valores))) return noExiste();
    } else if (!(await dogModel.getDogAdminById(id))) {
      return noExiste();
    }

    if (relaciones.caracteres) await dogModel.setDogCaracteres(id, relaciones.caracteres);
    if (relaciones.multimedia_eliminar) {
      await multimediaModel.removeDogMultimedia(id, relaciones.multimedia_eliminar);
    }
    if (relaciones.multimedia_agregar) {
      await multimediaModel.addDogMultimediaBulk(id, relaciones.multimedia_agregar);
    }

    // Se vuelve a leer para devolver la ficha ya con las relaciones nuevas.
    const perro = await dogModel.getDogAdminById(id);
    if (!perro) return noExiste();
    return res.status(200).json({ success: true, data: perro });
  } catch (error) {
    if (error.code === ID_INVALIDO) return noExiste();
    if (error.code === FK_INEXISTENTE) {
      const errors = error.campo
        ? { [error.campo]: "Alguno de los valores seleccionados ya no existe." }
        : { id_raza: "Revisa la raza.", id_tamano: "Revisa el tamaño." };
      return res.status(400).json({
        success: false,
        message: error.campo
          ? "Alguno de los valores seleccionados ya no existe."
          : "La raza o el tamaño seleccionado no existe.",
        errors,
      });
    }
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Error interno al actualizar el perro.",
    });
  }
};

// ======= HU27: Bulking dog desactivation/Activation ======

export const patchActivateBulkDog = async (req, res) => {
  console.log("Bulking dog in backend.....");
  try {
    const request = req.body;
    console.log("Receiving list of ids for bulk: ", request);
    const idList = request.idList; //list of ids
    const action = request.action; //true or false
    console.log(`Setting ${action} on following dogs: ${idList} `);

    if (request == null) {
      return res.status(404).json({ success: false, message: "bulk vacío" });
    }

    //1. llamada a la BD de bulk
    const result = await dogModel.activarPerroBulk(idList, action);

    console.log("Bulking done correctly");
    return res.status(200).json({
      success: true,
      message: "Success in bulking update",
    });
  } catch (error) {
    console.log("Bulking transaction error: ", error);
    return res.status(500).json({
      success: false,
      message: "Internal error in bulking patch on BD",
    });
  }
};

// ==============================================
