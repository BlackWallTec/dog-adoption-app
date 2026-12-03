# Endpoints de Donativos

Prefijo: `/api/donativos`

**Auth:** las rutas con token usan `verificarToken`. En Android se manda `x-client: mobile` + `Authorization: Bearer <token>`; en web va en la cookie `token`. En las rutas de cliente el usuario sale del token (`req.user.uuid`), no de la URL; sin rol Cliente regresan 403.

- 401 `{ error: "No autenticado" }` o `{ error: "Token inválido o expirado" }`
- 403 `{ error: "No tienes permisos para esta acción" }` (cuando además pide rol)

## Cliente

### HU45 - Datos fiscales

**`GET /cliente/datos-fiscales`** · token + Cliente

- 200 `{ success, data: { id_usuario, rfc, razon_social, regimen_fiscal, codigo_postal, correo, constancia_url } }`; `correo` es el correo asociado a la cuenta.
- 404 "No se encontró el usuario." · 500

**`PUT /cliente/datos-fiscales`** · token + Cliente

- Body JSON: `rfc`, `razon_social`, `regimen_fiscal`, `codigo_postal` (5 números). El correo de la cuenta no se modifica desde este endpoint.
- 200 "Datos fiscales guardados."
- 400 "Datos incompletos." con `errores: { campo: mensaje }`
- 404 "No se encontró el usuario." · 500

**`PUT /cliente/datos-fiscales/constancia`** · token + Cliente · opcional (la CSF no se puede exigir)

- Body: el archivo crudo (`application/pdf`, `image/jpeg` o `image/png`, máx. 10 MB)
- 200 "CSF guardada." con `data: { constancia_url }`
- 400 "Sube tu CSF en PDF, JPG o PNG."
- 404 "No se encontró el usuario." · 500

### HU46 - Registrar donativo

**`POST /cliente/donativos?monto=&referencia=`** · token + Cliente

- `monto` > 0 con máx. 2 decimales, `referencia` opcional (máx. 200)
- Body: el comprobante crudo (PDF, JPG o PNG, máx. 10 MB)
- 201 "Donativo registrado." con `data: { id_donativo, estado }`
- 400 "Usuario inválido." / "Escribe un monto válido." / "La referencia es muy larga." / "Adjunta tu comprobante en PDF, JPG o PNG."
- 404 "No se encontró el usuario." · 500

### HU49 - Mis donativos y pedir CFDI

**`GET /cliente/mis-donativos`** · token + Cliente

- 200 `{ success, data: [ { id_donativo, monto, fecha, estado, comentario_admin, cfdi_solicitado } ] }`; `comentario_admin` trae el motivo cuando el donativo está Rechazado
- 500

**`POST /cliente/mis-donativos/:idDonativo/cfdi`** · token + Cliente

- 201 "Solicitud de CFDI enviada"
- 400 "Donativo inválido" / "Tu donativo no esta validado" / "Primero completa tus datos fiscales" (la CSF es opcional) / "Ya existe una solicitud de CFDI para este donativo"
- 404 "No se encontró el donativo" · 500

### HU57 - Descargar CFDI

**`GET /cliente/cfdi`** · token + Cliente

- 200 `[ { id_solicitud_cfdi, uuid, fecha_carga, donativo: { id_donativo, monto, fecha } } ]`

**`GET /cliente/cfdi/:idSolicitud/:tipoArchivo`** · token + Cliente

- `tipoArchivo`: `pdf` o `xml`
- 200 el archivo
- 400 "Identificador de solicitud inválido." / "Tipo de archivo inválido."
- 404 "No se encontró el CFDI solicitado."

## Administrador (token + Administrador o Root)

**`GET /pendientes/resumen`** · sin auth

- 200 `{ totalPendientes }`

**`GET /admin/pendientes`** (HU44)

- 200 `[ { id_donativo, monto, fecha, estado, usuario: { nombre, apellidos } } ]`

**`PATCH /admin/pendientes/:idDonativo/aprobar`** (HU44)

- 200 `{ id_donativo, estado }`
- 400 id inválido · 409 "El donativo ya no está pendiente o no existe."

**`PATCH /admin/pendientes/:idDonativo/rechazar`** (HU44)

- Body JSON: `motivo` obligatorio, máximo 1000 caracteres; se guarda en `comentario_admin`.
- 200 `{ id_donativo, estado: "Rechazado" }`
- 400 id o motivo inválido · 409 "El donativo ya no está pendiente o no existe."

**`GET /admin/solicitudes-cfdi`** (HU53)

- 200 `[ { id_solicitud_cfdi, id_donativo, fecha_solicitud, estado, donante, requiere_revision } ]`

**`GET /admin/solicitudes-cfdi/:idSolicitud`** (HU53)

- 200 detalle con `donativo`, `datos_fiscales`, `cfdi`, `listo_para_emitir` y `motivos_revision`
- 400 id inválido · 404 "No se encontró la solicitud pendiente de CFDI."

**`POST /admin/solicitudes-cfdi/:idSolicitud/validar-cfdi`** (HU57)

- Multipart: `pdf` y `xml` (máx. 10 MB cada uno)
- 200 `{ valido: true }`
- Solo comprueba que los nombres terminen en `.pdf` y `.xml`; no inspecciona contenido, MIME, RFC, monto, estructura XML ni tamaños dentro de ese límite.
- 400 archivo faltante · 404 solicitud no encontrada · 409 ya cargado · 413 archivo muy pesado · 415 extensión incorrecta · 422 donativo sin validar

**`POST /admin/solicitudes-cfdi/:idSolicitud/cargar-cfdi`** (HU57)

- Multipart con `pdf` y `xml`; guarda los archivos y envía una confirmación por Gmail al correo registrado en la cuenta.
- Solo comprueba que los nombres terminen en `.pdf` y `.xml`; el límite de subida es 10 MB por archivo.
- 201 `{ almacenado, correo: { estado: "Enviado" | "Error" } }`
- El correo incluye los archivos PDF y XML de la CSF. Si falla el envío, los archivos permanecen guardados para permitir un reintento.

**`POST /admin/solicitudes-cfdi/:idSolicitud/reintentar-correo`** (HU57)

- 200 `{ almacenado, correo: { estado } }`
- 409 sin CFDI cargado, correo ya enviado o en proceso

**`POST /admin/solicitudes-cfdi/:idSolicitud/reemplazar-archivos`** (HU57)

- Solo para solicitudes pendientes con ambos archivos guardados y correo en estado `Error`.
- Multipart con un nuevo `pdf` y `xml` (máx. 10 MB cada uno); comprueba sus extensiones, los guarda y vuelve a intentar el envío por Gmail.
- 200 `{ almacenado, correo: { estado: "Enviado" | "Error" } }`
- Si falla la carga, los archivos anteriores siguen asociados. Si falla el correo, se conservan los nuevos archivos para reintentar.
