-- ==========================================================
-- 04_event_triggers.sql  ·  Proyecto: Prueba BD2
-- Generado: 2026-12-01
-- ==========================================================
-- Event triggers de la base de datos.
-- pg_dump con --schema=public NO los incluye, por eso van aparte.
-- Requisito: ejecutar DESPUÉS de 01_schema.sql.
-- ==========================================================

drop event trigger if exists ensure_rls;
create event trigger ensure_rls on ddl_command_end when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO') execute function public.rls_auto_enable();

