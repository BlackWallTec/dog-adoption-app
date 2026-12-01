// Lanzador de postPerformance.perf.js: muestra qué se va a ejecutar y pide confirmación.
// Uso: node apps/api/performance_test/correr-post.mjs RUTA=/api/mi-ruta BODY_FILE=body.json
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const carpeta = path.dirname(fileURLToPath(import.meta.url));
const raizRepo = path.resolve(carpeta, "../../..");
const script = path.join(carpeta, "postPerformance.perf.js");
const FRASE = "SI, EJECUTAR";

const PERMITIDAS = [
  "BASE_URL",
  "RUTA",
  "TIPO",
  "BODY",
  "BODY_FILE",
  "TOKEN",
  "DESCRIPCION",
  "TEXTO",
  "ESPERADO",
  "VUS",
  "P95",
  "NIVELES",
  "DUR",
  "PAUSA",
  "REPORTE",
];

function salir(mensaje, codigo = 1) {
  console.error(mensaje);
  process.exit(codigo);
}

const argumentos = {};
for (const argumento of process.argv.slice(2)) {
  const corte = argumento.indexOf("=");
  const clave = argumento.slice(0, corte);
  // Un nombre mal escrito (VU en vez de VUS) no debe ignorarse en silencio
  if (corte < 1 || !PERMITIDAS.includes(clave))
    salir(`Parámetro no reconocido: ${clave || argumento}`);
  argumentos[clave] = argumento.slice(corte + 1);
}

const config = {
  BASE_URL: "http://localhost:3000",
  TIPO: "carga",
  VUS: "5",
  NIVELES: "5,10,20",
  DUR: "20",
  PAUSA: "10",
  // El token también puede venir de la variable de entorno TOKEN
  ...(process.env.TOKEN ? { TOKEN: process.env.TOKEN } : {}),
  ...argumentos,
};
config.TIPO = config.TIPO.toLowerCase();

if (!["carga", "estres"].includes(config.TIPO)) salir("TIPO debe ser carga o estres.");
if (!config.RUTA?.startsWith("/")) salir("Falta RUTA (debe empezar con /).");
if (!config.BODY && !config.BODY_FILE) salir("Falta BODY_FILE (o BODY) con el JSON a enviar.");

const esEnteroPositivo = (valor) => /^[1-9]\d*$/.test(String(valor).trim());
const niveles = config.NIVELES.split(",");
if (![config.VUS, config.DUR, config.PAUSA, ...niveles].every(esEnteroPositivo)) {
  salir("VUS, DUR, PAUSA y NIVELES deben ser enteros mayores que 0.");
}

if (config.BODY_FILE) {
  delete config.BODY;
  config.BODY_FILE = path.resolve(process.cwd(), config.BODY_FILE);
  if (!existsSync(config.BODY_FILE)) salir(`No existe el archivo: ${config.BODY_FILE}`);
}

try {
  const crudo = config.BODY_FILE ? readFileSync(config.BODY_FILE, "utf8") : config.BODY;
  JSON.parse(crudo.split("{{ID}}").join("prueba"));
} catch {
  salir("El body no es un JSON válido.");
}

let destino;
try {
  destino = new URL(config.BASE_URL);
} catch {
  salir("BASE_URL no es una URL válida (ejemplo: http://localhost:3000).");
}
const esLocal = ["localhost", "127.0.0.1", "[::1]"].includes(destino.hostname);
config.BASE_URL = config.BASE_URL.replace(/\/+$/, "");

const esEstres = config.TIPO === "estres";
const volumen = esEstres
  ? `Niveles ${config.NIVELES} usuarios, ${config.DUR} s cada uno, SIN pausa entre peticiones.\n` +
    "              No hay tope: pueden ser miles de peticiones."
  : `Hasta ${config.VUS} usuarios durante 55 s (aprox. ${Number(config.VUS) * 45} peticiones).`;

console.log(`
=================================================================
  ⚠️  PELIGRO: ESTA PRUEBA PUEDE EXPLOTAR LA BASE DE DATOS  ⚠️
=================================================================
  Envía muchas peticiones POST. Según el endpoint, puede crear o
  modificar registros, saturar la base o mandar avisos reales.
  Los cambios NO se deshacen solos.

  Destino:    POST ${config.BASE_URL}${config.RUTA}
  Tipo:       ${config.TIPO}
  Volumen:    ${volumen}

  Una API en localhost puede estar conectada a la base REAL:
  revisa SUPABASE_URL en apps/api/.env.
=================================================================
`);

// Sin una persona frente a la terminal (CI, tareas automáticas) no se ejecuta
if (!process.stdin.isTTY) salir("Cancelado: se necesita una terminal para confirmar.");

const terminal = createInterface({ input: process.stdin, output: process.stdout });
terminal.on("SIGINT", () => salir("\nCancelado. No se envió ninguna petición.", 130));

const respuesta = await terminal.question(
  `¿Realmente quieres usar esta prueba? Escribe "${FRASE}" para continuar: `,
);
if (respuesta.trim() !== FRASE) salir("Cancelado. No se envió ninguna petición.", 0);

if (!esLocal) {
  console.log("\nEl destino NO es tu computadora; podría ser el servidor desplegado.");
  const host = await terminal.question(`Escribe "${destino.host}" para confirmar el destino: `);
  if (host.trim() !== destino.host) salir("Cancelado. No se envió ninguna petición.", 0);
}
terminal.close();

// Se quitan variables viejas de la terminal para usar solo lo que se mostró arriba
const entorno = { ...process.env };
for (const clave of PERMITIDAS) delete entorno[clave];
Object.assign(entorno, config, { CONFIRMADO: "SI" });

const opciones = esEstres ? ["--summary-mode=full"] : [];
const k6 = spawn("k6", ["run", ...opciones, script], {
  cwd: raizRepo,
  env: entorno,
  stdio: "inherit",
});

k6.on("error", (error) => salir(`No se pudo iniciar k6 (¿está instalado?): ${error.message}`));
k6.on("exit", (codigo) => process.exit(codigo ?? 1));
