# Endpoints de Donativos

Prefijo: `/api/donativos`

**Auth:** las rutas con token usan `verificarToken`. En Android se manda `x-client: mobile` + `Authorization: Bearer <token>`; en web va en la cookie `token`. En las rutas de cliente el usuario sale del token (`req.user.uuid`), no de la URL; sin rol Cliente regresan 403.

- 401 `{ error: "No autenticado" }` o `{ error: "Token inválido o expirado" }`
- 403 `{ error: "No tienes permisos para esta acción" }` (cuando además pide rol)

**Límite de peticiones:** van después de `verificarToken` y `requireRole`, así que cuentan por cuenta; en las rutas públicas cuentan por IP. Si una ruta tiene dos límites, cuentan los dos.

- Cliente: 60 cada 1 m. Subidas del cliente (constancia, registrar donativo, pedir CFDI): además 10 cada 15 m.
- Administrador: 60 cada 1 m. `validar-cfdi`, `cargar-cfdi` y `reemplazar-archivos`: además 20 cada 1 m.
- Públicas: 30 cada 1 m por IP.
- 429 `{ ok: false, error: "Demasiadas peticiones. Límite permitido: <max> cada <ventana>." }` con `X-RateLimit-Limit` y `X-RateLimit-Remaining`.
- No se aplica si `NODE_ENV` es `test` o `development`, ni sin credenciales de Upstash. Si Redis falla, deja pasar la petición.

**Formas de error:** cliente `{ success: false, message }`; administrador `{ error }`; CFDI de administrador `{ error, codigo }`.

**Cuerpo mayor a 10 MB (constancia y comprobante):** el límite es el `10mb` de `express.raw`; el módulo no tiene una respuesta propia, así que responde 413 con la página de error por defecto de Express (no es JSON).

## Público

**`GET /`** · sin auth

- 200 `{ module: "donativos", items: [] }` (ruta de marcador, siempre igual)

## Cliente

### HU45 - Datos fiscales

**`GET /cliente/datos-fiscales`** · token + Cliente

- 200 `{ success, data: { id_usuario, rfc, razon_social, regimen_fiscal, codigo_postal, correo, constancia_url } }`; `correo` es el correo asociado a la cuenta. Los campos fiscales y `constancia_url` son `null` hasta que el donante los guarda.
- `constancia_url` es la ruta en el bucket privado `constancias-fiscales` (`<idUsuario>/constancia.<pdf|jpg|png>`), no una URL.
- 404 "No se encontró el usuario." · 500 "No fue posible consultar los datos fiscales."

**`PUT /cliente/datos-fiscales`** · token + Cliente

- Body JSON: `rfc`, `razon_social`, `regimen_fiscal`, `codigo_postal`. Los cuatro deben ser texto y se validan sin espacios al inicio ni al final. El correo de la cuenta no se modifica desde este endpoint.
- `rfc`: se pasa a mayúsculas y debe cumplir `^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$` (se acepta en minúsculas, se guarda en mayúsculas). `razon_social` y `regimen_fiscal`: no vacíos. `codigo_postal`: 5 números.
- 200 "Datos fiscales guardados."
- 400 "Datos incompletos." con `errores: { campo: mensaje }`: `rfc` "RFC inválido", `razon_social` "La razón social es obligatoria", `regimen_fiscal` "Selecciona un régimen fiscal", `codigo_postal` "El código postal debe tener 5 números"
- 404 "No se encontró el usuario." · 500 "No fue posible guardar los datos fiscales."

**`PUT /cliente/datos-fiscales/constancia`** · token + Cliente · opcional (la CSF no se puede exigir)

- Body: el archivo crudo (`application/pdf`, `image/jpeg` o `image/png`, máx. 10 MB)
- 200 "CSF guardada." con `data: { constancia_url }` (ruta del bucket privado; un archivo con la misma extensión sustituye al anterior)
- 400 "Sube tu CSF en PDF, JPG o PNG."
- 404 "No se encontró el usuario." · 500 "No fue posible guardar tu CSF."

### HU46 - Registrar donativo

**`POST /cliente/donativos?monto=&referencia=`** · token + Cliente

- `monto` > 0 con máx. 10 enteros y 2 decimales (`^\d{1,10}(\.\d{1,2})?$` tras quitar espacios), `referencia` opcional (máx. 200 tras quitar espacios; vacía se guarda como `null`)
- Body: el comprobante crudo (PDF, JPG o PNG, máx. 10 MB)
- 201 "Donativo registrado." con `data: { id_donativo, estado }`
- 400 "Usuario inválido." / "Escribe un monto válido." / "La referencia es muy larga." / "Adjunta tu comprobante en PDF, JPG o PNG."
- 404 "No se encontró el usuario." · 500 "No fue posible registrar el donativo."

### HU49 - Mis donativos y pedir CFDI

**`GET /cliente/mis-donativos`** · token + Cliente

- 200 `{ success, data: [ { id_donativo, monto, fecha, estado, comentario_admin, cfdi_solicitado } ] }`, del más reciente al más antiguo; `comentario_admin` trae el motivo cuando el donativo está Rechazado
- 500 "No fue posible consultar tus donativos"

**`POST /cliente/mis-donativos/:idDonativo/cfdi`** · token + Cliente

- 201 "Solicitud de CFDI enviada"
- 400 "Donativo inválido" / "Tu donativo no esta validado" / "Primero completa tus datos fiscales" (RFC, razón social, régimen, CP y correo; la CSF es opcional) / "Ya existe una solicitud de CFDI para este donativo"
- 404 "No se encontró el donativo" (también si el donativo es de otra cuenta) · 500 "No fue posible solicitar el CFDI"

### HU57 - Descargar CFDI

**`GET /cliente/cfdi`** · token + Cliente

- 200 `[ { id_solicitud_cfdi, uuid, fecha_carga, donativo: { id_donativo, monto, fecha } } ]`
- Lista las solicitudes con PDF y XML guardados aunque el correo haya fallado, de la carga más reciente a la más antigua. `uuid` es `cfdi_uuid`; la API no lo calcula ni lo llena al cargar.
- `Cache-Control: private, no-store`
- 500 `{ error: "No fue posible procesar el CFDI." }`

**`GET /cliente/cfdi/:idSolicitud/:tipoArchivo`** · token + Cliente

- `tipoArchivo`: `pdf` o `xml`
- 200 el archivo, con `Content-Disposition: attachment; filename="CFDI-<uuid>.<pdf|xml>"`; si `cfdi_uuid` no tiene formato UUID el nombre es `CFDI-comprobante.<pdf|xml>`
- Las respuestas del controlador llevan `Cache-Control: private, no-store`; los 401 y 403 de la autenticación y el 429 del limitador no lo llevan. Todas llevan `X-Content-Type-Options: nosniff` (lo pone `helmet`)
- 400 "Identificador de solicitud inválido." / "Tipo de archivo inválido."
- 404 "No se encontró el CFDI solicitado." (no existe, no tiene ambos archivos o es de otra cuenta)
- 500 "No fue posible procesar el CFDI."

### HU43 - Necesidades en especie

**`GET /cliente/especie`** · token + Cliente

- 200 `{ success, data: { necesidades: [ { idNecesidad, nombre, descripcion, categoria } ], contacto: { telefono, whatsapp, direccion } } }`
- `necesidades` va del artículo más antiguo al más reciente (`fecha_registro`). `descripcion` es `null` si el admin no la escribió.
- `categoria`: `Alimento`, `Limpieza`, `Medicamento`, `Cobijas`, `Material` u `Otro`.
- Los datos de `contacto` que el admin no ha publicado van en `null` (los tres en `null` si no hay fila). Los teléfonos llegan ya limpios (solo dígitos y un `+` opcional al inicio).
- 500 "No fue posible consultar las necesidades del refugio."

## Administrador (token + Administrador o Root)

**`GET /pendientes/resumen`** (HU44)

- 200 `{ totalPendientes }` (donativos en `Pendiente de validación`)
- 500 "No fue posible consultar el resumen de donativos."

**`GET /admin/pendientes`** (HU44)

- 200 `[ { id_donativo, monto, fecha, estado, usuario: { nombre, apellidos } } ]`, del más antiguo al más reciente
- 500 "No fue posible consultar los donativos pendientes."

**`PATCH /admin/pendientes/:idDonativo/aprobar`** (HU44)

- 200 `{ id_donativo, estado }`
- 400 id inválido · 409 "El donativo ya no está pendiente o no existe." · 500 "No fue posible aprobar el donativo."

**`PATCH /admin/pendientes/:idDonativo/rechazar`** (HU44)

- Body JSON: `motivo` obligatorio, máximo 1000 caracteres tras quitar espacios; se guarda en `comentario_admin`.
- 200 `{ id_donativo, estado: "Rechazado" }`
- 400 id o motivo inválido · 409 "El donativo ya no está pendiente o no existe." · 500 "No fue posible rechazar el donativo."

**`GET /admin/solicitudes-cfdi`** (HU53)

- 200 `[ { id_solicitud_cfdi, id_donativo, fecha_solicitud, estado, donante, requiere_revision } ]`, solo `Pendiente de atención`, de la más antigua a la más reciente; `donante` es "Sin nombre" si no hay nombre
- `Cache-Control: private, no-store`
- 500 "No fue posible consultar las solicitudes pendientes de CFDI."

**`GET /admin/solicitudes-cfdi/:idSolicitud`** (HU53)

- 200 `{ id_solicitud_cfdi, fecha_solicitud, estado, cfdi, donativo, datos_fiscales, listo_para_emitir, motivos_revision }`
- `cfdi`: `{ uuid, archivos_cargados, fecha_carga, correo_estado, correo_intentos, correo_error }`. `donativo` (`{ id_donativo, monto, fecha, estado, donante }`) y `datos_fiscales` (`{ rfc, razon_social, regimen_fiscal, codigo_postal, correo, constancia_url }`) pueden ser `null`.
- Aquí `constancia_url` es una URL firmada que caduca a los 300 s (o `null`).
- Solo solicitudes en `Pendiente de atención`: una `Atendida` da 404. `Cache-Control: private, no-store`
- 400 id inválido · 404 "No se encontró la solicitud pendiente de CFDI." · 500 "No fue posible consultar el detalle de la solicitud de CFDI."

**Errores comunes de `validar-cfdi`, `cargar-cfdi` y `reemplazar-archivos`** (`{ error, codigo }`)

- 400 "Identificador de solicitud inválido." (sin `codigo`) · `FALTA_PDF` "Adjunta el archivo PDF." · `FALTA_XML` "Adjunta el archivo XML." · cualquier error de multer distinto del tamaño: "Adjunta únicamente un PDF y un XML." (sin `codigo`)
- 413 "El archivo supera el límite de 10 MB." (sin `codigo`)
- 415 `FORMATO_PDF` "El archivo PDF debe tener extensión .pdf." · `FORMATO_XML` "El archivo XML debe tener extensión .xml."
- 404 `SOLICITUD_NO_ENCONTRADA` "No se encontró la solicitud CFDI."
- 409 `SOLICITUD_NO_PENDIENTE` · `CFDI_YA_CARGADO` · `REEMPLAZO_NO_DISPONIBLE` · `SOLICITUD_ACTUALIZADA` · `CFDI_NO_CARGADO` · `CORREO_YA_ENVIADO` · `CORREO_EN_PROCESO`
- 422 `DONATIVO_NO_VALIDADO` "El donativo debe estar validado para cargar el CFDI." · `DATOS_FISCALES_INCOMPLETOS` "Falta el correo registrado del donante."
- 500 "No fue posible procesar el CFDI."

**`POST /admin/solicitudes-cfdi/:idSolicitud/validar-cfdi`** (HU57)

- Multipart: `pdf` y `xml` (máx. 10 MB cada uno)
- 200 `{ valido: true }`
- Solo comprueba que los nombres terminen en `.pdf` y `.xml`; no inspecciona contenido, MIME, RFC, monto, estructura XML ni tamaños dentro de ese límite.
- Revisa primero la solicitud (404, 409 `SOLICITUD_NO_PENDIENTE` / `CFDI_YA_CARGADO`, 422) y después los archivos (400, 415).

**`POST /admin/solicitudes-cfdi/:idSolicitud/cargar-cfdi`** (HU57)

- Multipart con `pdf` y `xml`; hace las mismas revisiones que `validar-cfdi`, guarda los archivos y los envía por Gmail al correo registrado del donante.
- Solo comprueba que los nombres terminen en `.pdf` y `.xml`; el límite de subida es 10 MB por archivo.
- 201 `{ almacenado, correo: { estado: "Enviado" | "Error" } }` (con `mensaje` si es `Error`)
- El correo lleva el asunto "Tu comprobante deducible de donativo (CFDI)" y los adjuntos `Comprobante-deducible.pdf` y `Comprobante-deducible.xml`. Si sale, la solicitud pasa a `Atendida`; si falla, los archivos permanecen guardados, la solicitud sigue pendiente y se puede reintentar.
- 409 además de los de `validar-cfdi`: `SOLICITUD_ACTUALIZADA`, `CFDI_NO_CARGADO`, `CORREO_YA_ENVIADO`, `CORREO_EN_PROCESO`

**`POST /admin/solicitudes-cfdi/:idSolicitud/reintentar-correo`** (HU57)

- 200 `{ almacenado, correo: { estado } }`; también 200 si el correo vuelve a fallar (`estado: "Error"`)
- Solo exige que la solicitud exista y tenga ambos archivos; no revisa el estado de la solicitud ni del donativo.
- 400 id inválido · 404 `SOLICITUD_NO_ENCONTRADA`
- 409 sin CFDI cargado (`CFDI_NO_CARGADO`), correo ya enviado (`CORREO_YA_ENVIADO`) o en proceso (`CORREO_EN_PROCESO`)

**`POST /admin/solicitudes-cfdi/:idSolicitud/reemplazar-archivos`** (HU57)

- Solo para solicitudes pendientes con ambos archivos guardados y correo en estado `Error`; si no, 409 `REEMPLAZO_NO_DISPONIBLE`.
- Multipart con un nuevo `pdf` y `xml` (máx. 10 MB cada uno); comprueba sus extensiones, los guarda y vuelve a intentar el envío por Gmail con el mismo correo que `cargar-cfdi`.
- Revisa los archivos (400, 415) antes que la solicitud (404, 409, 422), al revés que `validar-cfdi` y `cargar-cfdi`.
- Pone `cfdi_uuid`, `rfc_receptor` y `monto_cfdi` en `null`, reinicia `correo_intentos` y borra los archivos anteriores.
- 200 `{ almacenado, correo: { estado: "Enviado" | "Error" } }`
- Si falla la carga, los archivos anteriores siguen asociados. Si falla el correo, se conservan los nuevos archivos para reintentar.

**`GET /admin/especie`** (HU52)

- 200 `{ necesidades: [ { idNecesidad, nombre, descripcion, categoria, fechaActualizacion } ], contacto: { telefono, whatsapp, direccion, fechaActualizacion } }`, del artículo más antiguo al más reciente
- `contacto` con todo en `null` si no hay fila.
- 500 "No fue posible consultar las necesidades en especie."

**Validación de artículos (`POST` y `PUT` de necesidades)**

- Body JSON: `nombre` obligatorio, 2 a 80 caracteres tras quitar espacios · `descripcion` opcional, máx. 300 tras quitar espacios; vacía se guarda como `null` · `categoria` obligatoria, una de `Alimento`, `Limpieza`, `Medicamento`, `Cobijas`, `Material`, `Otro` (exacta).
- 400 "El nombre debe tener entre 2 y 80 caracteres." / "La descripción puede tener máximo 300 caracteres." / "Elige una categoría válida: Alimento, Limpieza, Medicamento, Cobijas, Material, Otro."

**`POST /admin/especie/necesidades`** (HU52)

- 201 `{ necesidad: { idNecesidad, nombre, descripcion, categoria, fechaActualizacion } }`
- 409 "Solo puedes publicar hasta 50 artículos. Elimina alguno para agregar otro." (ya hay 50)
- 500 "No fue posible agregar el artículo."

**`PUT /admin/especie/necesidades/:idNecesidad`** (HU52)

- Mismo body que `POST`; también actualiza `fecha_actualizacion`.
- 200 `{ necesidad }`
- 400 "Identificador de artículo inválido." (antes de validar el body) · 404 "No se encontró el artículo." · 500 "No fue posible actualizar el artículo."

**`DELETE /admin/especie/necesidades/:idNecesidad`** (HU52)

- 200 `{ ok: true }`
- 400 "Identificador de artículo inválido." · 404 "No se encontró el artículo." · 500 "No fue posible eliminar el artículo."

**`PUT /admin/especie/contacto`** (HU52)

- Body JSON: `telefono`, `whatsapp`, `direccion`, todos opcionales; vacío o sin mandar se guarda como `null` (ese botón no aparece en la app).
- `telefono` y `whatsapp`: se quitan espacios, guiones, puntos y paréntesis y lo que queda debe cumplir `^\+?\d{10,13}$`; se guarda ya limpio. `direccion`: máx. 300 tras quitar espacios.
- Guarda siempre la fila `id = 1` (upsert) y actualiza `fecha_actualizacion`.
- 200 `{ contacto: { telefono, whatsapp, direccion, fechaActualizacion } }`
- 400 "El teléfono debe tener de 10 a 13 dígitos (puede iniciar con +)." / "El WhatsApp debe tener de 10 a 13 dígitos (puede iniciar con +)." / "La dirección puede tener máximo 300 caracteres."
- 500 "No fue posible guardar los datos de contacto."
