import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import {
  CLAVE_TEMA,
  TEMA_CLARO,
  TEMA_OSCURO,
  aplicarTema,
  etiquetaTema,
  guardarTema,
  leerTema,
  normalizarTema,
  temaSiguiente,
} from "./tema.js";

test("solo oscuro se conserva; cualquier otro valor es claro", () => {
  expect(normalizarTema(TEMA_OSCURO)).toBe(TEMA_OSCURO);
  expect(normalizarTema(TEMA_CLARO)).toBe(TEMA_CLARO);
  expect(normalizarTema(null)).toBe(TEMA_CLARO);
  expect(normalizarTema("dark")).toBe(TEMA_CLARO);
});

test("alternar pasa de claro a oscuro y de vuelta", () => {
  expect(temaSiguiente(TEMA_CLARO)).toBe(TEMA_OSCURO);
  expect(temaSiguiente(TEMA_OSCURO)).toBe(TEMA_CLARO);
  expect(temaSiguiente(undefined)).toBe(TEMA_OSCURO);
});

test("aplicar tema escribe el atributo y lo quita al volver a claro", () => {
  const raiz = { dataset: {} };
  expect(aplicarTema(TEMA_OSCURO, raiz)).toBe(TEMA_OSCURO);
  expect(raiz.dataset.tema).toBe(TEMA_OSCURO);
  aplicarTema("otro", raiz);
  expect(raiz.dataset.tema).toBeUndefined();
});

test("el tema se guarda y se lee con la misma clave", () => {
  /** @type {Map<string, string>} */
  const memoria = new Map();
  const almacenamiento = {
    getItem: (clave) => memoria.get(clave) ?? null,
    setItem: (clave, valor) => memoria.set(clave, valor),
  };
  guardarTema(TEMA_OSCURO, almacenamiento);
  expect(memoria.get(CLAVE_TEMA)).toBe(TEMA_OSCURO);
  expect(leerTema(almacenamiento)).toBe(TEMA_OSCURO);
  guardarTema("cualquier-cosa", almacenamiento);
  expect(leerTema(almacenamiento)).toBe(TEMA_CLARO);
});

test("la etiqueta describe la acción, no el tema activo", () => {
  expect(etiquetaTema(TEMA_CLARO)).toBe("Activar modo oscuro");
  expect(etiquetaTema(TEMA_OSCURO)).toBe("Activar modo claro");
});

test("si el almacenamiento falla, el tema queda en claro", () => {
  const almacenamiento = {
    getItem() {
      throw new Error("bloqueado");
    },
  };
  expect(leerTema(almacenamiento)).toBe(TEMA_CLARO);
});

test("el script de arranque usa la misma clave que el módulo", () => {
  const fuente = readFileSync(new URL("./temaInicial.js", import.meta.url), "utf8");
  expect(fuente).toContain(`"${CLAVE_TEMA}"`);
  expect(fuente).toContain(`"${TEMA_OSCURO}"`);
});
