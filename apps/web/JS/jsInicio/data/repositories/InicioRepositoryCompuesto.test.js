import { expect, test } from "vite-plus/test";
import { FORBIDDEN, INTERNAL, UNAUTHENTICATED } from "@qarino/shared/errores.js";
import { crearInicioRepositoryCompuesto } from "./InicioRepositoryCompuesto.js";

const AHORA = new Date("2026-11-26T14:15:00-06:00");

function json(cuerpo, status = 200) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function crearFetch(modo = "ok") {
  const llamadas = [];
  const fetchImpl = async (entrada) => {
    const url = new URL(entrada, "http://panel.local");
    llamadas.push(`${url.pathname}${url.search}`);
    if (modo === "401") return json({ error: "no" }, 401);
    if (modo === "403") return json({ error: "no" }, 403);
    if (modo === "vacio") {
      if (url.pathname === "/api/solicitudes/admin/solicitudes") {
        return json({ data: [], paginacion: { total: 0 } });
      }
      if (url.pathname === "/api/catalogo/admin/perros") return json({ success: true, data: [] });
      if (url.pathname.endsWith("/calendario")) {
        return json({ success: true, data: { programas: [], semanasSinCobertura: [] } });
      }
      return json([]);
    }
    if (url.pathname === "/api/solicitudes/admin/solicitudes") {
      const vieja = {
        id: "sol-vieja",
        estado: "en_revision",
        fecha: "2026-11-01T10:00:00",
        folio: "QA-VIEJA ",
        adoptante: { nombre: "Sofía", apellidos: "García" },
        perro: { id: "luna", nombre: "Luna" },
      };
      const nueva = {
        id: "sol-nueva",
        estado: "por_revisar",
        fecha: "2026-11-25T15:04:00-06:00",
        folio: "QA-NUEVA",
        adoptante: { nombre: "Pedro", apellidos: "Nava" },
        perro: { id: "bruno", nombre: "Bruno " },
      };
      const fila = url.searchParams.get("page") === "2" ? vieja : nueva;
      return json({ data: [fila], paginacion: { page_size: 1, total: 2 } });
    }
    if (url.pathname === "/api/donativos/admin/pendientes") {
      return json([
        {
          id_donativo: "don-1",
          monto: "1000.00",
          fecha: "2026-11-20 10:00:00",
          usuario: { nombre: "Mariana ", apellidos: "Ruiz " },
        },
        {
          id_donativo: "don-2",
          monto: 500,
          fecha: "2026-11-24T10:00:00-06:00",
          usuario: { nombre: "Iván", apellidos: "Solís" },
        },
      ]);
    }
    if (url.pathname === "/api/donativos/admin/solicitudes-cfdi") {
      return json([
        {
          id_solicitud_cfdi: "fac-1",
          fecha_solicitud: "2026-11-25T09:30:00-06:00",
          donante: "Luis Torres",
          requiere_revision: true,
        },
        {
          id_solicitud_cfdi: "fac-2",
          fecha_solicitud: "2026-11-26T10:00:00-06:00",
          donante: "Ana López",
          requiere_revision: false,
        },
      ]);
    }
    if (url.pathname === "/api/catalogo/admin/perros") {
      return json({
        success: true,
        data: [
          {
            id_perro: "canela",
            nombre: "Canela",
            sexo: "Hembra    ",
            edad_aprox: 4,
            tamano: { nombre: "Mediano" },
            estado: "Disponible",
            fecha_ingreso: "2026-04-01T00:00:00",
            activo: true,
            multimedia: [{ url: "https://fotos/canela.jpg", tipo: "imagen" }],
          },
          {
            id_perro: "bruno",
            nombre: "Bruno",
            sexo: "Macho",
            edad_aprox: "2",
            tamano: { nombre: "Grande" },
            estado: "Disponible ",
            fecha_ingreso: "2026-11-02",
            activo: true,
            multimedia: [],
          },
          {
            id_perro: "luna",
            nombre: "Luna",
            estado: "Adoptado",
            fecha_ingreso: "2026-11-10",
            activo: true,
          },
          {
            id_perro: "rocky",
            nombre: "Rocky",
            estado: "Disponible",
            fecha_ingreso: "2026-01-01",
            activo: false,
          },
        ],
      });
    }
    if (url.pathname.endsWith("/calendario")) {
      return json({
        success: true,
        data: {
          programas: [
            {
              idPrograma: "paseo-1",
              nombre: "Paseo en el parque ",
              tipo: "Paseo",
              inicio: "2026-12-02T09:00:00",
              fin: "2026-12-02T12:00:00",
              ubicacion: "Parque Querétaro",
              cupoMaximo: 8,
              inscritos: 3,
              estado: "Disponible",
            },
          ],
          semanasSinCobertura: [{ inicio: "2026-11-30", fin: "2026-12-07" }],
        },
      });
    }
    return json({ error: "ruta inesperada" }, 500);
  };
  return { fetchImpl, llamadas };
}

function repoCon(modo = "ok") {
  const red = crearFetch(modo);
  return {
    llamadas: red.llamadas,
    repo: crearInicioRepositoryCompuesto({ fetch: red.fetchImpl, ahora: () => AHORA }),
  };
}

test("compone resumen, bandeja y perro desde las respuestas reales", async () => {
  const { repo } = repoCon();
  const resumen = await repo.obtenerResumen();

  expect(resumen.solicitudes).toEqual({
    porRevisar: 1,
    enRevision: 1,
    masAntiguaDesde: new Date("2026-11-01T10:00:00-06:00"),
  });
  expect(resumen.donativos).toEqual({
    porValidar: 2,
    montoPorValidar: 1500,
    masAntiguoDesde: new Date("2026-11-20T10:00:00-06:00"),
  });
  expect(resumen.facturas).toEqual({ pendientes: 2, requierenRevision: 1, correosConError: 0 });
  expect(resumen.perros).toEqual({ disponibles: 2, ingresosDelMes: 2 });
  expect(resumen.generadoEn).toEqual(AHORA);

  const tareas = await repo.obtenerPendientes();
  expect(tareas.map((tarea) => tarea.id)).toEqual([
    "fac-1",
    "sol-vieja",
    "don-1",
    "don-2",
    "sol-nueva",
    "fac-2",
  ]);
  expect(tareas[0]).toMatchObject({ tipo: "factura", monto: null, urgencia: "critica" });
  expect(tareas[1]).toMatchObject({ folio: "QA-VIEJA", urgencia: "atrasada" });
  expect(tareas[2].persona.nombre).toBe("Mariana Ruiz");
  expect(tareas[4].perro).toEqual({ id: "bruno", nombre: "Bruno" });
  expect(tareas.every((tarea) => !("requiereRevision" in tarea))).toBe(true);
  expect((await repo.obtenerPendientes({ limite: 1 })).map((tarea) => tarea.id)).toEqual(["fac-1"]);

  const perro = await repo.obtenerPerroDestacado();
  expect(perro).toMatchObject({
    id: "canela",
    nombre: "Canela",
    sexo: "Hembra",
    edadAprox: 4,
    tamano: "Mediano",
    fotoUrl: "https://fotos/canela.jpg",
    diasEnRefugio: 239,
    solicitudesActivas: 0,
  });
  expect(perro?.fechaIngreso).toEqual(new Date("2026-04-01T00:00:00-06:00"));
});

test("comparte la petición en vuelo y vuelve a pedir al refrescar", async () => {
  const { repo, llamadas } = repoCon();
  await Promise.all([
    repo.obtenerResumen(),
    repo.obtenerPendientes(),
    repo.obtenerPerroDestacado(),
  ]);
  const de = (ruta) => llamadas.filter((url) => url.startsWith(ruta)).length;
  expect(de("/api/solicitudes/admin/solicitudes")).toBe(2);
  expect(de("/api/donativos/admin/pendientes")).toBe(1);
  expect(de("/api/donativos/admin/solicitudes-cfdi")).toBe(1);
  expect(de("/api/catalogo/admin/perros")).toBe(1);

  await repo.obtenerResumen();
  expect(de("/api/solicitudes/admin/solicitudes")).toBe(4);
  expect(de("/api/catalogo/admin/perros")).toBe(2);
});

test("la agenda exige el rango y lee el calendario", async () => {
  const { repo, llamadas } = repoCon();
  await expect(repo.obtenerAgenda({})).rejects.toBeInstanceOf(INTERNAL);
  const agenda = await repo.obtenerAgenda({ desde: "2026-11-26", hasta: "2026-12-24" });
  expect(llamadas.at(-1)).toBe(
    "/api/voluntarios/admin/programas/calendario?desde=2026-11-26&hasta=2026-12-24",
  );
  expect(agenda.jornadas[0]).toMatchObject({
    id: "paseo-1",
    nombre: "Paseo en el parque",
    inscritos: 3,
    estado: "Disponible",
  });
  expect(agenda.jornadas[0].inicio).toEqual(new Date("2026-12-02T09:00:00-06:00"));
  expect(agenda.semanasSinCobertura).toEqual([{ inicio: "2026-11-30", fin: "2026-12-07" }]);
});

test("sin filas el resumen queda en ceros y el perro no sale", async () => {
  const { repo } = repoCon("vacio");
  const resumen = await repo.obtenerResumen();
  expect(resumen.solicitudes).toEqual({ porRevisar: 0, enRevision: 0, masAntiguaDesde: null });
  expect(resumen.donativos.montoPorValidar).toBe(0);
  expect(resumen.perros).toEqual({ disponibles: 0, ingresosDelMes: 0 });
  expect(await repo.obtenerPendientes()).toEqual([]);
  expect(await repo.obtenerPerroDestacado()).toBeNull();
});

test("un 401 y un 403 salen como errores de sesión", async () => {
  const sinSesion = repoCon("401").repo;
  const sinPermiso = repoCon("403").repo;
  await expect(sinSesion.obtenerResumen()).rejects.toBeInstanceOf(UNAUTHENTICATED);
  await expect(sinPermiso.obtenerPendientes()).rejects.toBeInstanceOf(FORBIDDEN);
});
