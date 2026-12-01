import { FORBIDDEN, INTERNAL, UNAUTHENTICATED } from "@qarino/shared/errores.js";
import { prepararPendientes } from "../../domain/reglas/prioridad.js";
import { mapearAgenda } from "../mappers/agenda.mapper.js";
import { listaDePendientes } from "../mappers/pendiente.mapper.js";
import { mapearPerroDestacado } from "../mappers/perroDestacado.mapper.js";
import { mapearResumen } from "../mappers/resumen.mapper.js";
import { fecha } from "../mappers/texto.js";

const LIMITE_POR_DEFECTO = 6;
const PAGINAS_MAX = 20;
const MS_POR_DIA = 24 * 60 * 60 * 1000;
const ZONA = "America/Mexico_City";

/** @param {AbortSignal | undefined} signal */
function errorAbort(signal) {
  if (signal?.reason instanceof Error) return signal.reason;
  return new DOMException("The operation was aborted.", "AbortError");
}

/** @param {unknown} valor */
function uno(valor) {
  return Array.isArray(valor) ? (valor[0] ?? null) : (valor ?? null);
}

/** @param {unknown} valor */
function numero(valor) {
  if (typeof valor === "number" && Number.isFinite(valor)) return valor;
  if (typeof valor === "string" && valor.trim() !== "") {
    const n = Number(valor);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/** Una fecha de solo día se lee a medianoche en Ciudad de México. @param {unknown} valor */
function fechaTexto(valor) {
  if (typeof valor !== "string") return null;
  const limpio = valor.trim();
  if (!limpio) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) return `${limpio}T00:00:00-06:00`;
  return limpio;
}

/** @param {unknown} valor */
function instante(valor) {
  const textoFecha = fechaTexto(valor);
  if (!textoFecha) return null;
  try {
    return fecha(textoFecha, "fecha");
  } catch {
    return null;
  }
}

/** @param {Date} date */
function claveMes(date) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const anio = partes.find((parte) => parte.type === "year")?.value;
  const mes = partes.find((parte) => parte.type === "month")?.value;
  return `${anio}-${mes}`;
}

/** @param {unknown} nombre @param {unknown} apellidos */
function personaDe(nombre, apellidos) {
  const n = typeof nombre === "string" ? nombre : "";
  const a = typeof apellidos === "string" ? apellidos : "";
  if (!n.trim() && !a.trim()) return null;
  return { nombre: n, apellidos: a };
}

/** @param {unknown} perro */
function perroPendiente(perro) {
  const datos = /** @type {{ id?: unknown, nombre?: unknown }} */ (perro);
  const id = typeof datos?.id === "string" ? datos.id.trim() : "";
  const nombre = typeof datos?.nombre === "string" ? datos.nombre : "";
  if (!id || !nombre.trim()) return null;
  return { id, nombre };
}

/** @param {string[]} fechas */
function masAntiguo(fechas) {
  let mejor = null;
  let mejorMs = Infinity;
  for (const textoFecha of fechas) {
    const date = instante(textoFecha);
    if (!date || date.getTime() >= mejorMs) continue;
    mejorMs = date.getTime();
    mejor = textoFecha;
  }
  return mejor;
}

/** @param {unknown} fila */
function adaptarSolicitud(fila) {
  if (!fila || typeof fila !== "object") return null;
  const dto = /** @type {Record<string, any>} */ (fila);
  if (dto.estado !== "por_revisar" && dto.estado !== "en_revision") return null;
  const id = typeof dto.id === "string" ? dto.id.trim() : "";
  const persona = personaDe(dto.adoptante?.nombre, dto.adoptante?.apellidos);
  const creadaEn = fechaTexto(dto.fecha);
  if (!id || !persona || !instante(creadaEn)) {
    console.error("[inicio] solicitud omitida", dto.id ?? dto);
    return null;
  }
  return {
    id,
    tipo: "adopcion",
    creadaEn,
    folio: typeof dto.folio === "string" ? dto.folio : null,
    persona,
    perro: perroPendiente(dto.perro),
    monto: null,
  };
}

/** @param {unknown} fila */
function adaptarDonativo(fila) {
  if (!fila || typeof fila !== "object") return null;
  const dto = /** @type {Record<string, any>} */ (fila);
  const usuario = uno(dto.usuario);
  const id = typeof dto.id_donativo === "string" ? dto.id_donativo.trim() : "";
  const persona = personaDe(usuario?.nombre, usuario?.apellidos);
  const creadaEn = fechaTexto(dto.fecha);
  if (!id || !persona || !instante(creadaEn)) {
    console.error("[inicio] donativo omitido", dto.id_donativo ?? dto);
    return null;
  }
  return {
    id,
    tipo: "donativo",
    creadaEn,
    folio: null,
    persona,
    perro: null,
    monto: numero(dto.monto),
  };
}

// TODO: monto y correo_estado no vienen en el listado. Se quedan pendientes.
function adaptarFactura(fila) {
  if (!fila || typeof fila !== "object") return null;
  const dto = /** @type {Record<string, any>} */ (fila);
  const id = typeof dto.id_solicitud_cfdi === "string" ? dto.id_solicitud_cfdi.trim() : "";
  const persona = personaDe(dto.donante, "");
  const creadaEn = fechaTexto(dto.fecha_solicitud);
  if (!id || !persona || !instante(creadaEn)) {
    console.error("[inicio] factura omitida", dto.id_solicitud_cfdi ?? dto);
    return null;
  }
  return {
    id,
    tipo: "factura",
    creadaEn,
    folio: null,
    persona,
    perro: null,
    monto: null,
    requiereRevision: dto.requiere_revision === true,
  };
}

/** @param {unknown[]} filas */
function clasificarSolicitudes(filas) {
  const porRevisar = [];
  const enRevision = [];
  for (const fila of filas) {
    const tarea = adaptarSolicitud(fila);
    if (!tarea) continue;
    if (/** @type {{ estado?: string }} */ (fila).estado === "por_revisar") porRevisar.push(tarea);
    else enRevision.push(tarea);
  }
  const tareas = [...porRevisar, ...enRevision];
  return {
    porRevisar: porRevisar.length,
    enRevision: enRevision.length,
    masAntiguaDesde: masAntiguo(tareas.map((tarea) => tarea.creadaEn)),
    tareas,
  };
}

/** @param {unknown[]} filas */
function resumirDonativos(filas) {
  const tareas = filas.map(adaptarDonativo).filter(Boolean);
  return {
    porValidar: tareas.length,
    montoPorValidar: tareas.reduce((suma, tarea) => suma + (tarea.monto ?? 0), 0),
    masAntiguoDesde: masAntiguo(tareas.map((tarea) => tarea.creadaEn)),
    tareas,
  };
}

/** @param {unknown[]} filas */
function resumirFacturas(filas) {
  const tareas = filas.map(adaptarFactura).filter(Boolean);
  return {
    pendientes: tareas.length,
    requierenRevision: tareas.filter((tarea) => tarea.requiereRevision).length,
    correosConError: 0,
    tareas,
  };
}

/** @param {unknown[]} filas */
function idsConSolicitud(filas) {
  const ids = new Set();
  for (const fila of filas) {
    const dto = /** @type {{ estado?: string, perro?: { id?: unknown } }} */ (fila);
    if (dto?.estado !== "por_revisar" && dto?.estado !== "en_revision") continue;
    const id = dto.perro?.id;
    if (typeof id === "string" && id.trim()) ids.add(id.trim());
  }
  return ids;
}

/** @param {unknown} perro */
function tamanoDe(perro) {
  const dto = /** @type {{ tamano?: unknown, tamano_medida?: unknown }} */ (perro);
  const tamano = uno(dto.tamano);
  if (tamano && typeof tamano === "object" && typeof tamano.nombre === "string") {
    return tamano.nombre;
  }
  return typeof dto.tamano_medida === "string" ? dto.tamano_medida : null;
}

/** @param {unknown} perro */
function fotoDe(perro) {
  const lista = /** @type {{ multimedia?: unknown }} */ (perro).multimedia;
  if (!Array.isArray(lista)) return null;
  const foto = lista.find((item) => {
    const tipo = String(item?.tipo ?? "")
      .trim()
      .toLowerCase();
    return (tipo === "imagen" || tipo === "foto") && typeof item?.url === "string";
  });
  return foto?.url ?? null;
}

/**
 * @param {unknown[]} lista
 * @param {Set<string>} idsOcupados
 * @param {Date} reloj
 */
function medirPerros(lista, idsOcupados, reloj) {
  const mesActual = claveMes(reloj);
  let disponibles = 0;
  let ingresosDelMes = 0;
  /** @type {{ perro: Record<string, any>, ingreso: Date } | null} */
  let elegido = null;

  for (const item of lista) {
    if (!item || typeof item !== "object" || item.activo !== true) continue;
    const perro = /** @type {Record<string, any>} */ (item);
    const ingreso = instante(perro.fecha_ingreso);
    // Entró este mes y sigue activo, aunque ya no esté disponible.
    if (ingreso && claveMes(ingreso) === mesActual) ingresosDelMes += 1;
    if (
      String(perro.estado ?? "")
        .trim()
        .toLowerCase() !== "disponible"
    )
      continue;
    disponibles += 1;
    const id = typeof perro.id_perro === "string" ? perro.id_perro.trim() : "";
    const nombre = typeof perro.nombre === "string" ? perro.nombre : "";
    if (!id || !nombre.trim() || !ingreso || idsOcupados.has(id)) continue;
    const candidato = { perro, ingreso };
    if (!elegido || esMasAntiguo(candidato, elegido)) elegido = candidato;
  }

  return {
    disponibles,
    ingresosDelMes,
    perro: elegido ? sobrePerro(elegido, reloj) : { data: null },
  };
}

/** @param {{ perro: Record<string, any>, ingreso: Date }} candidato @param {{ perro: Record<string, any>, ingreso: Date }} elegido */
function esMasAntiguo(candidato, elegido) {
  const delta = candidato.ingreso.getTime() - elegido.ingreso.getTime();
  if (delta !== 0) return delta < 0;
  return String(candidato.perro.nombre).localeCompare(String(elegido.perro.nombre), "es") < 0;
}

/** @param {{ perro: Record<string, any>, ingreso: Date }} elegido @param {Date} reloj */
function sobrePerro(elegido, reloj) {
  const perro = elegido.perro;
  return {
    data: {
      perro: {
        id: perro.id_perro.trim(),
        nombre: perro.nombre,
        sexo: typeof perro.sexo === "string" ? perro.sexo : null,
        edadAprox: numero(perro.edad_aprox),
        tamano: tamanoDe(perro),
        fotoUrl: fotoDe(perro),
        fechaIngreso: fechaTexto(perro.fecha_ingreso),
      },
      diasEnRefugio: Math.max(
        0,
        Math.floor((reloj.getTime() - elegido.ingreso.getTime()) / MS_POR_DIA),
      ),
      solicitudesActivas: 0,
    },
  };
}

/** @param {Record<string, unknown>} tarea */
function quitarHechos(tarea) {
  return {
    id: tarea.id,
    tipo: tarea.tipo,
    persona: tarea.persona,
    perro: tarea.perro,
    folio: tarea.folio,
    monto: tarea.monto,
    creadaEn: tarea.creadaEn,
    urgencia: tarea.urgencia,
  };
}

/**
 * @param {typeof fetch} fetchImpl
 * @param {() => Date} ahora
 * @returns {import("../../domain/repositories/InicioRepository.js").InicioRepository}
 */
export function crearInicioRepositoryCompuesto({
  fetch: fetchImpl = globalThis.fetch,
  ahora = () => new Date(),
} = {}) {
  /** @type {Map<string, Promise<unknown>>} */
  const vuelos = new Map();

  /**
   * La petición compartida no se cancela si un solo widget aborta.
   * Quien abortó recibe AbortError; los demás siguen con el resultado.
   * @param {Promise<unknown>} promesa
   * @param {AbortSignal | undefined} signal
   */
  function esperarSenal(promesa, signal) {
    if (!signal) return promesa;
    if (signal.aborted) return Promise.reject(errorAbort(signal));
    return new Promise((resolve, reject) => {
      let cerrado = false;
      const terminar = (fn, valor) => {
        if (cerrado) return;
        cerrado = true;
        signal.removeEventListener("abort", alAbortar);
        fn(valor);
      };
      const alAbortar = () => terminar(reject, errorAbort(signal));
      signal.addEventListener("abort", alAbortar, { once: true });
      promesa.then(
        (valor) => terminar(resolve, valor),
        (error) => terminar(reject, error),
      );
    });
  }

  /** @param {string} clave @param {AbortSignal | undefined} signal @param {() => Promise<unknown>} trabajo */
  function unaVez(clave, signal, trabajo) {
    let vuelo = vuelos.get(clave);
    if (!vuelo) {
      vuelo = trabajo().finally(() => {
        if (vuelos.get(clave) === vuelo) vuelos.delete(clave);
      });
      vuelos.set(clave, vuelo);
    }
    return esperarSenal(vuelo, signal);
  }

  /** @param {string} url @param {AbortSignal  } [signal] */
  async function pedirJson(url, signal) {
    let respuesta;
    try {
      respuesta = await fetchImpl(url, {
        credentials: "include",
        signal,
        headers: { Accept: "application/json" },
      });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new INTERNAL("No pudimos leer los datos de inicio.");
    }
    if (respuesta.status === 401) throw new UNAUTHENTICATED();
    if (respuesta.status === 403) throw new FORBIDDEN();
    if (!respuesta.ok) throw new INTERNAL("No pudimos leer los datos de inicio.");
    const tipo = respuesta.headers.get("content-type") || "";
    if (!tipo.includes("application/json"))
      throw new INTERNAL("No pudimos leer los datos de inicio.");
    return respuesta.json();
  }

  /**
   * @param {string} widget
   * @param {() => Promise<unknown>} leer
   */
  async function ejecutar(widget, leer) {
    try {
      return await leer();
    } catch (causa) {
      if (
        causa instanceof UNAUTHENTICATED ||
        causa instanceof FORBIDDEN ||
        causa?.name === "AbortError"
      ) {
        throw causa;
      }
      console.error(`[inicio] ${widget}`, causa);
      if (causa instanceof INTERNAL) throw causa;
      throw new INTERNAL("No pudimos leer los datos de inicio.");
    }
  }

  async function leerSolicitudes() {
    const filas = [];
    const vistos = new Set();
    for (let page = 1; page <= PAGINAS_MAX; page += 1) {
      const parametros = new URLSearchParams({ estado: "pendientes", page: String(page) });
      const cuerpo = await pedirJson(`/api/solicitudes/admin/solicitudes?${parametros}`);
      if (!cuerpo || !Array.isArray(cuerpo.data))
        throw new INTERNAL("No pudimos leer las solicitudes.");
      let nuevas = 0;
      for (const fila of cuerpo.data) {
        const id = typeof fila?.id === "string" ? fila.id : "";
        if (id && vistos.has(id)) continue;
        if (id) vistos.add(id);
        filas.push(fila);
        nuevas += 1;
      }
      if (nuevas === 0) break;
      const total = Number(cuerpo.paginacion?.total);
      if (!Number.isFinite(total) || filas.length >= total) break;
    }
    return filas;
  }

  async function leerDonativos() {
    const cuerpo = await pedirJson("/api/donativos/admin/pendientes");
    if (!Array.isArray(cuerpo)) throw new INTERNAL("No pudimos leer los donativos.");
    return cuerpo;
  }

  async function leerFacturas() {
    const cuerpo = await pedirJson("/api/donativos/admin/solicitudes-cfdi");
    if (!Array.isArray(cuerpo)) throw new INTERNAL("No pudimos leer las facturas.");
    return cuerpo;
  }

  async function leerPerros() {
    const cuerpo = await pedirJson("/api/catalogo/admin/perros");
    if (!cuerpo || cuerpo.success === false || !Array.isArray(cuerpo.data)) {
      throw new INTERNAL("No pudimos leer los perros.");
    }
    return cuerpo.data;
  }

  /** @param {AbortSignal | undefined} signal */
  const solicitudesDe = (signal) => unaVez("solicitudes", signal, leerSolicitudes);
  /** @param {AbortSignal | undefined} signal */
  const donativosDe = (signal) => unaVez("donativos", signal, leerDonativos);
  /** @param {AbortSignal | undefined} signal */
  const facturasDe = (signal) => unaVez("facturas", signal, leerFacturas);
  /** @param {AbortSignal | undefined} signal */
  const perrosDe = (signal) => unaVez("perros", signal, leerPerros);

  return {
    obtenerResumen(opts = {}) {
      return ejecutar("resumen", async () => {
        const reloj = ahora();
        const [solicitudes, donativos, facturas, perros] = await Promise.all([
          solicitudesDe(opts.signal),
          donativosDe(opts.signal),
          facturasDe(opts.signal),
          perrosDe(opts.signal),
        ]);
        const adopcion = clasificarSolicitudes(solicitudes);
        const validacion = resumirDonativos(donativos);
        const emision = resumirFacturas(facturas);
        const refugio = medirPerros(perros, idsConSolicitud(solicitudes), reloj);
        return mapearResumen({
          data: {
            solicitudes: {
              porRevisar: adopcion.porRevisar,
              enRevision: adopcion.enRevision,
              masAntiguaDesde: adopcion.masAntiguaDesde,
            },
            donativos: {
              porValidar: validacion.porValidar,
              montoPorValidar: validacion.montoPorValidar,
              masAntiguoDesde: validacion.masAntiguoDesde,
            },
            facturas: {
              pendientes: emision.pendientes,
              requierenRevision: emision.requierenRevision,
              correosConError: 0,
            },
            perros: {
              disponibles: refugio.disponibles,
              ingresosDelMes: refugio.ingresosDelMes,
            },
          },
          meta: { generadoEn: reloj.toISOString(), zonaHoraria: ZONA },
        });
      });
    },
    obtenerPendientes(opts = {}) {
      const limite = opts.limite ?? LIMITE_POR_DEFECTO;
      return ejecutar("pendientes", async () => {
        const [solicitudes, donativos, facturas] = await Promise.all([
          solicitudesDe(opts.signal),
          donativosDe(opts.signal),
          facturasDe(opts.signal),
        ]);
        const crudas = [
          ...clasificarSolicitudes(solicitudes).tareas,
          ...resumirDonativos(donativos).tareas,
          ...resumirFacturas(facturas).tareas,
        ];
        const preparadas = prepararPendientes(listaDePendientes({ data: crudas }), ahora());
        return preparadas.slice(0, limite).map(quitarHechos);
      });
    },
    obtenerAgenda(opts) {
      return ejecutar("agenda", async () => {
        if (!opts?.desde || !opts?.hasta) throw new INTERNAL("Falta el rango de la agenda.");
        const parametros = new URLSearchParams({ desde: opts.desde, hasta: opts.hasta });
        const cuerpo = await pedirJson(
          `/api/voluntarios/admin/programas/calendario?${parametros}`,
          opts.signal,
        );
        return mapearAgenda(cuerpo);
      });
    },
    obtenerPerroDestacado(opts = {}) {
      return ejecutar("perro", async () => {
        const [perros, solicitudes] = await Promise.all([
          perrosDe(opts.signal),
          solicitudesDe(opts.signal),
        ]);
        return mapearPerroDestacado(
          medirPerros(perros, idsConSolicitud(solicitudes), ahora()).perro,
        );
      });
    },
  };
}
