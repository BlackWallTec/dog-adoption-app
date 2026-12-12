-- Donativos · HU43 y HU52, donativos en especie.
-- El admin publica desde la web la lista de lo que necesita el refugio y los datos para
-- coordinar la entrega. El donante los consulta en la app. Sólo la API (service_role) toca las tablas.
--
-- Revertir (sólo si hace falta):
--   drop table if exists public.necesidad_especie;
--   drop table if exists public.contacto_entrega_especie;

begin;

create table if not exists public.necesidad_especie (
  id_necesidad        uuid primary key default gen_random_uuid(),
  nombre              varchar(80) not null
                      constraint necesidad_especie_nombre_largo
                      check (char_length(btrim(nombre)) between 2 and 80),
  descripcion         varchar(300),
  categoria           varchar(20) not null default 'Otro'
                      constraint necesidad_especie_categoria_valida
                      check (categoria in ('Alimento', 'Limpieza', 'Medicamento', 'Cobijas', 'Material', 'Otro')),
  fecha_registro      timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

comment on table public.necesidad_especie is
  'Artículos que el refugio necesita (HU52 los publica el admin, HU43 los consulta el donante). Sólo la API (service_role) la lee o escribe.';

create index if not exists necesidad_especie_fecha_registro_idx
  on public.necesidad_especie (fecha_registro);

-- Una sola fila (id = 1) con los datos para coordinar la entrega
create table if not exists public.contacto_entrega_especie (
  id                  smallint primary key default 1
                      constraint contacto_entrega_especie_una_fila check (id = 1),
  telefono            varchar(15),
  whatsapp            varchar(15),
  direccion           varchar(300),
  fecha_actualizacion timestamptz not null default now()
);

comment on table public.contacto_entrega_especie is
  'Teléfono, WhatsApp y dirección para entregar donativos en especie. Una sola fila (id = 1). Sólo la API (service_role) la lee o escribe.';

insert into public.contacto_entrega_especie (id) values (1) on conflict (id) do nothing;

-- RLS activo y sin políticas: anon y authenticated no ven nada.
alter table public.necesidad_especie enable row level security;
alter table public.contacto_entrega_especie enable row level security;
revoke all on table public.necesidad_especie from public, anon, authenticated, signup_service;
revoke all on table public.contacto_entrega_especie from public, anon, authenticated, signup_service;
grant select, insert, update, delete on table public.necesidad_especie to service_role;
grant select, insert, update on table public.contacto_entrega_especie to service_role;

notify pgrst, 'reload schema';
commit;
