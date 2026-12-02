#!/bin/bash

# VERIFICAR K6
if ! command -v k6 &> /dev/null; then
    echo "Error: k6 no está instalado o no se encuentra en el PATH."
    exit 1
fi

# PREPARAR ENTORNO
# Asegurar que el directorio de reportes existe para que k6 no falle al escribir
mkdir -p apps/api/performance_test/performance_reports

# TUTORIALES

tutorial_general() {
    cat <<'EOF'

─── ANTES DE EMPEZAR ────────────────────────────────────────────────────────
- Ejecuta este script SIEMPRE desde la raíz del repo (dog-adoption-app).
- La API debe estar corriendo (por defecto en http://localhost:3000).
- Perfiles de prueba:
    carga: rampa, meseta y bajada con pocos usuarios virtuales (VUs).
    estrés: escalones crecientes y recuperación. Escribe "estres" o "estrés".
- Variables opcionales (se anteponen al comando, k6 las hereda):
    VUS=10      usuarios virtuales en carga
    P95=500     umbral de latencia p95 en milisegundos
    ESPERADO=200  códigos HTTP aceptados (solo POST, separados por coma)
    NIVELES=5,10,20  escalones de VUs en estrés
  Ejemplo:  VUS=5 P95=1500 ./lanzador.sh
- Los reportes se guardan en apps/api/performance_test/performance_reports/
EOF
}

tutorial_get() {
    cat <<'EOF'

─── PRUEBA GET ──────────────────────────────────────────────────────────────
Lanza peticiones GET a una ruta y comprueba 200 OK y respuesta no vacía.
Script:   apps/api/performance_test/getPerformance.perf.js
Valores por defecto: VUS=50, P95=200 ms (estrés: 50,100,300,500 VUs, muy agresivo).
EOF
}

tutorial_get_auth() {
    cat <<'EOF'

─── GET CON AUTENTICACIÓN (ejemplo: /api/perfiles/profile) ──────────────────
1) Obtén el token. El header x-client: mobile hace que venga en el body:

   curl -s -X POST http://localhost:3000/api/perfiles/login \
     -H "Content-Type: application/json" -H "x-client: mobile" \
     -d '{"correo":"correo@gmail.com","contrasena":"contrasena"}'

   Copia el valor del campo "token". Caduca: Root 1 h, Admin 6 h, Cliente 72 h.
   (Gasta 1 de las 10 peticiones de login permitidas cada 15 min por IP.)

2) En el lanzador:
   Método 1 · carga · http://localhost:3000 · /api/perfiles/profile
   Descripción: perfil del usuario · Token: pega el token

Consejo: VUS=10 P95=500 ./lanzador.sh  (los valores por defecto del GET son muy altos)
EOF
}

tutorial_post() {
    cat <<'EOF'

─── PRUEBA POST ─────────────────────────────────────────────────────────────
Lanza peticiones POST con un body JSON y cuenta las respuestas con un
estado esperado (por defecto 200, 201 o 204).

Script:
    apps/api/performance_test/postPerformance.perf.js

Valores por defecto:
    VUS=5, P95=1500 ms, estrés: 5,10,20 VUs.

Los POST ESCRIBEN en la base de datos. Úsalos solo en desarrollo/pruebas y
evita operaciones costosas. El lanzador pide doble confirmación (s y SI).

Dentro del body, {{ID}} se reemplaza por un valor distinto en cada petición,
útil para correos o nombres únicos:  {"correo":"u{{ID}}@prueba.com", ...}
Ejemplo de rutas: /api/perfiles/login (ver guía de login).
EOF
}

tutorial_login() {
    cat <<'EOF'

─── POST: LOGIN (/api/perfiles/login) ───────────────────────────────────────
Crea el archivo del body:

   cat > /tmp/body-login.json <<'EOT'
   {"correo":"correo@gmail.com","contrasena":"contrasena"}
   EOT

RATE LIMITER: Considera que el rate-limiter sólo se desactiva si la API
   corre con NODE_ENV=development o sin credenciales de Upstash, no pruebes
   contra producción porque te bloquearías la IP (y consumirías cuota de Upstash)

También considera que bcrypt consume CPU en cada login; usa pocos VUs y un P95 holgado:
VUS=5 P95=1500 ./lanzador.sh
EOF
}

mostrar_tutorial() {
    while true; do
        echo ""
        echo "──────────────── TUTORIAL ────────────────"
        echo "  1. Antes de empezar (general)"
        echo "  2. Prueba GET"
        echo "  3. GET con autenticación (perfil)"
        echo "  4. Prueba POST"
        echo "  5. POST: login"
        echo "  0. Volver al menú"
        read -p "Opción: " OPC_TUT
        case "$OPC_TUT" in
            1) tutorial_general ;;
            2) tutorial_get ;;
            3) tutorial_get_auth ;;
            4) tutorial_post ;;
            5) tutorial_login ;;
            0) return ;;
            *) echo "Opción no válida." ;;
        esac
    done
}

# Atajo: ./lanzador.sh --ayuda
if [[ "$1" == "-h" || "$1" == "--ayuda" || "$1" == "--help" ]]; then
    mostrar_tutorial
    exit 0
fi

# ─── MENÚ PRINCIPAL ───────────────────────────────────────────────────────────
echo "====================================================="
echo "        LANZADOR DE PRUEBAS DE RENDIMIENTO       "
echo "====================================================="

while true; do
    echo ""
    echo "Selecciona el método HTTP:"
    echo "  1. GET"
    echo "  2. POST"
    echo "  3. Ver tutorial de uso"
    echo "  0. Salir"
    read -p "Opción: " TIPO_METODO

    case "$TIPO_METODO" in
        1|2) break ;;
        3) mostrar_tutorial ;;
        0) exit 0 ;;
        *) echo "Opción no válida." ;;
    esac
done

read -p "Perfil de prueba (carga/estres) [carga]: " TIPO_CARGA
TIPO_CARGA=${TIPO_CARGA:-carga}

# Normaliza: minúsculas y sin acento, porque los scripts k6 comparan con "estres"
TIPO_CARGA=$(echo "$TIPO_CARGA" | tr '[:upper:]' '[:lower:]' | sed 's/é/e/g;s/É/e/g')
if [[ "$TIPO_CARGA" != "carga" && "$TIPO_CARGA" != "estres" ]]; then
    echo "Error: el perfil debe ser 'carga' o 'estres'."
    exit 1
fi

read -p "Base URL [http://localhost:3000]: " BASE_URL
BASE_URL=${BASE_URL:-http://localhost:3000}

read -p "Ruta del endpoint (ej. /api/catalogo/cliente/perros): " RUTA
read -p "Descripción de la prueba: " DESCRIPCION
read -p "Token de autenticación (dejar vacío si no aplica): " TOKEN

# ─── CONFIGURACIÓN ESPECÍFICA DE POST ─────────────────────────────────────────
CONFIRMADO_FLAG=""
BODY_FLAG=""
SCRIPT="apps/api/performance_test/getPerformance.perf.js"

if [ "$TIPO_METODO" == "2" ]; then
    read -p "Ruta al archivo JSON para el BODY (BODY_FILE): " BODY_FILE

    if [ -z "$BODY_FILE" ]; then
        echo "Error: Para POST es obligatorio proporcionar un BODY_FILE."
        exit 1
    fi

    echo ""
    echo "ADVERTENCIA"
    echo "Las pruebas POST ESCRIBEN en la base de datos."
    echo "Asegúrate de estar en un entorno de pruebas/desarrollo."
    echo "También abstente de probar operaciones costosas"
    echo ""

    # Primera confirmación
    read -p "Primera confirmación: ¿Deseas continuar? (s/n): " C1
    if [[ "$C1" != "s" && "$C1" != "S" ]]; then
        echo "Operación cancelada."
        exit 0
    fi

    # Segunda confirmación
    read -p "Segunda confirmación: Escribe exactamente 'SI' para ejecutar: " C2
    if [[ "$C2" != "SI" ]]; then
        echo "Operación cancelada."
        exit 0
    fi

    CONFIRMADO_FLAG="-e CONFIRMADO=SI"
    BODY_FLAG="-e BODY_FILE=$BODY_FILE"
    SCRIPT="apps/api/performance_test/postPerformance.perf.js"
fi

# ─── EJECUCIÓN ────────────────────────────────────────────────────────────────
echo ""
echo "Iniciando prueba..."
echo ""

# Construir y ejecutar el comando
k6 run \
  -e BASE_URL="$BASE_URL" \
  -e TIPO="$TIPO_CARGA" \
  -e RUTA="$RUTA" \
  -e DESCRIPCION="$DESCRIPCION" \
  $CONFIRMADO_FLAG \
  $BODY_FLAG \
  ${TOKEN:+-e TOKEN="$TOKEN"} \
  "$SCRIPT"
