import { enviarAviso } from "../../../utils/avisos.js";
import { getInscritosByProgramaModel } from "./modelosVoluntariado/inscripcion.model.js";

/*
Aviso a los inscritos cuando el admin cancela un programa de voluntariado (bloque 12).

Reglas:
- Avisa a quienes tienen la inscripción activa (estado "Aceptado") en ese momento. Cancelar
  un programa no toca las inscripciones, así que se pueden leer después de cancelar.
- El texto lleva el nombre del programa y, si el admin lo escribió, el motivo.
- Se manda en lotes pequeños: la función serverless no sigue viva después de responder, así que
  se espera a que terminen, pero sin hacer una fila de uno en uno.
- notificarCancelacionPrograma NUNCA lanza: el programa ya quedó cancelado y el admin recibe su
  respuesta normal aunque falle el aviso.
*/

const TITULO = "Programa cancelado";
const TAMANO_LOTE = 10;
const MAX_NOMBRE = 50;
const MAX_MOTIVO = 200;

const recortar = (texto, max) => (typeof texto === "string" ? texto.trim().slice(0, max) : "");

export function armarMensajeCancelacion({ nombre, motivo }) {
  const nombreLimpio = recortar(nombre, MAX_NOMBRE);
  const motivoLimpio = recortar(motivo, MAX_MOTIVO);

  const base = nombreLimpio
    ? `El programa "${nombreLimpio}" fue cancelado.`
    : "Un programa en el que estás inscrito fue cancelado.";

  return {
    titulo: TITULO,
    cuerpo: motivoLimpio ? `${base} Motivo: ${motivoLimpio}` : base,
  };
}

export async function notificarCancelacionPrograma(programa) {
  try {
    if (!programa?.idPrograma) return 0;

    const inscritos = await getInscritosByProgramaModel(programa.idPrograma);
    const ids = [...new Set((inscritos ?? []).map((fila) => fila.id_usuario))];
    if (ids.length === 0) return 0;

    const mensaje = armarMensajeCancelacion({
      nombre: programa.nombre,
      motivo: programa.motivoCancelacion,
    });

    for (let i = 0; i < ids.length; i += TAMANO_LOTE) {
      const lote = ids.slice(i, i + TAMANO_LOTE);
      await Promise.allSettled(lote.map((idUsuario) => enviarAviso(idUsuario, mensaje)));
    }

    return ids.length;
  } catch {
    console.error("No se pudo avisar a los inscritos de la cancelación del programa.");
    return 0;
  }
}
