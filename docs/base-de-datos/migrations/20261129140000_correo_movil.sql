-- Correo móvil en Supabase: códigos de confirmación y recuperación.
-- Requiere (ya existentes): usuario.correo_pendiente_desde, public.confirmar_correo_cliente(uuid),
-- public.correo_movil_desafio. Ejecutar como postgres (dueño de las funciones).
--
-- Las funciones son SECURITY DEFINER para que service_role no necesite privilegios
-- directos sobre las tablas. signup_service no recibe ningún permiso nuevo.

begin;

-- Sólo las funciones tocan esta tabla. RLS activo y sin políticas.
alter table public.correo_movil_desafio enable row level security;
revoke all on public.correo_movil_desafio from anon, authenticated;

-- Auxiliar interna: valida el código bajo bloqueo de fila.
--   true si el código es correcto, vigente y con intentos disponibles (NO LO BORRA).
--   false si no existe, venció, agotó intentos o no coincide (en ese caso suma un intento).
create or replace function public.validar_desafio_correo(p_id uuid, p_tipo text, p_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare d public.correo_movil_desafio%rowtype;
begin
  select * into d from public.correo_movil_desafio
  where id_usuario = p_id and tipo = p_tipo for update;
  if not found or d.vence_en <= statement_timestamp() or d.intentos >= 5 then
    return false;
  end if;
  if d.codigo_hash <> p_hash then
    update public.correo_movil_desafio set intentos = intentos + 1
    where id_usuario = p_id and tipo = p_tipo;
    return false;
  end if;
  return true;
end;
$$;
revoke all on function public.validar_desafio_correo(uuid, text, text)
  from public, anon, authenticated, signup_service, service_role;

-- Emite o reemplaza un código. Devuelve 'ok', 'espera' o 'invalido'.
--   confirmar: sólo cuentas pendientes y dentro de las 72 horas del registro (el plazo no se prolonga).
--   recuperar: sólo cuentas ya confirmadas; vence en 15 minutos.
-- El bloqueo de la fila de usuario serializa las emisiones simultáneas de una misma cuenta.
create or replace function public.emitir_desafio_correo(p_id uuid, p_tipo text, p_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_pend timestamptz;
  v_vence timestamptz;
  v_enviado timestamptz;
begin
  if p_tipo not in ('confirmar', 'recuperar') then return 'invalido'; end if;

  select correo_pendiente_desde into v_pend from public.usuario
  where id_usuario = p_id and rol = 'Cliente' for update;
  if not found then return 'invalido'; end if;

  if p_tipo = 'confirmar' then
    if v_pend is null then return 'invalido'; end if;
    v_vence := v_pend + interval '72 hours';
    if v_vence <= statement_timestamp() then return 'invalido'; end if;
  else
    if v_pend is not null then return 'invalido'; end if;
    v_vence := statement_timestamp() + interval '15 minutes';
  end if;

  select enviado_en into v_enviado from public.correo_movil_desafio
  where id_usuario = p_id and tipo = p_tipo;
  if found and v_enviado > statement_timestamp() - interval '1 minute' then
    return 'espera';
  end if;

  insert into public.correo_movil_desafio (id_usuario, tipo, codigo_hash, enviado_en, vence_en, intentos)
  values (p_id, p_tipo, p_hash, statement_timestamp(), v_vence, 0)
  on conflict (id_usuario, tipo) do update
    set codigo_hash = excluded.codigo_hash,
        enviado_en = excluded.enviado_en,
        vence_en = excluded.vence_en,
        intentos = 0;
  return 'ok';
end;
$$;
revoke all on function public.emitir_desafio_correo(uuid, text, text)
  from public, anon, authenticated, signup_service;
grant execute on function public.emitir_desafio_correo(uuid, text, text) to service_role;

-- Confirma el correo con un código válido: quita la marca y consume el código en una transacción.
create or replace function public.confirmar_correo_con_codigo(p_id uuid, p_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.validar_desafio_correo(p_id, 'confirmar', p_hash) then return false; end if;
  -- Reutiliza la regla existente de las 72 horas; si falla, el código no se consume.
  if not public.confirmar_correo_cliente(p_id) then return false; end if;
  delete from public.correo_movil_desafio where id_usuario = p_id and tipo = 'confirmar';
  return true;
end;
$$;
revoke all on function public.confirmar_correo_con_codigo(uuid, text)
  from public, anon, authenticated, signup_service;
grant execute on function public.confirmar_correo_con_codigo(uuid, text) to service_role;

-- Restablece la contraseña con un código válido: cambia el hash y consume el código en una transacción.
-- Si algo falla, nada se aplica y el código sigue vigente.
create or replace function public.restablecer_contrasena_cliente(
  p_id uuid, p_hash_codigo text, p_hash_contrasena text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.validar_desafio_correo(p_id, 'recuperar', p_hash_codigo) then return false; end if;
  update public.usuario set contrasena = p_hash_contrasena
  where id_usuario = p_id and rol = 'Cliente' and correo_pendiente_desde is null;
  if not found then return false; end if;
  delete from public.correo_movil_desafio where id_usuario = p_id and tipo = 'recuperar';
  return true;
end;
$$;
revoke all on function public.restablecer_contrasena_cliente(uuid, text, text)
  from public, anon, authenticated, signup_service;
grant execute on function public.restablecer_contrasena_cliente(uuid, text, text) to service_role;

notify pgrst, 'reload schema';
commit;

-- Opcional, cuando todo funcione en producción: ya no se usan.
--   drop table public.correo_movil_estado;
--   alter table public.usuario drop column correo_version_movil;