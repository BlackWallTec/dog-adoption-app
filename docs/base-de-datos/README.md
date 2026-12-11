# Documentación técnica · Base de datos Supabase "Prueba BD2"

- **Proyecto:** Prueba BD2 (`nwqfhcvlwntkqkraodoq`) · entorno `production`
- **Motor:** PostgreSQL 17.11
- **Última extracción:** 2026-11-30 (primera extracción: 2026-11-19)
- **Origen:** el estado real de la base, extraído con `pg_dump` / `psql` 17.12 y la CLI de Supabase.

## Resumen

| Elemento                       |                                                         Cantidad |
| ------------------------------ | ---------------------------------------------------------------: |
| Tablas en `public`             |                                                               32 |
| Tablas con RLS activado        |                                                          32 / 32 |
| Políticas RLS en `public`      |                                                               48 |
| Funciones en `public`          |                                           21 (+ 1 procedimiento) |
| Triggers de tabla              |                                                                0 |
| Event triggers                 |                                                 1 (`ensure_rls`) |
| Tareas programadas (`pg_cron`) |                                                                1 |
| Buckets de Storage             |                                                                4 |
| Políticas en `storage.objects` |                                                                0 |
| Roles propios                  |                                             1 (`signup_service`) |
| Extensiones                    | pg_cron, pg_stat_statements, pgcrypto, supabase_vault, uuid-ossp |

### Buckets

| Bucket                 | Público | Límite | Tipos permitidos |
| ---------------------- | :-----: | -----: | ---------------- |
| `cfdi-documentos`      |   No    |  10 MB | PDF, XML         |
| `constancias-fiscales` |   No    |  10 MB | PDF, JPEG, PNG   |
| `documento`            |   No    |  20 MB | —                |
| `multimedia_perros`    |   Sí    |      — | —                |

### Tareas programadas

| Nombre                            | Frecuencia                     | Qué hace                                                                                                                                                                                 |
| --------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `perfiles-cuentas-pendientes-72h` | Cada 5 minutos (`*/5 * * * *`) | `CALL public.eliminar_cuentas_pendientes_72h()`: borra las cuentas de Cliente que no confirmaron su correo en 72 horas. Se crea en `20261120000000_perfiles_cuentas_pendientes_72h.sql`. |

## Archivos

```
docs/base-de-datos/
├── README.md                     ← este archivo
├── 01_schema.sql                 ← esquema completo de public: tablas, llaves, índices, tipos,
│                                    funciones, políticas RLS y grants. Sin datos.
├── 02_funciones_triggers.sql     ← extensiones, resumen y definición de las funciones (RPC)
├── 03_rls_storage.sql            ← estado RLS por tabla, políticas de public, buckets y
│                                    políticas de Storage
├── 04_event_triggers.sql         ← event trigger ensure_rls (no lo incluye pg_dump)
├── 05_signup_service.sql         ← rol signup_service, sus permisos y políticas
├── consultas/                    ← consultas que generan 02_*.sql, 03_*.sql y 04_*.sql
├── historial/                    ← SQL de las 9 funciones originales copiado del Dashboard
│   └── migraciones-antiguas/     ← migraciones aplicadas a mano antes de la migración base
└── migrations/                   ← migraciones, en orden (ver abajo)
```

## Migraciones

Las migraciones están en `docs/base-de-datos/migrations/` por convención del repo.

| Migración                                            | Estado en producción                                                                                                     |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `20261119200351_remote_schema.sql`                   | ✅ Aplicada y registrada. Migración base: estado completo al 2026-11-19.                                                 |
| `20261120000000_perfiles_cuentas_pendientes_72h.sql` | ✅ Aplicada y registrada                                                                                                 |
| `20261129000000_perfiles_eliminar_cuenta.sql`        | ✅ Aplicada y registrada                                                                                                 |
| `20261129120000_dispositivo_push.sql`                | ✅ Aplicada y registrada                                                                                                 |
| `20261129130000_cambios_dashboard.sql`               | ✅ Aplicada y registrada. Recoge los cambios hechos a mano en el Dashboard entre el 19 y el 30 de noviembre (ver abajo). |
| `20261129140000_correo_movil.sql`                    | ✅ Aplicada y registrada. Antes se llamaba `migracion_correo_movil.sql`.                                                 |
| `20261130000000_perfiles_baja_con_programas.sql`     | ✅ Aplicada y registrada                                                                                                 |
| `20261211120000_perfiles_baja_conserva_fiscal.sql`   | ✅ Aplicada y registrada                                                                                                 |

Se verificó (2026-11-30) que aplicar en orden las migraciones de `20261119200351` a `20261129140000`
sobre una base vacía da un esquema `public` **idéntico** al de producción.

### `20261129130000_cambios_dashboard.sql`

Cambios que se hicieron a mano en el Dashboard y que no estaban en ninguna migración. Ya estaban en
producción, así que solo se registró como aplicada con `migration repair`:

- Se eliminó el catálogo `cuidado_especial` / `perro_tiene_cuidado_especial` y se agregó la columna
  de texto `perro.cuidado_especial`; `insert_full_dog` se actualizó para usarla.
- Se eliminaron las políticas de prueba `HU44_lectura_donativos_prueba` y `HU44_lectura_usuarios_prueba`.
- Tablas `correo_movil_desafio` y `correo_movil_estado`, columna `usuario.correo_version_movil` y las
  funciones de una versión anterior del correo móvil.
- El bucket `documento` pasó a privado, con límite de 20 MB.

### Historial remoto

```
npx supabase migration repair --status applied 20261119200351 --remote
npx supabase migration repair --status applied 20261120000000 20261129000000 20261129120000 20261129130000 20261129140000 --remote
```

### Cómo usar la CLI de Supabase con esta carpeta

La CLI de Supabase solo lee `supabase/migrations/`. Como las migraciones viven en
`docs/base-de-datos/migrations/`, los comandos de la CLI se ejecutan desde una carpeta de trabajo
vinculada al proyecto (`npx supabase init` + `npx supabase link --project-ref nwqfhcvlwntkqkraodoq`),
copiando antes las migraciones a su `supabase/migrations/`:

```
Copy-Item docs\base-de-datos\migrations\*.sql <carpeta-vinculada>\supabase\migrations\
cd <carpeta-vinculada>
npx supabase migration list --remote
```

### Reglas para cambios nuevos

1. **No hacer cambios de estructura a mano en el Dashboard.** Si se hace, el historial se
   desincroniza y hay que volver a reconciliarlo como en `20261129130000_cambios_dashboard.sql`.
2. Todo cambio va como migración nueva en `docs/base-de-datos/migrations/`, con nombre
   `AAAAMMDDHHMMSS_descripcion.sql` y fecha posterior a la última migración. **Un archivo sin
   fecha en el nombre lo ignora la CLI.**
3. Se revisa en un PR y se aplica a producción con `npx supabase db push` (desde la carpeta vinculada).
   Si se aplica pegándolo en el SQL Editor, hay que registrarlo después con
   `npx supabase migration repair --status applied <fecha> --remote`.
4. **No modificar migraciones ya aplicadas.** Un cambio nuevo siempre va en una migración nueva.

## Transacciones / lógica de negocio

La lógica transaccional vive en las **21 funciones** y **1 procedimiento** de `public`, que se
llaman por RPC desde la API. Cada llamada se ejecuta dentro de una transacción. El resumen de cada
una (parámetros, retorno y `SECURITY DEFINER`) está en la sección 3 de `02_funciones_triggers.sql`.

Todas las funciones nuevas (correo, contraseñas, eliminar cuenta) solo las puede ejecutar
`service_role`. `eliminar_cuentas_pendientes_72h()` solo la ejecuta `pg_cron` (como `postgres`).

## Cómo levantar la base de datos limpia en un proyecto Supabase nuevo

> Requisitos: `psql` 17.x y la contraseña de la base de datos del proyecto **nuevo**.
> Los comandos se ejecutan desde la raíz del repo, en PowerShell.

1. Crear el proyecto nuevo y copiar su URI de **Session pooler** (botón **Connect**).
2. Activar la extensión **pg_cron** (Dashboard → Database → Extensions).
3. Guardar la contraseña y los datos de conexión:
   ```
   $env:PGPASSWORD = 'contraseña_del_proyecto_nuevo'
   $h = "<host-pooler>"; $u = "postgres.<ref-nuevo>"
   ```
4. Crear el rol `signup_service` (lo usan los permisos y políticas de la migración base). Solo la
   sección 1 de `05_signup_service.sql`, con una contraseña nueva y generada:
   ```sql
   create role signup_service with login password '<contraseña-generada>'
     nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
   ```
5. Aplicar las migraciones **en orden**:
   ```
   Get-ChildItem docs\base-de-datos\migrations\*.sql | Sort-Object Name | ForEach-Object {
     psql -h $h -p 5432 -U $u -d postgres -v ON_ERROR_STOP=1 -f $_.FullName
   }
   ```
6. Crear los buckets de Storage y el event trigger:
   ```
   psql -h $h -p 5432 -U $u -d postgres -v ON_ERROR_STOP=1 -f docs\base-de-datos\03_rls_storage.sql
   psql -h $h -p 5432 -U $u -d postgres -v ON_ERROR_STOP=1 -f docs\base-de-datos\04_event_triggers.sql
   ```
7. Borrar la contraseña: `Remove-Item Env:PGPASSWORD`

## Cómo regenerar esta documentación

Desde la raíz del repo, en PowerShell:

```
$env:PGPASSWORD = '...'
$h = "aws-1-us-west-2.pooler.supabase.com"; $u = "postgres.nwqfhcvlwntkqkraodoq"

pg_dump -h $h -p 5432 -U $u -d postgres --schema-only --schema=public --no-owner -f docs\base-de-datos\01_schema.sql
psql    -h $h -p 5432 -U $u -d postgres -X -q -f docs\base-de-datos\consultas\02_extraer_funciones_triggers.sql -o docs\base-de-datos\02_funciones_triggers.sql
psql    -h $h -p 5432 -U $u -d postgres -X -q -f docs\base-de-datos\consultas\03_extraer_rls_storage.sql -o docs\base-de-datos\03_rls_storage.sql
psql    -h $h -p 5432 -U $u -d postgres -X -q -f docs\base-de-datos\consultas\04_extraer_event_triggers.sql -o docs\base-de-datos\04_event_triggers.sql
```

Después del `pg_dump`, ajustar `01_schema.sql`:

- Quitar las líneas `\restrict` / `\unrestrict`, que agrega pg_dump 17.6+ y solo entiende `psql`.
- Cambiar `CREATE SCHEMA public;` por `CREATE SCHEMA IF NOT EXISTS public;`.

```
$p = Join-Path (Get-Location) 'docs\base-de-datos\01_schema.sql'
$l = Get-Content -Encoding UTF8 $p | Where-Object { $_ -notmatch '^\\(un)?restrict' }
[IO.File]::WriteAllText($p, (($l -join "`r`n") + "`r`n").Replace('CREATE SCHEMA public;', 'CREATE SCHEMA IF NOT EXISTS public;'))
```

Las tareas de `pg_cron` y los roles propios no los incluye `pg_dump`. Se revisan en el SQL Editor con:

```sql
select jobname, schedule, command from cron.job;
select rolname, rolcanlogin, rolinherit, rolbypassrls from pg_roles
where rolname not like 'pg\_%' and rolname not like 'supabase%';
```

Si el esquema cambió y no hay migración para ese cambio, hay que crearla (ver "Reglas para cambios nuevos").

## Observaciones y pendientes

- ⏳ **`20261130000000_perfiles_baja_con_programas.sql` no está aplicada.** En producción,
  `programa.id_admin` sigue siendo `NOT NULL` sin `ON DELETE SET NULL`, y `eliminar_cuenta` sigue
  rechazando la baja de administradores con programas (`'tiene_programas'`).
- ⚠️ **`limpiar_datos_prueba()` está rota:** todavía hace `TRUNCATE` de `cuidado_especial` y
  `perro_tiene_cuidado_especial`, que ya no existen. Falla si se ejecuta. Hay que corregirla con una
  migración nueva.
- 🧹 **Correo móvil, versión anterior:** `correo_movil_estado`, `usuario.correo_version_movil` y las
  funciones `confirmar_codigo_correo`, `consumir_codigo_correo_movil`, `emitir_codigo_correo`,
  `emitir_codigo_correo_movil`, `estado_correo_movil` y `restablecer_contrasena_correo` ya no se
  usan, según `20261129140000_correo_movil.sql`. Se pueden eliminar en una migración futura.
- ⚠️ **Storage sin políticas:** `storage.objects` no tiene políticas RLS. Solo `multimedia_perros`
  se puede leer por URL pública. Subir, actualizar o borrar archivos en cualquier bucket solo
  funciona con `service_role` (API).
- Ningún archivo de esta carpeta tiene datos de registros ni contraseñas reales.
