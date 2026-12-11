import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import {
  calcularArcoSvg,
  crearWidgetAlmacenamiento,
  formatearBytes,
  formatearPorcentaje,
  inicializarWidgetAlmacenamiento,
  nivelDeAlmacenamiento,
} from "./almacenamientoWidget.js";

function crearNodoFalso() {
  const listeners = new Map();
  const atributos = new Map();
  return {
    style: {},
    dataset: {},
    hidden: false,
    disabled: false,
    textContent: "",
    setAttribute(nombre, valor) {
      atributos.set(nombre, String(valor));
    },
    getAttribute(nombre) {
      return atributos.get(nombre) ?? null;
    },
    addEventListener(nombre, listener) {
      listeners.set(nombre, listener);
    },
    dispatch(nombre, evento = {}) {
      return listeners.get(nombre)?.(evento);
    },
  };
}

function prepararWidget() {
  const selectores = [
    "[data-storage-gauge]",
    "[data-storage-svg]",
    "[data-storage-percent]",
    "[data-storage-usage]",
    "[data-storage-available]",
    "[data-storage-status]",
    "[data-storage-retry]",
    "[data-storage-refresh]",
    "[data-storage-toggle]",
    "[data-storage-collapse]",
    "[data-storage-mini-progress]",
    "[data-storage-summary]",
  ];
  const nodos = new Map(selectores.map((selector) => [selector, crearNodoFalso()]));
  nodos.get("[data-storage-toggle]").setAttribute("aria-expanded", "false");
  nodos.get("[data-storage-collapse]").setAttribute("aria-hidden", "true");
  const widget = crearNodoFalso();
  widget.querySelector = (selector) => nodos.get(selector) ?? null;
  return { widget, nodos };
}

function respuestaAlmacenamiento(porcentaje) {
  const limiteBytes = 10 * 1024 ** 3;
  const usadoBytes = (limiteBytes * porcentaje) / 100;
  return {
    ok: true,
    status: 200,
    json: async () => ({
      usadoBytes,
      limiteBytes,
      disponibleBytes: limiteBytes - usadoBytes,
      porcentaje,
    }),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("formatearBytes", () => {
  test.each([
    [0, "0 B"],
    [1024, "1 KB"],
    [12.3 * 1024 ** 2, "12.3 MB"],
    [9.5 * 1024 ** 3, "9.5 GB"],
  ])("convierte %s bytes a una unidad legible", (bytes, esperado) => {
    expect(formatearBytes(bytes)).toBe(esperado);
  });

  test("rechaza tamaños inválidos", () => {
    expect(() => formatearBytes(-1)).toThrow(RangeError);
    expect(() => formatearBytes(Number.NaN)).toThrow(RangeError);
  });

  test("permite conservar dos decimales para el espacio disponible", () => {
    expect(formatearBytes(9.48 * 1024 ** 3, 2)).toBe("9.48 GB");
  });
});

describe("calcularArcoSvg", () => {
  test.each([
    [0, { dashArray: 100, dashOffset: 100 }],
    [50, { dashArray: 100, dashOffset: 50 }],
    [100, { dashArray: 100, dashOffset: 0 }],
    [125, { dashArray: 100, dashOffset: 0 }],
    [-10, { dashArray: 100, dashOffset: 100 }],
  ])("calcula el arco para %s%%", (porcentaje, esperado) => {
    expect(calcularArcoSvg(porcentaje)).toEqual(esperado);
  });
});

describe("formatearPorcentaje", () => {
  test("muestra menos de 1% cuando hay uso mínimo", () => {
    expect(formatearPorcentaje(0)).toBe("0%");
    expect(formatearPorcentaje(0.7)).toBe("< 1%");
    expect(formatearPorcentaje(1.2)).toBe("1%");
  });
});

describe("nivelDeAlmacenamiento", () => {
  test.each([
    [74.9, "normal"],
    [75, "advertencia"],
    [89.9, "advertencia"],
    [90, "critico"],
  ])("asigna el nivel correcto en %s%%", (porcentaje, nivel) => {
    expect(nivelDeAlmacenamiento(porcentaje)).toBe(nivel);
  });
});

describe("acordeón de almacenamiento en Catálogo", () => {
  test("permite alternar entre colapsado y desplegado", async () => {
    const { widget, nodos } = prepararWidget();
    vi.stubGlobal("document", { createElement: () => widget });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaAlmacenamiento(40)));

    const acordeon = crearWidgetAlmacenamiento({
      id: "almacenamiento-widget",
      variante: "catalogo",
    });
    const refrescar = inicializarWidgetAlmacenamiento(acordeon);
    await refrescar();

    const toggle = nodos.get("[data-storage-toggle]");
    const collapse = nodos.get("[data-storage-collapse]");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    toggle.dispatch("click");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(collapse.getAttribute("aria-hidden")).toBe("false");

    toggle.dispatch("click");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(collapse.getAttribute("aria-hidden")).toBe("true");
  });

  test("recargar no propaga el clic ni alterna el acordeón", async () => {
    const { widget, nodos } = prepararWidget();
    const fetch = vi.fn().mockResolvedValue(respuestaAlmacenamiento(40));
    vi.stubGlobal("document", { createElement: () => widget });
    vi.stubGlobal("fetch", fetch);

    const acordeon = crearWidgetAlmacenamiento({
      id: "almacenamiento-widget",
      variante: "catalogo",
    });
    const refrescar = inicializarWidgetAlmacenamiento(acordeon);
    await refrescar();

    const detenerPropagacion = vi.fn();
    nodos.get("[data-storage-refresh]").dispatch("click", {
      stopPropagation: detenerPropagacion,
    });

    expect(detenerPropagacion).toHaveBeenCalledOnce();
    expect(nodos.get("[data-storage-toggle]").getAttribute("aria-expanded")).toBe("false");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test("se abre automáticamente desde 85% y puede cerrarse manualmente", async () => {
    const { widget, nodos } = prepararWidget();
    vi.stubGlobal("document", { createElement: () => widget });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaAlmacenamiento(85)));

    const acordeon = crearWidgetAlmacenamiento({
      id: "almacenamiento-widget",
      variante: "catalogo",
    });
    const refrescar = inicializarWidgetAlmacenamiento(acordeon);
    await refrescar();

    const toggle = nodos.get("[data-storage-toggle]");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    toggle.dispatch("click");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });
});
