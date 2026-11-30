import dogModel from "./modelosCatalogo/dog.model.js";
import behaviorModel from "./modelosCatalogo/behaviour.model.js";
import multimediaModel from "./modelosCatalogo/multimedia.model.js";
import breedModel from "./modelosCatalogo/breed.model.js";
import sizeModel from "./modelosCatalogo/size.model.js";
import { leerFiltrosPerros } from "./dogFilters.js";

// HU24: opciones que el cliente puede elegir en los filtros del catálogo.
// Las columnas de texto de la BD pueden traer relleno (char(n)), por eso se recorta el nombre.
const aOpcion = (idColumna) => (fila) => ({
  id: fila[idColumna],
  nombre: String(fila.nombre ?? "").trim(),
});

export const getFiltros = async (req, res) => {
  try {
    const [razas, tamanos, caracteres] = await Promise.all([
      breedModel.getBreeds(),
      sizeModel.getSizes(),
      behaviorModel.getBehaviours(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        razas: razas.map(aOpcion("id_raza")),
        tamanos: tamanos.map(aOpcion("id_tamano")),
        caracteres: caracteres.map(aOpcion("id_caracter")),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Error interno al consultar las opciones de filtro.",
    });
  }
};

export const getDogById = async (req, res) => {
  try {
    const id = req.params.id;
    const dogInfo = await dogModel.getDogById(id);
    const dog = Array.isArray(dogInfo) ? dogInfo[0] : dogInfo;

    //Revisa que no este adoptado & que este activo.
    if (
      !dog ||
      dog.activo !== true ||
      String(dog.estado ?? "")
        .trim()
        .toLowerCase() === "adoptado"
    ) {
      return res.status(409).json({
        success: false,
        code: "DOG_NOT_AVAILABLE",
        message: "Este perrito ya no se encuentra disponible o fue adoptado.",
      });
    }

    const [behaviorInfo, multimediaInfo] = await Promise.all([
      behaviorModel.getDogBehaviourById(id),
      multimediaModel.getDogMultimediaById(id),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        dog: dogInfo,
        behavior: behaviorInfo,
        multimedia: multimediaInfo,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Error interno al consultar el perro.",
    });
  }
};

export const getDogs = async (req, res) => {
  // HU24: filtros opcionales (sexo, tamano, raza, edad, caracter). Sin filtros todo sigue igual.
  const { filtros, errores } = leerFiltrosPerros(req.query);
  const invalidos = Object.keys(errores);
  if (invalidos.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Parámetro inválido: ${invalidos.join(", ")}`,
    });
  }

  // 1. Leer limit y offset con valores seguros por defecto
  const limit = Math.min(parseInt(req.query.limit) || 10, 20); // Tope máximo de 20
  const offset = parseInt(req.query.offset) || 0;

  // En Supabase .range(from, to) es INCLUSIVO en ambos extremos
  const from = offset;
  const to = offset + limit - 1;

  try {
    const perros = await dogModel.getDogs(filtros, from, to);

    res.status(200).json({
      success: true,
      data: perros,
      meta: {
        per_page: limit,
        current_page: Math.floor(offset / limit) + 1,
        has_more: perros.length === limit,
      },
    });
  } catch (error) {
    // 22P02: un id (tamano, raza o caracter) no tiene el formato de la columna, p. ej. un uuid mal escrito
    if (error.code === "22P02") {
      return res.status(400).json({
        success: false,
        message: "Parámetro inválido: tamano, raza o caracter",
      });
    }
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

//
