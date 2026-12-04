# Autenticación, Middlewares y Errores

El servidor Express (`apps/api/src/app.js`) configura `trust proxy = 1`, `helmet()`, CORS (un solo origen tomado de `CORS_ORIGIN`, por defecto `http://localhost:5173`, con `credentials: true`), `express.json()`, `cookie-parser` y un registro en consola de cada petición (`Se solicitó: <método> <url>`). Expone `GET /api/health` y monta siete enrutadores:

- `/api/perfiles`
- `/api/donativos`
- `/api/solicitudes`
- `/api/catalogo`
- `/api/voluntarios`
- `/api/recordatorios`
- `/api/notificaciones` (lo exporta el módulo `perfiles`)

`apps/api/src/index.js` carga `.env` y crea la app. Fuera de producción exige `JWT_SECRET` (si falta, lanza un error al arrancar) y escucha en `0.0.0.0`, puerto `PORT` (por defecto `3000`). En producción exporta la app sin llamar a `listen`.

## Flujo de Autenticación

El origen del token depende del encabezado personalizado `x-client`:

| Cliente | Encabezado `x-client` | Origen del JWT                  |
| ------- | --------------------- | ------------------------------- |
| Android | `mobile`              | `Authorization: Bearer <token>` |
| Web     | (ausente)             | Cookie HTTP `token`             |

{% hint style="warning" %}
Un `Authorization: Bearer` enviado **sin** `x-client: mobile` se ignora y, si no hay cookie, la petición recibe `401`. Con `x-client: mobile` la cookie se ignora. La app Android añade `x-client: mobile` en todas las peticiones y `Authorization` cuando tiene token, en `authInterceptor.kt`.
{% endhint %}

1. **`apps/api/src/middleware/is-auth.js`** (`verificarToken`): lee el token según la tabla anterior, lo verifica con `JWT_SECRET` (algoritmo `HS256`) y guarda los claims en `req.user` (`uuid` y `rol`). No comprueba que la cuenta siga existiendo; eso lo hacen `GET /api/perfiles/me` y `GET /api/perfiles/profile`. Responde `401` con `{ "error": "No autenticado" }` si no hay token o `{ "error": "Token inválido o expirado" }` si no es válido, sin `code`.
2. **`apps/api/src/middleware/require-role.js`** (`requireRole(...roles)`): autorización por rol; compara `req.user.rol` con los roles permitidos y, si no coincide, responde `403` con `{ "error": "No tienes permisos para esta acción" }`, sin `code`.

`apps/api/src/utils/getTokenFromReq.js` repite la misma lectura del token (y toma `req.token` si existe). No forma parte de `verificarToken`; solo lo usa `modules/catalogo/http/catalogAdmin.controller.js`.

`GET /api/recordatorios/ejecutar` no usa `verificarToken`: exige `Authorization: Bearer <CRON_SECRET>` y no mira `x-client`.

Ejemplo de uso (comentario de `require-role.js`; la ruta real del catálogo agrega un limitador entre ambos middlewares):

```js
router.get("/admin/perros", verificarToken, requireRole(ROLES.ADMIN, ROLES.ROOT), getPerrosAdmin);
```

### Roles (`apps/api/src/config/roles.js`)

| Constante      | Valor           |
| -------------- | --------------- |
| `ROLES.ROOT`   | `Root`          |
| `ROLES.ADMIN`  | `Administrador` |
| `ROLES.CLIENT` | `Cliente`       |

Los valores forman parte del contrato de sesión con los clientes.

## Limitador de Peticiones (`apps/api/src/middleware/rate-limiter.js`)

`rateLimiter({ max, ventana, prefijo, forzarEnDev, fallaCerrado })` crea un middleware por ruta usando Upstash Redis (ventana deslizante; por defecto 60 peticiones por minuto).

- Se desactiva cuando `NODE_ENV=test`, cuando `NODE_ENV=development` (salvo `forzarEnDev: true`) o si faltan `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.
- Cuenta por el `uuid` del token si `verificarToken` ya corrió antes del limitador en esa ruta; si no, por IP (`req.ip`, que Express obtiene de `X-Forwarded-For` por `trust proxy = 1`). Inicio de sesión, registro de Cliente y correo móvil no usan `verificarToken`, así que cuentan por IP.
- Añade los encabezados `X-RateLimit-Limit` y `X-RateLimit-Remaining` y responde `429` con `{ "ok": false, "error": "Demasiadas peticiones. Límite permitido: <max> cada <ventana>." }` al exceder el límite.
- Si Redis falla, deja pasar la petición (fail-open), salvo cuando se crea con `fallaCerrado: true`. Solo `POST /api/perfiles/login` lo usa: si Redis falla o se agota el tiempo responde `503` con `{ "error": "Servicio temporalmente no disponible. Intenta de nuevo en unos minutos.", "code": "SERVICE_UNAVAILABLE" }`.

## Otras Dependencias del Backend

- **`multer`** — carga de archivos (documentos de solicitudes y archivos de donativos).
- **`nodemailer`** y la API HTTP de Resend — envío de correo. El correo móvil de perfiles elige el proveedor con `MAIL_TRANSPORT` (`resend` por defecto, o `gmail` con `nodemailer`); Resend se llama con `fetch` y no es una dependencia del paquete. El correo de CFDI en `donativos` usa siempre `nodemailer` con Gmail (`SMTP_USER` / `SMTP_PASS`) y no lee `MAIL_TRANSPORT`.
- **`bcryptjs`** — hash de contraseñas.
- **`jsonwebtoken`** — firma y verificación del JWT de sesión.
- **`helmet`** — encabezados de seguridad.
- **`@upstash/ratelimit`** y **`@upstash/redis`** — limitador de peticiones.
- **`@supabase/supabase-js`** — acceso a la base de datos.
- **`firebase-admin`** — notificaciones push (FCM).
- **`fast-xml-parser`** — declarada en `apps/api/package.json`; ningún archivo de `apps/api/src` la importa.

## Manejo Centralizado de Errores (`@qarino/shared`)

Los códigos y mensajes de error estandarizados se definen en `apps/shared/errores.js` y se usan en `apps/api` y en `apps/web` mediante la dependencia de workspace `@qarino/shared`.

La forma estándar es `{ "error": "mensaje", "code": "CODIGO", "fields": { "campo": "mensaje" } }`, con `fields` opcional. `errorResponse` traduce las clases de error a HTTP: `VALIDATION` 422, `EMAIL_EXISTS` y `CONFLICT` 409, `BAD_REQUEST` 400, `INVALID_CREDENTIALS` y `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `RATE_LIMITED` 429, `SERVICE_UNAVAILABLE` 503 y cualquier otro error 500 con `{ "error": "Error interno del servidor", "code": "INTERNAL_ERROR" }`.

Esta forma la usan perfiles y parte de solicitudes. Otros módulos responden con formas propias (`{ "success": false, "message" }`, `{ "error" }`, entre otras); la [Referencia de la API](../openapi.yaml) documenta la de cada ruta. El limitador responde `429` con `{ "ok": false, "error" }`, sin `code`, aunque el comentario de `errores.js` mencione `429 RATE_LIMITED`.

_(Para consultar los parámetros, cuerpos de petición y respuestas de cada ruta, revisa la [Referencia de la API](../openapi.yaml))._
