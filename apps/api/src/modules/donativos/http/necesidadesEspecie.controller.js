import NecesidadEspecieModel from "./modelosDonativos/necesidadEspecie.model.js";

export const CATEGORIAS_ESPECIE = [
  "Alimento",
  "Limpieza",
  "Medicamento",
  "Cobijas",
  "Material",
  "Otro",
];
export const MAX_NECESIDADES = 50;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TELEFONO_REGEX = /^\+?\d{10,13}$/;

// "" o sin valor se guarda como null; si no es texto regresa undefined para marcarlo inválido
const textoOpcional = (valor) => {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== "string") return undefined;
  const limpio = valor.trim();
  return limpio || null;
};

// Quita espacios, guiones, puntos y paréntesis antes de revisar el número
const limpiarTelefono = (valor) => {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== "string") return undefined;
  const limpio = valor.replace(/[\s\-.()]/g, "");
  return limpio || null;
};

// Regresa { datos } si todo está bien o { error } con el mensaje para el admin
export const validarNecesidad = (body) => {
  const nombre = typeof body?.nombre === "string" ? body.nombre.trim() : "";
  if (nombre.length < 2 || nombre.length > 80) {
    return { error: "El nombre debe tener entre 2 y 80 caracteres." };
  }

  const descripcion = textoOpcional(body?.descripcion);
  if (descripcion === undefined || (descripcion && descripcion.length > 300)) {
    return { error: "La descripción puede tener máximo 300 caracteres." };
  }

  const categoria = body?.categoria;
  if (!CATEGORIAS_ESPECIE.includes(categoria)) {
    return { error: `Elige una categoría válida: ${CATEGORIAS_ESPECIE.join(", ")}.` };
  }

  return { datos: { nombre, descripcion, categoria } };
};

// En el contacto todo es opcional
export const validarContacto = (body) => {
  const telefono = limpiarTelefono(body?.telefono);
  if (telefono === undefined || (telefono && !TELEFONO_REGEX.test(telefono))) {
    return { error: "El teléfono debe tener de 10 a 13 dígitos (puede iniciar con +)." };
  }

  const whatsapp = limpiarTelefono(body?.whatsapp);
  if (whatsapp === undefined || (whatsapp && !TELEFONO_REGEX.test(whatsapp))) {
    return { error: "El WhatsApp debe tener de 10 a 13 dígitos (puede iniciar con +)." };
  }

  const direccion = textoOpcional(body?.direccion);
  if (direccion === undefined || (direccion && direccion.length > 300)) {
    return { error: "La dirección puede tener máximo 300 caracteres." };
  }

  return { datos: { telefono, whatsapp, direccion } };
};

// HU43 - GET /api/donativos/cliente/especie (lo que ve el donante en la app)
export const getNecesidadesEspecie = async (req, res) => {
  try {
    const [necesidades, contacto] = await Promise.all([
      NecesidadEspecieModel.listar(),
      NecesidadEspecieModel.obtenerContacto(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        necesidades: necesidades.map(({ idNecesidad, nombre, descripcion, categoria }) => ({
          idNecesidad,
          nombre,
          descripcion,
          categoria,
        })),
        contacto: {
          telefono: contacto.telefono,
          whatsapp: contacto.whatsapp,
          direccion: contacto.direccion,
        },
      },
    });
  } catch (error) {
    console.error("Error al consultar las necesidades en especie:", error);
    return res.status(500).json({
      success: false,
      message: "No fue posible consultar las necesidades del refugio.",
    });
  }
};

// HU52 - GET /api/donativos/admin/especie
export async function obtenerEspecieAdmin(req, res) {
  try {
    const [necesidades, contacto] = await Promise.all([
      NecesidadEspecieModel.listar(),
      NecesidadEspecieModel.obtenerContacto(),
    ]);

    return res.status(200).json({ necesidades, contacto });
  } catch (error) {
    console.error("Error al consultar las necesidades en especie:", error);
    return res.status(500).json({ error: "No fue posible consultar las necesidades en especie." });
  }
}

export async function crearNecesidadEspecie(req, res) {
  const { datos, error } = validarNecesidad(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const total = await NecesidadEspecieModel.contar();
    if (total >= MAX_NECESIDADES) {
      return res.status(409).json({
        error: `Solo puedes publicar hasta ${MAX_NECESIDADES} artículos. Elimina alguno para agregar otro.`,
      });
    }

    const necesidad = await NecesidadEspecieModel.crear(datos);
    return res.status(201).json({ necesidad });
  } catch (err) {
    console.error("Error al registrar la necesidad en especie:", err);
    return res.status(500).json({ error: "No fue posible agregar el artículo." });
  }
}

export async function actualizarNecesidadEspecie(req, res) {
  const { idNecesidad } = req.params;
  if (!UUID_REGEX.test(idNecesidad)) {
    return res.status(400).json({ error: "Identificador de artículo inválido." });
  }

  const { datos, error } = validarNecesidad(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const necesidad = await NecesidadEspecieModel.actualizar(idNecesidad, datos);
    if (!necesidad) {
      return res.status(404).json({ error: "No se encontró el artículo." });
    }

    return res.status(200).json({ necesidad });
  } catch (err) {
    console.error("Error al actualizar la necesidad en especie:", err);
    return res.status(500).json({ error: "No fue posible actualizar el artículo." });
  }
}

export async function eliminarNecesidadEspecie(req, res) {
  const { idNecesidad } = req.params;
  if (!UUID_REGEX.test(idNecesidad)) {
    return res.status(400).json({ error: "Identificador de artículo inválido." });
  }

  try {
    const eliminado = await NecesidadEspecieModel.eliminar(idNecesidad);
    if (!eliminado) {
      return res.status(404).json({ error: "No se encontró el artículo." });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Error al eliminar la necesidad en especie:", err);
    return res.status(500).json({ error: "No fue posible eliminar el artículo." });
  }
}

export async function guardarContactoEspecie(req, res) {
  const { datos, error } = validarContacto(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const contacto = await NecesidadEspecieModel.guardarContacto(datos);
    return res.status(200).json({ contacto });
  } catch (err) {
    console.error("Error al guardar el contacto de entrega:", err);
    return res.status(500).json({ error: "No fue posible guardar los datos de contacto." });
  }
}
