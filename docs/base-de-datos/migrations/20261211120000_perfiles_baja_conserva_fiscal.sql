begin;

create or replace function public.eliminar_cuenta(p_actor uuid, p_objetivo uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  v_rol_actor text;
  v_rol_objetivo text;
  v_conserva_fiscal boolean;
begin
  select rol into v_rol_actor from public.usuario where id_usuario = p_actor;
  select rol into v_rol_objetivo from public.usuario where id_usuario = p_objetivo for update;

  if v_rol_objetivo is null then return 'no_existe'; end if;

  if not ((p_actor = p_objetivo and v_rol_actor = 'Cliente')
      or (p_actor <> p_objetivo and v_rol_actor = 'Root' and v_rol_objetivo = 'Administrador')) then
    return 'prohibido';
  end if;

  -- Solicitudes de CFDI sin nada emitido: no hay registro fiscal que conservar.
  delete from public.solicitud_cfdi c
  using public.donativo d
  where c.id_donativo = d.id_donativo
    and d.id_usuario = p_objetivo
    and c.cfdi_uuid is null
    and c.pdf_storage_path is null
    and c.xml_storage_path is null;

  -- Lo que queda en solicitud_cfdi de esta persona ya tiene CFDI emitido.
  select exists (
    select 1 from public.solicitud_cfdi c
    join public.donativo d on d.id_donativo = c.id_donativo
    where d.id_usuario = p_objetivo
  ) into v_conserva_fiscal;

  -- Cada aviso es una fila propia de `mensaje`; al borrarla se va su `notifica`.
  delete from public.mensaje
  where id_mensaje in (select id_mensaje from public.notifica where id_cliente = p_objetivo);

  if not v_conserva_fiscal then
    delete from public.datos_confidenciales where id_usuario = p_objetivo;
    delete from public.usuario where id_usuario = p_objetivo;
    return 'ok';
  end if;

  -- Con CFDI emitido: se vacía lo personal y la fila de usuario queda anonimizada.
  delete from public.solicitud_adopcion where id_usuario = p_objetivo;
  delete from public.documento where id_usuario = p_objetivo;
  delete from public.se_inscribe where id_usuario = p_objetivo;
  delete from public.direcciones_fisicas where id_usuario = p_objetivo;
  delete from public.dispositivo where id_cliente = p_objetivo;
  delete from public.perfiles_consentimiento where id_usuario = p_objetivo;
  delete from public.correo_movil_desafio where id_usuario = p_objetivo;
  delete from public.correo_movil_estado where id_usuario = p_objetivo;

  delete from public.donativo d
  where d.id_usuario = p_objetivo
    and not exists (select 1 from public.solicitud_cfdi c where c.id_donativo = d.id_donativo);
  update public.donativo set descripcion = null where id_usuario = p_objetivo;

  update public.datos_confidenciales
  set correo = 'eliminada-' || p_objetivo::text || '@eliminada.invalid',
      correo_facturacion = null,
      telefono = null,
      constancia_url = null
  where id_usuario = p_objetivo;

  update public.usuario
  set nombre = 'Cuenta',
      apellidos = 'eliminada',
      contrasena = '!',            -- no es un hash bcrypt válido: no se puede iniciar sesión
      fecha_nacimiento = null,
      correo_pendiente_desde = null
  where id_usuario = p_objetivo;

  return 'ok';
end;
$$;

grant update (nombre, apellidos, contrasena, fecha_nacimiento, correo_pendiente_desde)
  on public.usuario to service_role;
grant update (correo, correo_facturacion, telefono, constancia_url)
  on public.datos_confidenciales to service_role;
grant update (descripcion) on public.donativo to service_role;

revoke all on function public.eliminar_cuenta(uuid, uuid)
  from public, anon, authenticated, signup_service;
grant execute on function public.eliminar_cuenta(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
commit;
