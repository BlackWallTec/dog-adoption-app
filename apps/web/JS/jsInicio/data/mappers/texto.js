import { INTERNAL } from "@qarino/shared/errores.js";

// Sin zona: día, "AAAA-MM-DD HH:mm:ss" o el timestamp de Supabase "AAAA-MM-DDTHH:mm:ss[.frac]".
const SIN_ZONA = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}:\d{2})(?:\.\d+)?)?$/;

/** @param {unknown} valor */
export function texto(valor) {
  if (typeof valor !== "string") return null;
  const limpio = valor.trim();
  return limpio || null;
}

/** @param {unknown} valor @param {string} campo */
export function entero(valor, campo) {
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    throw new INTERNAL(`Falta ${campo}.`);
  }
  return valor;
}

/**
 * ISO con zona, o marca sin zona leída en America/Mexico_City.
 * `timestamp without time zone` llega como `2026-11-21T09:00:00`.
 * @param {unknown} valor
 * @param {string} campo
 * @returns {Date | null}
 */
export function fecha(valor, campo) {
  if (valor == null || valor === "") return null;
  if (typeof valor !== "string") throw new INTERNAL(`Fecha inválida en ${campo}.`);

  const limpio = valor.trim();
  const sinZona = SIN_ZONA.exec(limpio);
  const iso = sinZona ? `${sinZona[1]}T${sinZona[2] ?? "00:00:00"}-06:00` : limpio;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) throw new INTERNAL(`Fecha inválida en ${campo}.`);
  return date;
}

/** @param {unknown} valor @param {string} campo */
export function fechaObligatoria(valor, campo) {
  const date = fecha(valor, campo);
  if (!date) throw new INTERNAL(`Falta ${campo}.`);
  return date;
}
