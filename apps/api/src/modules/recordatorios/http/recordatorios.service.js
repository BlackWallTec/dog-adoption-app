import { enviarAviso } from "../../../utils/avisos.js";
import {
  inscritosActivos,
  programasQueEmpiezan,
  pruebasPorTerminar,
  reservarAviso,
} from "./modelosRecordatorios/recordatorios.model.js";

const modeloReal = { inscritosActivos, programasQueEmpiezan, pruebasPorTerminar, reservarAviso };

/*
Recordatorios (bloque 12): una sola corrida diaria que avisa
  1) a los inscritos de un programa que empieza MAÑANA, y
  2) a quien tiene un periodo de prueba de adopción que termina MAÑANA (seguimiento).

Sin repetir: antes de avisar se reserva la clave del aviso en recordatorio_enviado (llave
primaria). Si la clave ya existía, no se manda. Por eso se puede llamar la ruta varias veces
al día (o reintentar un cron fallido) sin duplicar avisos. La reserva va ANTES del envío: en el
peor caso un aviso no sale, pero nunca sale dos veces.

Un fallo con una persona no detiene a las demás.
*/

const ZONA = "America/Mexico_City";
const TAMANO_LOTE = 10;

const TITULO_PROGRAMA = "Recordatorio de voluntariado";
const TITULO_PRUEBA = "Seguimiento de tu adopción";

// --- fechas -------------------------------------------------------------------------------

function sumarDias(fechaIso, dias) {
  const fecha = new Date(`${fechaIso}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

// Ventana del día de mañana (hora de México): [desde, hasta) como "AAAA-MM-DD HH:MM:SS"
export function ventanaDeManana(ahora = new Date()) {
  const hoy = new Intl.DateTimeFormat("sv-SE", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);

  const manana = sumarDias(hoy, 1);
  return {
    fecha: manana,
    desde: `${manana} 00:00:00`,
    hasta: `${sumarDias(hoy, 2)} 00:00:00`,
  };
}

// --- mensajes -----------------------------------------------------------------------------

// El texto del estado viene de la BD y puede traer espacios al final ("Cancelado   ")
const estaCancelado = (programa) =>
  String(programa.estado_del_programa ?? "")
    .trim()
    .toLowerCase() === "cancelado";

const MAX_NOMBRE = 50;
const MAX_UBICACION = 80;
const recortar = (texto, max) => (typeof texto === "string" ? texto.trim().slice(0, max) : "");

export function armarMensajePrograma({ nombre, fechaInicio, ubicacion }) {
  const nombreLimpio = recortar(nombre, MAX_NOMBRE);
  // fecha_inicio llega como "AAAA-MM-DDTHH:MM:SS"; de ahí se toma la hora
  const hora = typeof fechaInicio === "string" ? fechaInicio.slice(11, 16) : "";
  const lugar = recortar(ubicacion, MAX_UBICACION);

  let cuerpo = nombreLimpio ? `Mañana comienza "${nombreLimpio}"` : "Mañana comienza tu programa";
  if (/^\d{2}:\d{2}$/.test(hora)) cuerpo += ` a las ${hora}`;
  if (lugar) cuerpo += ` en ${lugar}`;

  return { titulo: TITULO_PROGRAMA, cuerpo: `${cuerpo}.` };
}

export function armarMensajePrueba({ nombrePerro }) {
  const nombre = recortar(nombrePerro, MAX_NOMBRE);
  const cuerpo = nombre
    ? `Mañana termina el periodo de prueba de ${nombre}. Ponte en contacto con el refugio.`
    : "Mañana termina tu periodo de prueba. Ponte en contacto con el refugio.";
  return { titulo: TITULO_PRUEBA, cuerpo };
}

// --- envío --------------------------------------------------------------------------------

const nuevoConteo = () => ({ destinatarios: 0, enviados: 0, repetidos: 0, errores: 0 });

// Reserva y envía cada aviso { clave, idUsuario, mensaje } en lotes; devuelve los conteos.
async function enviarSinRepetir(avisos, modelo, enviar) {
  const conteo = nuevoConteo();
  conteo.destinatarios = avisos.length;

  for (let i = 0; i < avisos.length; i += TAMANO_LOTE) {
    const lote = avisos.slice(i, i + TAMANO_LOTE);

    const resultados = await Promise.allSettled(
      lote.map(async ({ clave, idUsuario, mensaje }) => {
        if (!(await modelo.reservarAviso(clave, idUsuario))) return "repetido";
        await enviar(idUsuario, { ...mensaje, tipo: "Recordatorio" });
        return "enviado";
      }),
    );

    for (const resultado of resultados) {
      if (resultado.status === "rejected") {
        conteo.errores += 1;
        // Sin el detalle del error: puede traer datos de la persona o del token.
        console.error("Falló un recordatorio.");
      } else if (resultado.value === "repetido") conteo.repetidos += 1;
      else conteo.enviados += 1;
    }
  }

  return conteo;
}

async function recordatoriosDeProgramas(ventana, modelo, enviar) {
  const programas = (await modelo.programasQueEmpiezan(ventana.desde, ventana.hasta)).filter(
    (programa) => !estaCancelado(programa),
  );
  if (programas.length === 0) return { programas: 0, ...nuevoConteo() };

  const porId = new Map(programas.map((programa) => [programa.id_programa, programa]));
  const inscritos = await modelo.inscritosActivos([...porId.keys()]);

  const avisos = inscritos
    .filter((fila) => porId.has(fila.id_programa) && fila.id_usuario)
    .map((fila) => {
      const programa = porId.get(fila.id_programa);
      return {
        clave: `programa:${fila.id_programa}:${fila.id_usuario}:1d`,
        idUsuario: fila.id_usuario,
        mensaje: armarMensajePrograma({
          nombre: programa.nombre,
          fechaInicio: programa.fecha_inicio,
          ubicacion: programa.ubicacion,
        }),
      };
    });

  return { programas: programas.length, ...(await enviarSinRepetir(avisos, modelo, enviar)) };
}

async function recordatoriosDePruebas(ventana, modelo, enviar) {
  const pruebas = (await modelo.pruebasPorTerminar(ventana.desde, ventana.hasta)).filter(
    (prueba) => prueba.idUsuario,
  );

  const avisos = pruebas.map((prueba) => ({
    clave: `prueba:${prueba.idPrueba}:1d`,
    idUsuario: prueba.idUsuario,
    mensaje: armarMensajePrueba({ nombrePerro: prueba.nombrePerro }),
  }));

  return { pruebas: pruebas.length, ...(await enviarSinRepetir(avisos, modelo, enviar)) };
}

export async function ejecutarRecordatorios({
  ahora = new Date(),
  modelo = modeloReal,
  enviar = enviarAviso,
} = {}) {
  const ventana = ventanaDeManana(ahora);

  const aislar = async (nombre, tarea) => {
    try {
      return await tarea();
    } catch (error) {
      console.error(`Falló la parte "${nombre}" de los recordatorios:`, error);
      return { error: true };
    }
  };

  const [programas, pruebas] = await Promise.all([
    aislar("programas", () => recordatoriosDeProgramas(ventana, modelo, enviar)),
    aislar("pruebas", () => recordatoriosDePruebas(ventana, modelo, enviar)),
  ]);

  return { fecha: ventana.fecha, programas, pruebas };
}
