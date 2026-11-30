begin;

-- Una sola regla para HU69 y HU69b: el Cliente se borra a sí mismo, Root borra Administradores.
-- Devuelve el resultado como texto para que la API elija el status HTTP.
create or replace function public.eliminar_cuenta(p_actor uuid, p_objetivo uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  v_rol_actor text;
  v_rol_objetivo text;
begin
  select rol into v_rol_actor from public.usuario where id_usuario = p_actor;
  select rol into v_rol_objetivo from public.usuario where id_usuario = p_objetivo for update;

  if v_rol_objetivo is null then return 'no_existe'; end if;

  if not ((p_actor = p_objetivo and v_rol_actor = 'Cliente')
      or (p_actor <> p_objetivo and v_rol_actor = 'Root' and v_rol_objetivo = 'Administrador')) then
    return 'prohibido';
  end if;

  -- programa.id_admin no tiene ON DELETE; esos programas no se pierden.
  if exists (select 1 from public.programa where id_admin = p_objetivo) then
    return 'tiene_programas';
  end if;

  -- solicitud_cfdi.id_donativo es RESTRICT; el historial fiscal no se borra desde perfiles.
  if exists (select 1 from public.solicitud_cfdi c
             join public.donativo d on d.id_donativo = c.id_donativo
             where d.id_usuario = p_objetivo) then
    return 'tiene_cfdi';
  end if;

  -- datos_confidenciales tiene una FK hacia usuario sin ON DELETE CASCADE.
  delete from public.datos_confidenciales where id_usuario = p_objetivo;
  delete from public.usuario where id_usuario = p_objetivo;
  return 'ok';
end;
$$;
revoke all on function public.eliminar_cuenta(uuid, uuid)
  from public, anon, authenticated, signup_service;
grant execute on function public.eliminar_cuenta(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
commit;
