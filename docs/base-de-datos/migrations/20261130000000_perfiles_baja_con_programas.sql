begin;

-- Los programas sobreviven a la baja: quedan sin responsable.
alter table public.programa alter column id_admin drop not null;

alter table public.programa drop constraint programa_id_admin_fkey;

alter table public.programa
  add constraint programa_id_admin_fkey
  foreign key (id_admin) references public.admin (id_usuario) on delete set null;

-- Misma función, sin el rechazo por programas.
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