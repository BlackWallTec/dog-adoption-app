import http from "k6/http";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";

/*
===================================== IMPORTANTE
NO EJECUTES UNA PRUEBA DE ESTE TIPO SI NO ESTÁS SEGUR@ DE SUS
IMPLICACIONES (tasas/cuotas en servicios, etc.), Y MUCHO MENOS EN UN
ENTORNO DE PRODUCCIÓN.
================================================

Obtén un token, (si tu prueba lo necesita):
```
TOKEN=$(curl -s -X POST http://localhost:3000/api/perfiles/login \
  -H "Content-Type: application/json" -H "x-client: mobile" \
  -d '{"correo":"a@gmail.com","contrasena":"prueba1234"}' | jq -r '.token')
echo "$TOKEN"
```

Crea un json con el body de tu petición
```
cat > /tmp/body-login.json <<'EOF'
{"correo":"correo@dominio.xyz","contrasena":"prueba1234"}
EOF
```

## Ejemplo de prueba usando token
```
k6 run \
  -e BASE_URL=http://localhost:3000 -e TIPO=carga \
  -e RUTA=/api/perfiles/login -e DESCRIPCION="login" \
  -e CONFIRMADO=SI -e BODY_FILE=/tmp/body-login.json \
  -e ESPERADO=200 -e VUS=5 \
  apps/api/performance_test/postPerformance.perf.js
```
===================================== IMPORTANTE
NO EJECUTES UNA PRUEBA DE ESTE TIPO SI NO ESTÁS SEGUR@ DE SUS
IMPLICACIONES (tasas/cuotas en servicios, etc.), Y MUCHO MENOS EN UN
ENTORNO DE PRODUCCIÓN.
================================================
*/

// Protege contra ejecuciones por accidente (no es un control de seguridad)
if (__ENV.CONFIRMADO !== "SI") {
  throw new Error("Prueba bloqueada: ejecútala con correr-post.mjs para confirmar.");
}

// ─── CONFIGURACIÓN DE LA API ─────────────────────────────────────────────────
const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const RUTA = __ENV.RUTA;
const TIPO = (__ENV.TIPO || "carga").toLowerCase();
const DESCRIPCION = __ENV.DESCRIPCION || "petición POST";
const TEXTO = __ENV.TEXTO || ""; // texto que debe venir en la respuesta (opcional)
const ESPERADO = (__ENV.ESPERADO || "200,201,204").split(",").map(Number);
const TOKEN = __ENV.TOKEN;

const BODY = __ENV.BODY_FILE ? open(__ENV.BODY_FILE) : __ENV.BODY;
if (!RUTA || !BODY) {
  throw new Error("Faltan RUTA y BODY_FILE (o BODY).");
}

const headers = {
  "Content-Type": "application/json",
  ...(TOKEN
    ? {
        Cookie: `token=${TOKEN}`,
        Authorization: `Bearer ${TOKEN}`,
        "x-client": "mobile",
      }
    : {}),
};

const P95 = Number(__ENV.P95 || 1500);
const VUS = Number(__ENV.VUS || 5);
// ────────────────────────────────────────────────────────────────────────────

// Peticiones que respondieron con un estado esperado
const aceptadas = new Counter("post_aceptados");

// http_req_failed solo cuenta como fallo lo que no esté en ESPERADO
http.setResponseCallback(http.expectedStatuses(...ESPERADO));

const isEstres = TIPO === "estres";
const scenarios = {};
const thresholds = {};

if (!isEstres) {
  // PERFIL 1: CARGA (Rampa -> Meseta -> Bajada)
  scenarios.carga_esperada = {
    executor: "ramping-vus",
    stages: [
      { duration: "15s", target: VUS },
      { duration: "30s", target: VUS },
      { duration: "10s", target: 0 },
    ],
  };

  thresholds.http_req_duration = [`p(95)<${P95}`];
  thresholds.http_req_failed = ["rate<0.01"];
} else {
  // PERFIL 2: ESTRÉS (Escalones + recuperación)
  const NIVELES = (__ENV.NIVELES || "5,10,20").split(",").map(Number);

  const DUR = Number(__ENV.DUR || 20);
  const PAUSA = Number(__ENV.PAUSA || 10);
  const PARO = Math.max(1, PAUSA - 3);

  thresholds.http_req_failed = [
    {
      threshold: "rate<0.25",
      abortOnFail: true,
      delayAbortEval: "10s",
    },
  ];

  NIVELES.forEach((n, i) => {
    const nombre = `vus_${String(n).padStart(5, "0")}`;

    scenarios[nombre] = {
      executor: "constant-vus",
      vus: n,
      duration: `${DUR}s`,
      startTime: `${i * (DUR + PAUSA)}s`,
      gracefulStop: `${PARO}s`,
    };

    thresholds[`http_req_duration{scenario:${nombre}}`] = ["p(95)<9999999"];
    thresholds[`http_req_failed{scenario:${nombre}}`] = ["rate<2"];
  });

  scenarios.recuperacion = {
    executor: "constant-vus",
    vus: 2,
    duration: `${DUR}s`,
    startTime: `${NIVELES.length * (DUR + PAUSA)}s`,
    gracefulStop: `${PARO}s`,
  };

  thresholds["http_req_duration{scenario:recuperacion}"] = ["p(95)<9999999"];
  thresholds["http_req_failed{scenario:recuperacion}"] = ["rate<2"];
}

export const options = {
  scenarios,
  thresholds,
  summaryTrendStats: ["min", "med", "avg", "p(90)", "p(95)", "p(99)", "max"],
};

export default function () {
  const idUnico = `${Date.now()}-${__VU}-${__ITER}`;
  const payload = BODY.split("{{ID}}").join(idUnico);

  const res = http.post(`${BASE_URL}${RUTA}`, payload, { headers });

  const estadoOk = ESPERADO.includes(res.status);
  if (estadoOk) aceptadas.add(1);

  const validaciones = {
    [`POST → ${ESPERADO.join("/")}`]: () => estadoOk,
  };
  if (TEXTO) {
    validaciones[`Respuesta: ${DESCRIPCION}`] = (r) => String(r.body || "").includes(TEXTO);
  }
  check(res, validaciones);

  // En carga simulamos la pausa del usuario; en estrés disparamos sin pausa
  if (!isEstres) {
    sleep(1);
  }
}

// ─── GENERACIÓN DEL REPORTE ──────────────────────────────────────────────────
export function handleSummary(data) {
  const nombreArchivo = __ENV.REPORTE || `reporte_post_${TIPO}_${Date.now()}.md`;
  const rutaSalida = `./apps/api/performance_test/performance_reports/${nombreArchivo}`;

  const duracion = data.metrics.http_req_duration?.values || {};
  const reqs = data.metrics.http_reqs?.values || {};
  const fallos = data.metrics.http_req_failed?.values || {};
  const totalAceptadas = data.metrics.post_aceptados?.values?.count || 0;

  // Desglose por escalón (solo TIPO=estres)
  let tablaEscalones = "";

  if (isEstres) {
    tablaEscalones = `
## Desglose por Escalón (Punto de Quiebre)
| Escalón / Escenario | p95 Latencia | Tasa de Error |
| :--- | :--- | :--- |
`;

    Object.keys(data.metrics)
      .filter((k) => k.startsWith("http_req_duration{scenario:"))
      .sort()
      .forEach((metricKey) => {
        const escenario = metricKey.match(/scenario:(.*?)\}/)?.[1] || metricKey;
        const p95Esc = ((data.metrics[metricKey]?.values?.["p(95)"] || 0) / 1000).toFixed(2);
        const failKey = `http_req_failed{scenario:${escenario}}`;
        const errEsc = ((data.metrics[failKey]?.values?.rate || 0) * 100).toFixed(2);

        tablaEscalones += `| **${escenario}** | ${p95Esc} s | ${errEsc}% |\n`;
      });
  }

  const markdown = `# Reporte de Rendimiento k6 POST (${TIPO.toUpperCase()})

- **Fecha:** ${new Date().toLocaleString("es-MX")}
- **Endpoint:** \`POST ${BASE_URL}${RUTA}\`
- **Descripción:** ${DESCRIPCION}
- **Estados esperados:** ${ESPERADO.join(", ")}
- **VUs Máximos:** ${data.metrics.vus_max?.values?.max || VUS}

## Métricas Globales

| Métrica | Valor |
| :--- | :--- |
| **Latencia Mínima (min)** | ${((duracion.min || 0) / 1000).toFixed(2)} s |
| **Latencia Mediana (p50)** | ${((duracion.med || 0) / 1000).toFixed(2)} s |
| **Latencia p95** | **${((duracion["p(95)"] || 0) / 1000).toFixed(2)} s** |
| **Latencia Máxima (max)** | ${((duracion.max || 0) / 1000).toFixed(2)} s |
| **Peticiones por segundo (RPS)** | ${(reqs.rate || 0).toFixed(2)} req/s |
| **Total de peticiones** | ${reqs.count || 0} |
| **Peticiones con estado esperado** | ${totalAceptadas} |
| **Tasa de error global** | ${((fallos.rate || 0) * 100).toFixed(2)}% |

${tablaEscalones}`;

  return {
    stdout: JSON.stringify(duracion, null, 2) + "\n",
    [rutaSalida]: markdown,
  };
}
