-- consultas/04_extraer_event_triggers.sql
-- Genera docs/base-de-datos/04_event_triggers.sql con los event triggers
-- que llaman funciones de public (pg_dump no los incluye).
\encoding UTF8
\pset tuples_only on
\pset format unaligned

select '-- ==========================================================';
select '-- 04_event_triggers.sql  ·  Proyecto: Prueba BD2';
select '-- Generado: ' || now()::date;
select '-- ==========================================================';
select '-- Event triggers de la base de datos.';
select '-- pg_dump con --schema=public NO los incluye, por eso van aparte.';
select '-- Requisito: ejecutar DESPUÉS de 01_schema.sql.';
select '-- ==========================================================';
select '';

select format('drop event trigger if exists %I;', e.evtname) || chr(10) ||
       format('create event trigger %I on %s%s execute function %I.%I();',
              e.evtname,
              e.evtevent,
              coalesce(' when tag in (' || (select string_agg(quote_literal(t), ', ') from unnest(e.evttags) t) || ')', ''),
              n.nspname,
              p.proname) || chr(10)
from pg_event_trigger e
join pg_proc p      on p.oid = e.evtfoid
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by e.evtname;