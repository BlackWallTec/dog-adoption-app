-- Bloque 12 · Recordatorios sin repetir.
-- Una fila por aviso ya reservado/enviado. La clave es la llave primaria: si dos corridas del
-- cron intentan reservar el mismo aviso, sólo una lo logra. Sólo la API (service_role) toca la tabla.
--
-- Claves que usa la API:
--   programa:<id_programa>:<id_usuario>:1d   recordatorio de un día antes de un programa
--   prueba:<id_prueba>:1d                    seguimiento de un periodo de prueba que termina mañana
--
-- Revertir (sólo si hace falta):  drop table if exists public.recordatorio_enviado;

begin;

create table if not exists public.recordatorio_enviado (
  clave      text primary key
             constraint recordatorio_enviado_clave_largo
             check (char_length(clave) between 1 and 200),
  id_usuario uuid not null
             references public.cliente (id_usuario) on delete cascade,
  enviado_en timestamptz not null default now()
);

comment on table public.recordatorio_enviado is
  'Avisos de recordatorio ya reservados. La llave primaria evita mandar el mismo aviso dos veces. Sólo la API (service_role) la lee o escribe.';

create index if not exists recordatorio_enviado_enviado_en_idx
  on public.recordatorio_enviado (enviado_en);

-- RLS activo y sin políticas: anon y authenticated no ven nada.
alter table public.recordatorio_enviado enable row level security;
revoke all on table public.recordatorio_enviado from public, anon, authenticated, signup_service;
grant select, insert, delete on table public.recordatorio_enviado to service_role;

notify pgrst, 'reload schema';
commit;
