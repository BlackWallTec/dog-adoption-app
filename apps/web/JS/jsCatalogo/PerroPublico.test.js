import { expect, test } from "vite-plus/test";
import { datosDePerro, idDeUrl } from "./perroPublico.js";

const ID = "1392a1c8-5b2e-4c7a-9d3f-0a1b2c3d4e5f";

test("lee el id de ?id=", () => {
  expect(idDeUrl(`?id=${ID}`)).toBe(ID);
});

test("rechaza ids vacíos, inexistentes o con caracteres raros", () => {
  expect(idDeUrl("")).toBeNull();
  expect(idDeUrl("?id=")).toBeNull();
  expect(idDeUrl("?id=123")).toBeNull();
  expect(idDeUrl("?id=<script>alert(1)</script>")).toBeNull();
  expect(idDeUrl(`/perro/${ID}`)).toBeNull();
});

test("sin perro en la respuesta no hay datos", () => {
  expect(datosDePerro({ data: {} })).toBeNull();
  expect(datosDePerro(null)).toBeNull();
});
