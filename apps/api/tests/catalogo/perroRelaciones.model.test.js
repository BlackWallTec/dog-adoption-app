import { beforeEach, describe, expect, test, vi } from "vite-plus/test";

const { fromAdmin, r2Send } = vi.hoisted(() => ({
  fromAdmin: vi.fn(),
  r2Send: vi.fn(),
}));

vi.mock("../../src/config/supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: fromAdmin, rpc: vi.fn() },
}));

vi.mock("../../src/config/r2Client.js", () => ({
  r2Client: { send: r2Send },
  R2_BUCKET_NAME: "bucket-test",
  R2_PUBLIC_URL: "https://cdn.test",
}));

import dogModel from "../../src/modules/catalogo/http/modelosCatalogo/dog.model.js";
import multimediaModel, {
  rutaEnR2,
} from "../../src/modules/catalogo/http/modelosCatalogo/multimedia.model.js";

// Consulta falsa de Supabase: anota cada llamada encadenable y, al hacer await, devuelve
// { data, error } como el cliente real.
function crearConsulta(resultado) {
  const llamadas = [];
  const consulta = new Proxy(
    {},
    {
      get(_, nombre) {
        if (nombre === "then") {
          return (resolve, reject) => Promise.resolve(resultado).then(resolve, reject);
        }
        return (...args) => {
          llamadas.push([nombre, ...args]);
          return consulta;
        };
      },
    },
  );
  return { consulta, llamadas };
}

const buscar = (llamadas, nombre) => llamadas.filter(([n]) => n === nombre);

// Cada from() consume el siguiente resultado de la lista (lectura, luego borrado, luego alta).
function programar(...resultados) {
  const consultas = resultados.map((r) => crearConsulta(r));
  let i = 0;
  fromAdmin.mockImplementation(() => consultas[i++].consulta);
  return consultas.map((c) => c.llamadas);
}

const ID_PERRO = "99999999-9999-4999-8999-999999999999";

describe("HU19C: DogModel.setDogCaracteres", () => {
  beforeEach(() => {
    fromAdmin.mockReset();
  });

  test("solo quita lo que sobra y solo agrega lo que falta", async () => {
    const [lectura, borrado, alta] = programar(
      { data: [{ id_caracter: "a" }, { id_caracter: "b" }], error: null },
      { error: null },
      { error: null },
    );

    await dogModel.setDogCaracteres(ID_PERRO, ["b", "c"]);

    expect(fromAdmin.mock.calls.map(([t]) => t)).toEqual([
      "perro_tiene_caracter",
      "perro_tiene_caracter",
      "perro_tiene_caracter",
    ]);
    expect(buscar(lectura, "eq")[0].slice(1)).toEqual(["id_perro", ID_PERRO]);
    expect(buscar(borrado, "delete")).toHaveLength(1);
    expect(buscar(borrado, "in")[0].slice(1)).toEqual(["id_caracter", ["a"]]);
    expect(buscar(alta, "insert")[0][1]).toEqual([{ id_perro: ID_PERRO, id_caracter: "c" }]);
  });

  test("si ya está igual no borra ni inserta nada", async () => {
    programar({ data: [{ id_caracter: "x" }, { id_caracter: "y" }], error: null });

    await dogModel.setDogCaracteres(ID_PERRO, ["y", "x"]);

    expect(fromAdmin).toHaveBeenCalledTimes(1);
  });

  test("lista vacía quita todos los que tenía", async () => {
    const [, borrado] = programar(
      { data: [{ id_caracter: "x" }, { id_caracter: "y" }], error: null },
      { error: null },
    );

    await dogModel.setDogCaracteres(ID_PERRO, []);

    expect(fromAdmin.mock.calls.map(([t]) => t)).toEqual([
      "perro_tiene_caracter",
      "perro_tiene_caracter",
    ]);
    expect(buscar(borrado, "in")[0].slice(1)).toEqual(["id_caracter", ["x", "y"]]);
  });

  test("un error de la base de datos conserva code y marca el campo", async () => {
    programar(
      { data: [], error: null },
      { error: { message: "viola llave foránea", code: "23503" } },
    );

    await expect(dogModel.setDogCaracteres(ID_PERRO, ["zzz"])).rejects.toMatchObject({
      code: "23503",
      campo: "caracteres",
    });
  });
});

describe("HU19C: rutaEnR2", () => {
  test("saca la ruta del archivo dentro del bucket", () => {
    expect(rutaEnR2("https://cdn.test/perros/abc/123_luna.webp")).toBe("perros/abc/123_luna.webp");
  });

  test("decodifica la ruta y descarta parámetros", () => {
    expect(rutaEnR2("https://cdn.test/perros/a/1_Le%C3%B3n.webp?t=1")).toBe("perros/a/1_León.webp");
  });

  test("devuelve null si la url no es del bucket", () => {
    expect(rutaEnR2("https://otro.com/foto.webp")).toBeNull();
    expect(rutaEnR2(null)).toBeNull();
    expect(rutaEnR2("https://cdn.test/")).toBeNull();
  });
});

describe("HU19C: MultimediaModel", () => {
  beforeEach(() => {
    fromAdmin.mockReset();
    r2Send.mockReset();
    r2Send.mockImplementation(async (command) => {
      if (command.constructor.name !== "HeadObjectCommand") return {};
      const esVideo = command.input.Key.endsWith(".mp4");
      return {
        ContentLength: esVideo ? 2_000_000 : 500_000,
        ContentType: esVideo ? "video/mp4" : "image/webp",
      };
    });
  });

  test("addDogMultimediaBulk registra el tamaño real informado por R2", async () => {
    const [lectura, alta] = programar({ data: [], error: null }, { error: null });

    await multimediaModel.addDogMultimediaBulk(ID_PERRO, [
      { url: "https://cdn.test/perros/p/a.webp", tipo: "imagen", tamano_bytes: 1 },
      { url: "https://cdn.test/perros/p/b.mp4", tipo: "video", tamano_bytes: 1 },
    ]);

    expect(buscar(lectura, "eq")[0].slice(1)).toEqual(["id_perro", ID_PERRO]);
    const filas = buscar(alta, "insert")[0][1];
    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatchObject({
      id_perro: ID_PERRO,
      url: "https://cdn.test/perros/p/a.webp",
      tipo: "imagen",
      tamano_bytes: 500_000,
    });
    expect(filas[1]).toMatchObject({
      id_perro: ID_PERRO,
      url: "https://cdn.test/perros/p/b.mp4",
      tipo: "video",
      tamano_bytes: 2_000_000,
    });
    expect(filas[0].fecha_subida).toEqual(expect.any(String));
  });

  test("addDogMultimediaBulk omite lo que el perro ya tiene (reintento sin duplicar)", async () => {
    const [, alta] = programar(
      { data: [{ url: "https://cdn.test/perros/p/a.webp" }], error: null },
      { error: null },
    );

    await multimediaModel.addDogMultimediaBulk(ID_PERRO, [
      { url: "https://cdn.test/perros/p/a.webp", tipo: "imagen" },
      { url: "https://cdn.test/perros/p/b.mp4", tipo: "video" },
    ]);

    expect(buscar(alta, "insert")[0][1].map((f) => f.url)).toEqual([
      "https://cdn.test/perros/p/b.mp4",
    ]);
  });

  test("addDogMultimediaBulk no inserta nada si ya estaba todo", async () => {
    programar({ data: [{ url: "https://cdn.test/perros/p/a.webp" }], error: null });

    await multimediaModel.addDogMultimediaBulk(ID_PERRO, [
      { url: "https://cdn.test/perros/p/a.webp", tipo: "imagen" },
    ]);

    expect(fromAdmin).toHaveBeenCalledTimes(1);
    expect(r2Send).not.toHaveBeenCalled();
  });

  test("addDogMultimediaBulk lanza el error con el campo si falla el alta", async () => {
    programar({ data: [], error: null }, { error: { message: "rls", code: "42501" } });

    await expect(
      multimediaModel.addDogMultimediaBulk(ID_PERRO, [
        { url: "https://cdn.test/perros/p/a.webp", tipo: "imagen" },
      ]),
    ).rejects.toMatchObject({ code: "42501", campo: "multimedia_agregar" });
  });

  test("si el objeto excede el máximo, lo elimina de R2 y no lo registra", async () => {
    programar({ data: [], error: null });
    r2Send.mockImplementation(async (command) => {
      if (command.constructor.name === "HeadObjectCommand") {
        return { ContentLength: 1_048_577, ContentType: "image/webp" };
      }
      return {};
    });

    await expect(
      multimediaModel.addDogMultimediaBulk(ID_PERRO, [
        { url: "https://cdn.test/perros/p/too-big.webp", tipo: "imagen" },
      ]),
    ).rejects.toMatchObject({ statusCode: 413, campo: "multimedia_agregar" });

    expect(r2Send).toHaveBeenCalledTimes(2);
    expect(r2Send.mock.calls[1][0].input).toEqual({
      Bucket: "bucket-test",
      Key: "perros/p/too-big.webp",
    });
    expect(fromAdmin).toHaveBeenCalledTimes(1);
  });

  test("aplica también el límite de 12 MiB a videos MP4", async () => {
    programar({ data: [], error: null });
    r2Send.mockImplementation(async (command) => {
      if (command.constructor.name === "HeadObjectCommand") {
        return { ContentLength: 12 * 1024 * 1024 + 1, ContentType: "video/mp4" };
      }
      return {};
    });

    await expect(
      multimediaModel.addDogMultimediaBulk(ID_PERRO, [
        { url: "https://cdn.test/perros/p/too-big.mp4", tipo: "video" },
      ]),
    ).rejects.toMatchObject({ statusCode: 413 });

    expect(r2Send).toHaveBeenCalledTimes(2);
    expect(r2Send.mock.calls[1][0].input.Key).toBe("perros/p/too-big.mp4");
    expect(fromAdmin).toHaveBeenCalledTimes(1);
  });

  test("removeDogMultimedia borra R2 antes de eliminar las filas", async () => {
    const url = "https://cdn.test/perros/p/1_a.webp";
    const [lectura, borradoBD] = programar(
      { data: [{ id_multimedia: "m1", url }], error: null },
      { data: [{ id_multimedia: "m1", url }], error: null },
    );

    const borradas = await multimediaModel.removeDogMultimedia(ID_PERRO, ["m1", "m-ajena"]);

    expect(buscar(lectura, "eq")[0].slice(1)).toEqual(["id_perro", ID_PERRO]);
    expect(buscar(lectura, "in")[0].slice(1)).toEqual(["id_multimedia", ["m1", "m-ajena"]]);
    expect(r2Send).toHaveBeenCalledTimes(1);
    expect(r2Send.mock.calls[0][0].input).toEqual({
      Bucket: "bucket-test",
      Key: "perros/p/1_a.webp",
    });
    expect(buscar(borradoBD, "delete")).toHaveLength(1);
    expect(r2Send.mock.invocationCallOrder[0]).toBeLessThan(fromAdmin.mock.invocationCallOrder[1]);
    expect(borradas).toHaveLength(1);
  });

  test("una URL ajena a R2 rechaza la operación sin borrar la fila", async () => {
    programar({ data: [{ id_multimedia: "m1", url: "https://otro.com/a.jpg" }], error: null });

    await expect(multimediaModel.removeDogMultimedia(ID_PERRO, ["m1"])).rejects.toMatchObject({
      code: "URL_MULTIMEDIA_NO_R2",
    });

    expect(fromAdmin).toHaveBeenCalledTimes(1);
    expect(r2Send).not.toHaveBeenCalled();
  });

  test("si la eliminación en R2 falla no intenta eliminar la fila", async () => {
    const url = "https://cdn.test/perros/p/1_a.webp";
    programar({ data: [{ id_multimedia: "m1", url }], error: null });
    r2Send.mockRejectedValueOnce(new Error("sin permiso"));

    await expect(multimediaModel.removeDogMultimedia(ID_PERRO, ["m1"])).rejects.toThrow(
      "sin permiso",
    );

    expect(fromAdmin).toHaveBeenCalledTimes(1);
    expect(r2Send).toHaveBeenCalledTimes(1);
  });

  test("si falla el borrado en la tabla propaga el error después de borrar en R2", async () => {
    const url = "https://cdn.test/perros/p/1_a.webp";
    programar(
      { data: [{ id_multimedia: "m1", url }], error: null },
      { data: null, error: { message: "rls", code: "42501" } },
    );

    await expect(multimediaModel.removeDogMultimedia(ID_PERRO, ["m1"])).rejects.toMatchObject({
      code: "42501",
      campo: "multimedia_eliminar",
    });
    expect(r2Send).toHaveBeenCalledTimes(1);
    expect(fromAdmin).toHaveBeenCalledTimes(2);
  });
});
