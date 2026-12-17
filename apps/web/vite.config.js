import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";
import { PANTALLAS, archivoDeRuta } from "./JS/rutas.js";

const r = (p) => resolve(fileURLToPath(new URL(".", import.meta.url)), p);

function reescribirRutas(req, _res, next) {
  // Página pública de un perro: /perro?id=<id> (solo para el servidor de desarrollo;
  // en producción existe dist/perro/index.html, que se genera en writeBundle).
  // El script lee el ID de ?id= en el navegador.
  if (/^\/perro\/?(\?|$)/.test(req.url ?? "")) {
    req.url = "/HTML/htmlCatalogo/perroPublico.html";
    next();
    return;
  }

  const destino = archivoDeRuta(req.url ?? "");

  if (!destino) {
    next();
    return;
  }

  const archivo = destino.split("?")[0].replace(/^\//, "");

  if (!existsSync(r(archivo))) {
    next();
    return;
  }

  req.url = destino;
  next();
}

function pluginRutas() {
  return {
    name: "rutas-admin",

    configureServer(server) {
      server.middlewares.use(reescribirRutas);
    },

    configurePreviewServer(server) {
      server.middlewares.use(reescribirRutas);
    },

    writeBundle(outputOptions) {
      const dir = outputOptions.dir ?? r("dist");

      for (const pantalla of PANTALLAS) {
        if (!pantalla.archivo) continue;

        const origen = resolve(dir, pantalla.archivo.replace(/^\//, ""));

        if (!existsSync(origen)) continue;

        const destino = resolve(dir, pantalla.ruta.replace(/^\//, ""), "index.html");

        mkdirSync(dirname(destino), { recursive: true });
        copyFileSync(origen, destino);
      }

      // Página pública del perro: queda en dist/perro/index.html, que Vercel sirve en /perro
      // (el id viaja en ?id=, así que no hace falta ningún rewrite).
      const perroPublico = resolve(dir, "HTML/htmlCatalogo/perroPublico.html");

      if (existsSync(perroPublico)) {
        const destinoPerro = resolve(dir, "perro", "index.html");

        mkdirSync(dirname(destinoPerro), {
          recursive: true,
        });

        copyFileSync(perroPublico, destinoPerro);
      }
    },
  };
}

export default defineConfig({
  appType: "mpa",

  plugins: [pluginRutas()],

  build: {
    rollupOptions: {
      input: {
        main: r("index.html"),
        login: r("HTML/htmlPerfiles/login.html"),
        verification: r("HTML/htmlPerfiles/googleb570d9bf9c308317.html"),
        registro: r("HTML/htmlPerfiles/registro.html"),
        avisoPrivacidad: r("HTML/htmlPerfiles/aviso-privacidad.html"),
        adminInicio: r("HTML/htmlInicio/adminInicio.html"),
        adminPerros: r("HTML/htmlCatalogo/adminPerros.html"),
        adminDonativos: r("HTML/htmlDonativos/adminDonativos.html"),
        adminSolicitudesCsf: r("HTML/htmlDonativos/adminSolicitudesCsf.html"),
        adminNecesidadesEspecie: r("HTML/htmlDonativos/adminNecesidadesEspecie.html"),
        adminInscritos: r("HTML/htmlVoluntariado/adminInscritos.html"),
        createVolunteering: r("HTML/htmlVoluntariado/createVolunteering.html"),
        adminCalendario: r("HTML/htmlVoluntariado/adminCalendario.html"),
        adminSolicitudes: r("HTML/htmlSolicitudes/adminSolicitudes.html"),

        // Página pública para compartir perfiles
        perroPublico: r("HTML/htmlCatalogo/perroPublico.html"),
      },
    },
  },

  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },

  // `vp preview` sirve la build de producción y no hereda `server.proxy`.
  // Sin esto, /api en ese puerto no llega a la API local (localhost:3000).
  // No cambia `vp dev` ni Vercel: allá /api lo resuelve vercel.json.
  preview: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});
