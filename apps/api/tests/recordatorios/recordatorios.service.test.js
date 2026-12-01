import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("../../src/utils/avisos.js", () => ({
  enviarAviso: vi.fn(),
}));

vi.mock("../../src/modules/recordatorios/http/modelosRecordatorios/recordatorios.model.js", () => ({
  programasQueEmpiezan: vi.fn(),
  inscritosActivos: vi.fn(),
  pruebasPorTerminar: vi.fn(),
  reservarAviso: vi.fn(),
}));

import {
  armarMensajePrograma,
  armarMensajePrueba,
  ejecutarRecordatorios,
  ventanaDeManana,
} from "../../src/modules/recordatorios/http/recordatorios.service.js";
import { enviarAviso } from "../../src/utils/avisos.js";
import {
  inscritosActivos,
  programasQueEmpiezan,
  pruebasPorTerminar,
  reservarAviso,
} from "../../src/modules/recordatorios/http/modelosRecordatorios/recordatorios.model.js";

// 30 de noviembre de 2026, 15:00 UTC = 09:00 en México -> mañana es el 1 de diciembre
const AHORA = new Date("2026-11-30T15:00:00Z");

const programa = (id, cambios = {}) => ({
  id_programa: id,
  nombre: `Programa ${id}`,
  fecha_inicio: "2026-12-01T09:30:00",
  ubicacion: "Refugio",
  estado_del_programa: "Disponible          ",
  ...cambios,
});
const inscrito = (idPrograma, idUsuario) => ({ id_programa: idPrograma, id_usuario: idUsuario });

beforeEach(() => {
  vi.clearAllMocks();
  programasQueEmpiezan.mockResolvedValue([]);
  inscritosActivos.mockResolvedValue([]);
  pruebasPorTerminar.mockResolvedValue([]);
  reservarAviso.mockResolvedValue(true);
  enviarAviso.mockResolvedValue(true);
});

describe("ventanaDeManana (bloque 12)", () => {
  it("es el día siguiente en hora de México", () => {
    expect(ventanaDeManana(AHORA)).toEqual({
      fecha: "2026-12-01",
      desde: "2026-12-01 00:00:00",
      hasta: "2026-12-02 00:00:00",
    });
  });

  it("a las 23:30 en México todavía es 'hoy' aunque en UTC ya sea el día siguiente", () => {
    // 2026-12-01 05:30 UTC = 2026-11-30 23:30 en México
    expect(ventanaDeManana(new Date("2026-12-01T05:30:00Z")).fecha).toBe("2026-12-01");
  });

  it("cruza fin de mes y de año", () => {
    // 2026-12-31 18:00 UTC = 12:00 en México
    expect(ventanaDeManana(new Date("2026-12-31T18:00:00Z"))).toEqual({
      fecha: "2027-01-01",
      desde: "2027-01-01 00:00:00",
      hasta: "2027-01-02 00:00:00",
    });
  });
});

describe("mensajes (bloque 12)", () => {
  it("programa: nombre, hora y lugar", () => {
    expect(
      armarMensajePrograma({
        nombre: "Paseo",
        fechaInicio: "2026-12-01T09:30:00",
        ubicacion: "Refugio",
      }),
    ).toEqual({
      titulo: "Recordatorio de voluntariado",
      cuerpo: 'Mañana comienza "Paseo" a las 09:30 en Refugio.',
    });
  });

  it("programa: sin hora ni lugar sigue siendo una frase completa", () => {
    expect(
      armarMensajePrograma({ nombre: "Paseo", fechaInicio: null, ubicacion: null }).cuerpo,
    ).toBe('Mañana comienza "Paseo".');
  });

  it("prueba: con y sin nombre del perro", () => {
    expect(armarMensajePrueba({ nombrePerro: "Rex" }).cuerpo).toBe(
      "Mañana termina el periodo de prueba de Rex. Ponte en contacto con el refugio.",
    );
    expect(armarMensajePrueba({ nombrePerro: null }).cuerpo).toBe(
      "Mañana termina tu periodo de prueba. Ponte en contacto con el refugio.",
    );
  });
});

describe("recordatorios de programas (bloque 12)", () => {
  it("consulta los programas de mañana y avisa a cada inscrito activo", async () => {
    programasQueEmpiezan.mockResolvedValue([programa("p1")]);
    inscritosActivos.mockResolvedValue([inscrito("p1", "u1"), inscrito("p1", "u2")]);

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(programasQueEmpiezan).toHaveBeenCalledWith("2026-12-01 00:00:00", "2026-12-02 00:00:00");
    expect(inscritosActivos).toHaveBeenCalledWith(["p1"]);
    expect(reservarAviso).toHaveBeenCalledWith("programa:p1:u1:1d", "u1");
    expect(reservarAviso).toHaveBeenCalledWith("programa:p1:u2:1d", "u2");
    expect(enviarAviso).toHaveBeenCalledTimes(2);
    expect(enviarAviso).toHaveBeenCalledWith("u1", {
      titulo: "Recordatorio de voluntariado",
      cuerpo: 'Mañana comienza "Programa p1" a las 09:30 en Refugio.',
      tipo: "Recordatorio",
    });
    expect(r.programas).toEqual({
      programas: 1,
      destinatarios: 2,
      enviados: 2,
      repetidos: 0,
      errores: 0,
    });
  });

  it("no avisa de programas cancelados (aunque el estado venga con espacios y otra caja)", async () => {
    programasQueEmpiezan.mockResolvedValue([
      programa("p1", { estado_del_programa: "Cancelado          " }),
      programa("p2", { estado_del_programa: "cancelado" }),
    ]);

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(inscritosActivos).toHaveBeenCalledTimes(0);
    expect(enviarAviso).toHaveBeenCalledTimes(0);
    expect(r.programas.programas).toBe(0);
  });

  it("sin repetir: si la clave ya estaba reservada, no manda el aviso", async () => {
    programasQueEmpiezan.mockResolvedValue([programa("p1")]);
    inscritosActivos.mockResolvedValue([inscrito("p1", "u1"), inscrito("p1", "u2")]);
    reservarAviso.mockImplementation((clave) => Promise.resolve(clave !== "programa:p1:u1:1d"));

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(enviarAviso).toHaveBeenCalledTimes(1);
    expect(enviarAviso.mock.calls[0][0]).toBe("u2");
    expect(r.programas).toMatchObject({ enviados: 1, repetidos: 1, errores: 0 });
  });

  it("una segunda corrida con todo ya reservado no manda nada", async () => {
    programasQueEmpiezan.mockResolvedValue([programa("p1")]);
    inscritosActivos.mockResolvedValue([inscrito("p1", "u1")]);
    reservarAviso.mockResolvedValue(false);

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(enviarAviso).toHaveBeenCalledTimes(0);
    expect(r.programas).toMatchObject({ enviados: 0, repetidos: 1 });
  });

  it("si falla la reserva de una persona, no manda su aviso pero sí el de las demás", async () => {
    programasQueEmpiezan.mockResolvedValue([programa("p1")]);
    inscritosActivos.mockResolvedValue([inscrito("p1", "u1"), inscrito("p1", "u2")]);
    reservarAviso.mockImplementation((clave) =>
      clave === "programa:p1:u1:1d" ? Promise.reject(new Error("BD")) : Promise.resolve(true),
    );

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(enviarAviso).toHaveBeenCalledTimes(1);
    expect(enviarAviso.mock.calls[0][0]).toBe("u2");
    expect(r.programas).toMatchObject({ enviados: 1, errores: 1 });
  });

  it("si falla el envío de una persona, cuenta el error y sigue", async () => {
    programasQueEmpiezan.mockResolvedValue([programa("p1")]);
    inscritosActivos.mockResolvedValue([inscrito("p1", "u1"), inscrito("p1", "u2")]);
    enviarAviso.mockImplementation((id) =>
      id === "u1" ? Promise.reject(new Error("x")) : Promise.resolve(true),
    );

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(r.programas).toMatchObject({ enviados: 1, errores: 1 });
  });

  it("la misma persona inscrita en dos programas recibe un aviso por programa", async () => {
    programasQueEmpiezan.mockResolvedValue([programa("p1"), programa("p2")]);
    inscritosActivos.mockResolvedValue([inscrito("p1", "u1"), inscrito("p2", "u1")]);

    await ejecutarRecordatorios({ ahora: AHORA });

    expect(reservarAviso).toHaveBeenCalledWith("programa:p1:u1:1d", "u1");
    expect(reservarAviso).toHaveBeenCalledWith("programa:p2:u1:1d", "u1");
    expect(enviarAviso).toHaveBeenCalledTimes(2);
  });

  it("ignora inscripciones de programas que no se consultaron", async () => {
    programasQueEmpiezan.mockResolvedValue([programa("p1")]);
    inscritosActivos.mockResolvedValue([inscrito("p1", "u1"), inscrito("otro", "u9")]);

    await ejecutarRecordatorios({ ahora: AHORA });

    expect(enviarAviso).toHaveBeenCalledTimes(1);
  });
});

describe("recordatorios de periodo de prueba (bloque 12)", () => {
  it("avisa a quien tiene un periodo de prueba que termina mañana", async () => {
    pruebasPorTerminar.mockResolvedValue([{ idPrueba: "t1", idUsuario: "u1", nombrePerro: "Rex" }]);

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(pruebasPorTerminar).toHaveBeenCalledWith("2026-12-01 00:00:00", "2026-12-02 00:00:00");
    expect(reservarAviso).toHaveBeenCalledWith("prueba:t1:1d", "u1");
    expect(enviarAviso).toHaveBeenCalledWith("u1", {
      titulo: "Seguimiento de tu adopción",
      cuerpo: "Mañana termina el periodo de prueba de Rex. Ponte en contacto con el refugio.",
      tipo: "Recordatorio",
    });
    expect(r.pruebas).toEqual({
      pruebas: 1,
      destinatarios: 1,
      enviados: 1,
      repetidos: 0,
      errores: 0,
    });
  });

  it("sin repetir en una segunda corrida", async () => {
    pruebasPorTerminar.mockResolvedValue([{ idPrueba: "t1", idUsuario: "u1", nombrePerro: "Rex" }]);
    reservarAviso.mockResolvedValue(false);

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(enviarAviso).toHaveBeenCalledTimes(0);
    expect(r.pruebas).toMatchObject({ repetidos: 1, enviados: 0 });
  });

  it("omite los periodos sin usuario", async () => {
    pruebasPorTerminar.mockResolvedValue([{ idPrueba: "t1", idUsuario: null, nombrePerro: "Rex" }]);

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(enviarAviso).toHaveBeenCalledTimes(0);
    expect(r.pruebas.pruebas).toBe(0);
  });
});

describe("corrida completa (bloque 12)", () => {
  it("si falla la consulta de programas, los periodos de prueba igual se avisan", async () => {
    programasQueEmpiezan.mockRejectedValue(new Error("BD caída"));
    pruebasPorTerminar.mockResolvedValue([{ idPrueba: "t1", idUsuario: "u1", nombrePerro: "Rex" }]);

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(r.programas).toEqual({ error: true });
    expect(r.pruebas).toMatchObject({ enviados: 1 });
  });

  it("si falla la de pruebas, los programas igual se avisan", async () => {
    pruebasPorTerminar.mockRejectedValue(new Error("BD caída"));
    programasQueEmpiezan.mockResolvedValue([programa("p1")]);
    inscritosActivos.mockResolvedValue([inscrito("p1", "u1")]);

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(r.pruebas).toEqual({ error: true });
    expect(r.programas).toMatchObject({ enviados: 1 });
  });

  it("avisa a todos aunque sean más que un lote", async () => {
    programasQueEmpiezan.mockResolvedValue([programa("p1")]);
    inscritosActivos.mockResolvedValue(
      Array.from({ length: 25 }, (_, i) => inscrito("p1", `u${i}`)),
    );

    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(enviarAviso).toHaveBeenCalledTimes(25);
    expect(r.programas).toMatchObject({ destinatarios: 25, enviados: 25 });
  });

  it("con nada que avisar responde con ceros", async () => {
    const r = await ejecutarRecordatorios({ ahora: AHORA });

    expect(r.fecha).toBe("2026-12-01");
    expect(r.programas.enviados ?? 0).toBe(0);
    expect(r.pruebas.enviados).toBe(0);
    expect(enviarAviso).toHaveBeenCalledTimes(0);
  });
});
