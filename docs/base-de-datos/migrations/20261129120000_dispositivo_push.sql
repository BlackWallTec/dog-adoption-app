-- HU07 · Notificaciones push de solicitudes de adopción.
-- Tokens de FCM de los dispositivos de cada Cliente. Sólo la API (service_role) toca la tabla.
--
-- token_fcm es UNIQUE: un token pertenece a un solo cliente. La API hace upsert por token,
-- así que si un teléfono cambia de cuenta (o el logout no llegó), el token se reasigna.
-- Un cliente con varios teléfonos tiene una fila por teléfono.
--
-- Revertir (sólo si hace falta):  drop table if exists public.dispositivo;

begin;

create table if not exists public.dispositivo (
  id_dispositivo uuid primary key default gen_random_uuid(),
  id_cliente     uuid not null
                 references public.cliente (id_usuario) on delete cascade,
  token_fcm      text not null unique
                 constraint dispositivo_token_fcm_largo
                 check (char_length(token_fcm) between 1 and 1024),
  fecha_registro timestamptz not null default now()
);

comment on table public.dispositivo is
  'Tokens FCM de los dispositivos de cada cliente. Sólo la API (service_role) los lee o escribe.';
comment on column public.dispositivo.token_fcm is
  'Token de FCM. Único: si ya existía con otro cliente, la API lo reasigna (upsert).';

create index if not exists dispositivo_id_cliente_idx
  on public.dispositivo (id_cliente);

-- RLS activo y sin políticas: anon y authenticated no ven nada.
alter table public.dispositivo enable row level security;
revoke all on table public.dispositivo from public, anon, authenticated, signup_service;
grant select, insert, update, delete on table public.dispositivo to service_role;

notify pgrst, 'reload schema';
commit;
