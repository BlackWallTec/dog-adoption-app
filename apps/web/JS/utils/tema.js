export const CLAVE_TEMA = "qa-tema";
export const TEMA_CLARO = "claro";
export const TEMA_OSCURO = "oscuro";

/** @param {string | null | undefined} valor */
export function normalizarTema(valor) {
  return valor === TEMA_OSCURO ? TEMA_OSCURO : TEMA_CLARO;
}

/** @param {string | null | undefined} actual */
export function temaSiguiente(actual) {
  return normalizarTema(actual) === TEMA_OSCURO ? TEMA_CLARO : TEMA_OSCURO;
}

/**
 * @param {string | null | undefined} tema
 * @param {{ dataset: { tema?: string } }} raiz
 */
export function aplicarTema(tema, raiz = document.documentElement) {
  const siguiente = normalizarTema(tema);
  if (siguiente === TEMA_OSCURO) raiz.dataset.tema = TEMA_OSCURO;
  else delete raiz.dataset.tema;
  return siguiente;
}

/** @param {Pick<Storage, "getItem">} almacenamiento */
export function leerTema(almacenamiento = globalThis.localStorage) {
  try {
    return normalizarTema(almacenamiento.getItem(CLAVE_TEMA));
  } catch {
    return TEMA_CLARO;
  }
}

/**
 * @param {string | null | undefined} tema
 * @param {Pick<Storage, "setItem">} almacenamiento
 */
export function guardarTema(tema, almacenamiento = globalThis.localStorage) {
  const siguiente = normalizarTema(tema);
  almacenamiento.setItem(CLAVE_TEMA, siguiente);
  return siguiente;
}

/** La etiqueta dice lo que hará el clic, no el tema que ya está activo. */
export function etiquetaTema(tema) {
  return normalizarTema(tema) === TEMA_OSCURO ? "Activar modo claro" : "Activar modo oscuro";
}
