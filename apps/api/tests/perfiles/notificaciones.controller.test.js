import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const m = vi.hoisted(() => ({ listar: vi.fn(), contarNoLeidas: vi.fn(), marcarLeida: vi.fn() }));

vi.mock("../../src/modules/perfiles/http/modelosPerfiles/notificacion.model.js", () => ({
  default: m,
}));

import {
  getNoLeidas,
  getNotificaciones,
  patchLeida,
} from "../../src/modules/perfiles/http/notificaciones.controller.js";

function crearRes() {
  const res = {};
  res.set = vi.fn(() => res);
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

const ID = "0f43e00f-02c7-4341-9fca-ff28ad20264e";
const reqDe = (uuid, params = {}) => ({ user: { uuid, rol: "Cliente" }, params });

describe("Bandeja de avisos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("lista sólo los avisos del cliente del token", async () => {
    const aviso = {
      id_mensaje: ID,
      titulo: "Qariño Animal",
      texto: "t",
      tipo: "Notificación",
      fecha_envio: "2026-12-01T10:00:00",
      leido: false,
    };
    m.listar.mockResolvedValue([aviso]);
    const res = crearRes();

    await getNotificaciones(reqDe("cliente-1"), res);

    expect(m.listar).toHaveBeenCalledWith("cliente-1");
    expect(res.json).toHaveBeenCalledWith({ success: true, data: [aviso] });
  });

  it("devuelve el conteo de no leídas con la forma de la app", async () => {
    m.contarNoLeidas.mockResolvedValue(3);
    const res = crearRes();

    await getNoLeidas(reqDe("cliente-1"), res);

    expect(m.contarNoLeidas).toHaveBeenCalledWith("cliente-1");
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { no_leidas: 3 } });
  });

  it("marca como leído un aviso propio", async () => {
    m.marcarLeida.mockResolvedValue(true);
    const res = crearRes();

    await patchLeida(reqDe("cliente-1", { id: ID }), res);

    expect(m.marcarLeida).toHaveBeenCalledWith("cliente-1", ID);
    expect(res.json).toHaveBeenCalledWith({ success: true, message: "Aviso marcado como leído." });
  });

  it("no deja marcar el aviso de otro cliente: 404", async () => {
    m.marcarLeida.mockResolvedValue(false);
    const res = crearRes();

    await patchLeida(reqDe("cliente-2", { id: ID }), res);

    expect(m.marcarLeida).toHaveBeenCalledWith("cliente-2", ID);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("un id que no es UUID responde 404 sin tocar la base", async () => {
    const res = crearRes();

    await patchLeida(reqDe("cliente-1", { id: "abc" }), res);

    expect(m.marcarLeida).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("si la base falla responde 500 sin detalles", async () => {
    m.listar.mockRejectedValue(new Error("db caída"));
    const res = crearRes();

    await getNotificaciones(reqDe("cliente-1"), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(JSON.stringify(res.json.mock.calls[0][0])).not.toContain("db caída");
  });
});
