import { supabaseAdmin } from "../../../../config/supabaseClient.js";

// Valores de se_inscribe.estado y periodo_prueba.estatus_prueba
const ESTADO_INSCRITO = "Aceptado";
const ESTATUS_EN_CURSO = "En curso";

// Código de Postgres para "llave duplicada" (el aviso ya se había mandado)
const LLAVE_DUPLICADA = "23505";

const lanzarError = (contexto, error) => {
  const err = new Error(`${contexto}: ${error.message}`);
  err.code = error.code;
  throw err;
};

// Fechas en hora de México como "AAAA-MM-DD HH:MM:SS", igual que se guardan (timestamp sin zona).

// Programas que empiezan en [desde, hasta). El filtro de cancelados lo hace el servicio.
export async function programasQueEmpiezan(desde, hasta) {
  const { data, error } = await supabaseAdmin
    .from("programa")
    .select("id_programa, nombre, fecha_inicio, ubicacion, estado_del_programa")
    .gte("fecha_inicio", desde)
    .lt("fecha_inicio", hasta);

  if (error) lanzarError("Error al consultar los programas próximos", error);
  return data ?? [];
}

// Inscripciones activas de esos programas: [{ id_programa, id_usuario }]
export async function inscritosActivos(idsProgramas) {
  if (idsProgramas.length === 0) return [];

  const { data, error } = await supabaseAdmin
    .from("se_inscribe")
    .select("id_programa, id_usuario")
    .in("id_programa", idsProgramas)
    .eq("estado", ESTADO_INSCRITO);

  if (error) lanzarError("Error al consultar los inscritos", error);
  return data ?? [];
}

// Periodos de prueba en curso cuyo fin previsto cae en [desde, hasta)
export async function pruebasPorTerminar(desde, hasta) {
  const { data, error } = await supabaseAdmin
    .from("periodo_prueba")
    .select(
      `
      id_prueba,
      fecha_fin_prevista,
      solicitud:solicitud_adopcion!periodo_prueba_id_solicitud_fkey (
        id_usuario,
        perro:perro!solicitud_adopcion_id_perro_fkey ( nombre )
      )
    `,
    )
    .eq("estatus_prueba", ESTATUS_EN_CURSO)
    .gte("fecha_fin_prevista", desde)
    .lt("fecha_fin_prevista", hasta);

  if (error) lanzarError("Error al consultar los periodos de prueba", error);

  return (data ?? []).map((fila) => {
    const solicitud = Array.isArray(fila.solicitud) ? fila.solicitud[0] : fila.solicitud;
    const perro = Array.isArray(solicitud?.perro) ? solicitud.perro[0] : solicitud?.perro;
    return {
      idPrueba: fila.id_prueba,
      idUsuario: solicitud?.id_usuario ?? null,
      nombrePerro: perro?.nombre ?? null,
    };
  });
}

// Reserva el aviso: la clave es la llave primaria de recordatorio_enviado, así que dos corridas
// (o dos instancias a la vez) nunca reservan la misma. Regresa true si esta corrida lo ganó.
export async function reservarAviso(clave, idUsuario) {
  const { error } = await supabaseAdmin
    .from("recordatorio_enviado")
    .insert({ clave, id_usuario: idUsuario });

  if (!error) return true;
  if (error.code === LLAVE_DUPLICADA) return false;
  return lanzarError("Error al reservar el recordatorio", error);
}
