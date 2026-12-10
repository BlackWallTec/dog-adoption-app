import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import {
  ajustarNombre,
  cargarImagen,
  datosPoster,
  lineaDetalle,
  nombreArchivoPoster,
  partirEnLineas,
  recorteCentrado,
} from "./adminPerros.poster.js";

// Medida falsa: cada carácter mide 10 px (y escala con el tamaño de fuente en ajustarNombre).
const medir = (texto) => texto.length * 10;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const perro = {
  nombre: "Luna",
  edad_aprox: 3,
  raza: { id_raza: "r1", nombre: "Labrador" },
  multimedia: [
    { id_multimedia: "m1", url: "https://x/storage/v1/object/public/multimedia_perros/a.jpg" },
    { id_multimedia: "m2", url: "https://x/storage/v1/object/public/multimedia_perros/b.jpg" },
  ],
};

describe("HU26: nombreArchivoPoster", () => {
  test("quita acentos, símbolos y espacios", () => {
    expect(nombreArchivoPoster("Señor Salchicha")).toBe("poster-senor-salchicha.jpg");
    expect(nombreArchivoPoster("  Rex / <b>Jr.</b> ")).toBe("poster-rex-b-jr-b.jpg");
  });

  test("sin nombre usable cae en un nombre genérico", () => {
    expect(nombreArchivoPoster("")).toBe("poster-perro.jpg");
    expect(nombreArchivoPoster(null)).toBe("poster-perro.jpg");
    expect(nombreArchivoPoster("¡¿?!")).toBe("poster-perro.jpg");
  });

  test("limita el largo sin dejar un guion al final", () => {
    const archivo = nombreArchivoPoster("a".repeat(59) + " bcd");
    expect(archivo).toBe(`poster-${"a".repeat(59)}.jpg`);
  });
});

describe("HU26: lineaDetalle", () => {
  test("raza y edad con el formato de la lista", () => {
    expect(lineaDetalle(perro)).toBe("Labrador · 3 años");
  });

  test("omite lo que falte y nunca muestra null o undefined", () => {
    expect(lineaDetalle({ ...perro, raza: null })).toBe("3 años");
    expect(lineaDetalle({ ...perro, edad_aprox: undefined })).toBe("Labrador");
    expect(lineaDetalle({ raza: { nombre: "  " }, edad_aprox: null })).toBe("");
    expect(lineaDetalle(undefined)).toBe("");
  });
});

describe("HU26: datosPoster", () => {
  test("usa la foto principal, la misma que muestra la lista", () => {
    expect(datosPoster(perro)).toEqual({
      nombre: "Luna",
      detalle: "Labrador · 3 años",
      foto: "https://x/storage/v1/object/public/multimedia_perros/a.jpg",
    });
  });

  test("sin foto no genera póster", () => {
    expect(() => datosPoster({ ...perro, multimedia: [] })).toThrow(/no tiene foto/);
    expect(() => datosPoster({ ...perro, multimedia: [{ url: "  " }] })).toThrow(/no tiene foto/);
  });

  test("sin nombre no genera póster", () => {
    expect(() => datosPoster({ ...perro, nombre: " " })).toThrow(/no tiene nombre/);
  });
});

describe("HU26: recorteCentrado", () => {
  test("foto horizontal: recorta los lados, centrado", () => {
    // 2000x1000 hacia 952x920: la altura manda.
    const r = recorteCentrado(2000, 1000, 952, 920);
    expect(r.sh).toBeCloseTo(1000);
    expect(r.sw).toBeCloseTo((952 / 920) * 1000);
    expect(r.sy).toBeCloseTo(0);
    expect(r.sx).toBeCloseTo((2000 - r.sw) / 2);
  });

  test("foto vertical: recorta arriba y abajo, centrado", () => {
    const r = recorteCentrado(1000, 3000, 952, 920);
    expect(r.sw).toBeCloseTo(1000);
    expect(r.sx).toBeCloseTo(0);
    expect(r.sy).toBeCloseTo((3000 - r.sh) / 2);
  });

  test("conserva la proporción del destino (no deforma)", () => {
    const r = recorteCentrado(1234, 777, 952, 920);
    expect(r.sw / r.sh).toBeCloseTo(952 / 920);
  });

  test("rechaza imágenes sin dimensiones", () => {
    expect(() => recorteCentrado(0, 100, 952, 920)).toThrow();
  });
});

describe("HU26: partirEnLineas", () => {
  test("texto que cabe queda en un renglón", () => {
    expect(partirEnLineas("Luna", medir, 100, 2)).toEqual(["Luna"]);
  });

  test("parte por palabras sin pasarse del ancho", () => {
    const lineas = partirEnLineas("Señor Salchicha Grande", medir, 140, 3);
    expect(lineas).toEqual(["Señor", "Salchicha", "Grande"]);
    for (const l of lineas) expect(medir(l)).toBeLessThanOrEqual(140);
  });

  test("una palabra más larga que el ancho se corta por letras", () => {
    const lineas = partirEnLineas("Supercalifragilistico", medir, 100, 5);
    for (const l of lineas) expect(medir(l)).toBeLessThanOrEqual(100);
    expect(lineas.join("")).toBe("Supercalifragilistico");
  });

  test("si sobran renglones, el último termina en … y sigue cabiendo", () => {
    const lineas = partirEnLineas("uno dos tres cuatro cinco seis", medir, 100, 2);
    expect(lineas).toHaveLength(2);
    expect(lineas[1].endsWith("…")).toBe(true);
    for (const l of lineas) expect(medir(l)).toBeLessThanOrEqual(100);
  });
});

describe("HU26: ajustarNombre", () => {
  const medirConTamano = (texto, tamano) => texto.length * tamano * 0.5;

  test("nombre corto: tamaño máximo en un renglón", () => {
    expect(ajustarNombre("Luna", medirConTamano, 952)).toEqual({ tamano: 80, lineas: ["Luna"] });
  });

  test("nombre medio: reduce el tamaño antes de partirlo", () => {
    const nombre = "Señor Salchicha Pérez Gómez"; // 27 caracteres: a 80 px no cabe
    const { tamano, lineas } = ajustarNombre(nombre, medirConTamano, 952);
    expect(lineas).toEqual([nombre]);
    expect(tamano).toBeLessThan(80);
    expect(medirConTamano(nombre, tamano)).toBeLessThanOrEqual(952);
  });

  test("nombre muy largo: tamaño mínimo y máximo dos renglones que caben", () => {
    const nombre = "Princesa Esmeralda de Todos los Santos del Refugio Qariño Animal";
    const { tamano, lineas } = ajustarNombre(nombre, medirConTamano, 952);
    expect(tamano).toBe(56);
    expect(lineas.length).toBeLessThanOrEqual(2);
    for (const l of lineas) expect(medirConTamano(l, 56)).toBeLessThanOrEqual(952);
  });
});

describe("HU26: cargarImagen", () => {
  class ImagenFalsa {
    static ultima = null;
    constructor() {
      ImagenFalsa.ultima = this;
    }
  }

  function prepararFetch(ok = true) {
    const blob = new Blob(["foto"], { type: "image/jpeg" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok,
        blob: vi.fn().mockResolvedValue(blob),
      }),
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:foto");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    return blob;
  }

  async function esperarImagen() {
    await new Promise((resolve) => setTimeout(resolve, 0));
    return ImagenFalsa.ultima;
  }

  test("descarga en modo CORS y carga el Blob mediante una URL temporal", async () => {
    const blob = prepararFetch();
    const promesa = cargarImagen("https://x/a.jpg", ImagenFalsa);
    const imagen = await esperarImagen();
    expect(fetch).toHaveBeenCalledWith("https://x/a.jpg", {
      mode: "cors",
      cache: "reload",
    });
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(imagen.src).toBe("blob:foto");
    imagen.naturalWidth = 800;
    imagen.onload();
    await expect(promesa).resolves.toBe(imagen);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:foto");
  });

  test("si fetch no obtiene la foto, rechaza antes de crear la URL temporal", async () => {
    prepararFetch(false);
    await expect(cargarImagen("https://x/rota.jpg", ImagenFalsa)).rejects.toThrow(
      "No se pudo cargar la foto del perro.",
    );
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  test("si falla la imagen, libera la URL temporal y rechaza", async () => {
    prepararFetch();
    const promesa = cargarImagen("https://x/rota.jpg", ImagenFalsa);
    const imagen = await esperarImagen();
    imagen.onerror();
    await expect(promesa).rejects.toThrow("No se pudo procesar la foto del perro.");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:foto");
  });

  test("una imagen vacía también se rechaza", async () => {
    prepararFetch();
    const promesa = cargarImagen("https://x/vacia.jpg", ImagenFalsa);
    const imagen = await esperarImagen();
    imagen.naturalWidth = 0;
    imagen.onload();
    await expect(promesa).rejects.toThrow(/vacía o dañada/);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:foto");
  });
});
