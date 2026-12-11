-- ==========================================================
-- 02_funciones_triggers.sql  ·  Proyecto: Prueba BD2
-- Generado: 2026-12-11
-- ==========================================================

-- ---------- 1) Extensiones instaladas ----------
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_stat_statements with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists supabase_vault with schema vault;
create extension if not exists "uuid-ossp" with schema extensions;

-- ---------- 2) Triggers fuera de public ----------

-- ---------- 3) Resumen de funciones ----------
-- confirmar_codigo_correo(p_id uuid, p_hash text) -> text
-- confirmar_correo_cliente(p_id uuid) -> boolean
-- confirmar_correo_con_codigo(p_id uuid, p_hash text) -> boolean  [SECURITY DEFINER]
-- consumir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text, p_contrasena_hash text) -> text
-- contar_inscritos(p_id_programa uuid) -> integer  [SECURITY DEFINER]
-- donativos_registrar_monetario(p_id_usuario uuid, p_monto numeric, p_referencia character varying, p_comprobante bytea) -> TABLE(id_donativo uuid, estado character varying)
-- eliminar_cuenta(p_actor uuid, p_objetivo uuid) -> text
-- eliminar_cuentas_pendientes_72h() -> procedure
-- emitir_codigo_correo(p_id uuid, p_tipo text, p_hash text) -> text
-- emitir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text) -> text
-- emitir_desafio_correo(p_id uuid, p_tipo text, p_hash text) -> text  [SECURITY DEFINER]
-- estado_correo_movil(p_id_usuario uuid) -> jsonb
-- inscribir_en_programa(p_id_programa uuid, p_id_usuario uuid) -> jsonb
-- insert_full_dog(payload jsonb) -> jsonb
-- insert_perros_lote(payload jsonb) -> jsonb
-- limpiar_datos_prueba() -> text  [SECURITY DEFINER]
-- multimedia_bytes_total() -> bigint  [SECURITY DEFINER]
-- perfiles_registrar_cliente(p_nombre text, p_apellidos text, p_correo text, p_hash text, p_telefono text, p_fecha_nacimiento date, p_calle text, p_numero_exterior integer, p_codigo_postal text, p_privacidad boolean) -> uuid
-- restablecer_contrasena_cliente(p_id uuid, p_hash_codigo text, p_hash_contrasena text) -> boolean  [SECURITY DEFINER]
-- restablecer_contrasena_correo(p_id uuid, p_hash text, p_contrasena text) -> text
-- rls_auto_enable() -> event_trigger  [SECURITY DEFINER]
-- solicitudes_documento_es_mio(p_id_documento uuid) -> boolean  [SECURITY DEFINER]
-- solicitudes_es_admin() -> boolean  [SECURITY DEFINER]
-- validar_desafio_correo(p_id uuid, p_tipo text, p_hash text) -> boolean  [SECURITY DEFINER]

-- ---------- 4) Definición de funciones ----------
CREATE OR REPLACE FUNCTION public.confirmar_codigo_correo(p_id uuid, p_hash text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_reto public.correo_movil_desafio%rowtype;
  v_rol text;
  v_pendiente timestamptz;
begin
  select rol, correo_pendiente_desde into v_rol, v_pendiente
  from public.usuario where id_usuario = p_id for update;
  if not found or v_rol <> 'Cliente' or v_pendiente is null
    or v_pendiente <= statement_timestamp() - interval '72 hours' then
    return 'invalido';
  end if;

  select * into v_reto from public.correo_movil_desafio
  where id_usuario = p_id and tipo = 'confirmar' for update;
  if not found or v_reto.vence_en <= statement_timestamp() or v_reto.intentos >= 5 then
    return 'invalido';
  end if;
  if v_reto.codigo_hash <> p_hash then
    update public.correo_movil_desafio set intentos = intentos + 1
    where id_usuario = p_id and tipo = 'confirmar';
    return 'invalido';
  end if;

  update public.usuario set correo_pendiente_desde = null
  where id_usuario = p_id and rol = 'Cliente'
    and correo_pendiente_desde > statement_timestamp() - interval '72 hours';
  if not found then return 'invalido'; end if;

  delete from public.correo_movil_desafio
  where id_usuario = p_id and tipo = 'confirmar';
  return 'ok';
end;
$function$
;

CREATE OR REPLACE FUNCTION public.confirmar_correo_cliente(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  update public.usuario set correo_pendiente_desde = null
  where id_usuario = p_id and rol = 'Cliente'
    and (correo_pendiente_desde is null
      or correo_pendiente_desde > statement_timestamp() - interval '72 hours');
  return found;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.confirmar_correo_con_codigo(p_id uuid, p_hash text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.validar_desafio_correo(p_id, 'confirmar', p_hash) then return false; end if;
  -- Reutiliza la regla existente de las 72 horas; si falla, el código no se consume.
  if not public.confirmar_correo_cliente(p_id) then return false; end if;
  delete from public.correo_movil_desafio where id_usuario = p_id and tipo = 'confirmar';
  return true;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.consumir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text, p_contrasena_hash text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_pendiente timestamptz;
  v_ahora timestamptz := statement_timestamp();
  v_hash text;
  v_vence timestamptz;
  v_intentos smallint;
begin
  if p_tipo is null or p_tipo not in ('confirmar', 'recuperar')
    or p_codigo_hash is null or p_codigo_hash !~ '^[0-9a-f]{64}$' then
    return 'invalid';
  end if;

  -- El mismo bloqueo que toma la limpieza de 72 horas: confirmar y borrar no compiten.
  select u.correo_pendiente_desde into v_pendiente
  from public.usuario u
  where u.id_usuario = p_id_usuario and u.rol = 'Cliente'
  for update;
  if not found then return 'invalid'; end if;

  if p_tipo = 'confirmar'
    and (v_pendiente is null or v_pendiente <= v_ahora - interval '72 hours') then
    return 'invalid';
  end if;
  if p_tipo = 'recuperar' and (v_pendiente is not null or p_contrasena_hash is null) then
    return 'invalid';
  end if;

  select
    case when p_tipo = 'confirmar' then e.confirmar_hash else e.recuperar_hash end,
    case when p_tipo = 'confirmar' then e.confirmar_vence_en else e.recuperar_vence_en end,
    case when p_tipo = 'confirmar' then e.confirmar_intentos else e.recuperar_intentos end
  into v_hash, v_vence, v_intentos
  from public.correo_movil_estado e
  where e.id_usuario = p_id_usuario
  for update;
  if not found or v_hash is null or v_vence <= v_ahora or v_intentos >= 5 then
    return 'invalid';
  end if;

  if v_hash <> p_codigo_hash then
    if p_tipo = 'confirmar' then
      update public.correo_movil_estado set confirmar_intentos = confirmar_intentos + 1
      where id_usuario = p_id_usuario;
    else
      update public.correo_movil_estado set recuperar_intentos = recuperar_intentos + 1
      where id_usuario = p_id_usuario;
    end if;
    return 'invalid';
  end if;

  if p_tipo = 'confirmar' then
    update public.usuario set correo_pendiente_desde = null where id_usuario = p_id_usuario;
    update public.correo_movil_estado
    set confirmar_hash = null, confirmar_enviado_en = null,
        confirmar_vence_en = null, confirmar_intentos = 0
    where id_usuario = p_id_usuario;
  else
    update public.usuario set contrasena = p_contrasena_hash where id_usuario = p_id_usuario;
    update public.correo_movil_estado
    set version = version + 1, recuperar_hash = null, recuperar_enviado_en = null,
        recuperar_vence_en = null, recuperar_intentos = 0
    where id_usuario = p_id_usuario;
  end if;
  return 'ok';
end;
$function$
;

CREATE OR REPLACE FUNCTION public.contar_inscritos(p_id_programa uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT count(*)::integer
  FROM public.se_inscribe
  WHERE id_programa = p_id_programa
    AND trim(estado) = 'Aceptado';
$function$
;

CREATE OR REPLACE FUNCTION public.donativos_registrar_monetario(p_id_usuario uuid, p_monto numeric, p_referencia character varying, p_comprobante bytea)
 RETURNS TABLE(id_donativo uuid, estado character varying)
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  insert into public.donativo (id_usuario, tipo, monto, descripcion, comprobante)
  values (p_id_usuario, 'Monetario', p_monto, p_referencia, p_comprobante)
  returning id_donativo, estado;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_cuenta(p_actor uuid, p_objetivo uuid)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE PROCEDURE public.eliminar_cuentas_pendientes_72h()
 LANGUAGE plpgsql
 SET search_path TO ''
AS $procedure$
declare cuenta record;
begin
  for cuenta in
    select id_usuario from public.usuario
    where rol = 'Cliente'
      and correo_pendiente_desde <= statement_timestamp() - interval '72 hours'
    order by correo_pendiente_desde, id_usuario
    limit 500 for update skip locked
  loop
    delete from public.datos_confidenciales where id_usuario = cuenta.id_usuario;
    delete from public.usuario where id_usuario = cuenta.id_usuario;
  end loop;
end;
$procedure$
;

CREATE OR REPLACE FUNCTION public.emitir_codigo_correo(p_id uuid, p_tipo text, p_hash text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_rol text;
  v_pendiente timestamptz;
  v_ultimo timestamptz;
  v_vence timestamptz;
begin
  if p_tipo not in ('confirmar', 'recuperar') or p_hash !~ '^[0-9a-f]{64}$' then
    return 'invalido';
  end if;

  select rol, correo_pendiente_desde
    into v_rol, v_pendiente
  from public.usuario
  where id_usuario = p_id
  for update;

  if not found or v_rol <> 'Cliente' then return 'invalido'; end if;
  if p_tipo = 'confirmar' then
    if v_pendiente is null
      or v_pendiente <= statement_timestamp() - interval '72 hours' then
      return 'invalido';
    end if;
    v_vence := v_pendiente + interval '72 hours';
  else
    if v_pendiente is not null then return 'invalido'; end if;
    v_vence := statement_timestamp() + interval '15 minutes';
  end if;

  select enviado_en into v_ultimo
  from public.correo_movil_desafio
  where id_usuario = p_id and tipo = p_tipo
  for update;
  if found and v_ultimo > statement_timestamp() - interval '1 minute' then
    return 'espera';
  end if;

  insert into public.correo_movil_desafio
    (id_usuario, tipo, codigo_hash, enviado_en, vence_en, intentos)
  values (p_id, p_tipo, p_hash, statement_timestamp(), v_vence, 0)
  on conflict (id_usuario, tipo) do update set
    codigo_hash = excluded.codigo_hash,
    enviado_en = excluded.enviado_en,
    vence_en = excluded.vence_en,
    intentos = 0;
  return 'creado';
end;
$function$
;

CREATE OR REPLACE FUNCTION public.emitir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_pendiente timestamptz;
  v_ahora timestamptz := statement_timestamp();
  v_enviado timestamptz;
  v_vence timestamptz;
begin
  if p_tipo is null or p_tipo not in ('confirmar', 'recuperar')
    or p_codigo_hash is null or p_codigo_hash !~ '^[0-9a-f]{64}$' then
    return 'invalid_request';
  end if;

  select u.correo_pendiente_desde into v_pendiente
  from public.usuario u
  where u.id_usuario = p_id_usuario and u.rol = 'Cliente'
  for update;
  if not found then return 'not_eligible'; end if;

  if p_tipo = 'confirmar' then
    if v_pendiente is null then return 'not_eligible'; end if;
    -- Reenviar nunca prolonga el plazo original del registro.
    v_vence := v_pendiente + interval '72 hours';
    if v_vence <= v_ahora then return 'expired'; end if;
  else
    if v_pendiente is not null then return 'not_eligible'; end if;
    v_vence := v_ahora + interval '15 minutes';
  end if;

  insert into public.correo_movil_estado (id_usuario) values (p_id_usuario)
  on conflict (id_usuario) do nothing;

  select case when p_tipo = 'confirmar' then e.confirmar_enviado_en else e.recuperar_enviado_en end
  into v_enviado
  from public.correo_movil_estado e
  where e.id_usuario = p_id_usuario
  for update;
  if v_enviado > v_ahora - interval '1 minute' then return 'rate_limited'; end if;

  if p_tipo = 'confirmar' then
    update public.correo_movil_estado
    set confirmar_hash = p_codigo_hash, confirmar_enviado_en = v_ahora,
        confirmar_vence_en = v_vence, confirmar_intentos = 0
    where id_usuario = p_id_usuario;
  else
    update public.correo_movil_estado
    set recuperar_hash = p_codigo_hash, recuperar_enviado_en = v_ahora,
        recuperar_vence_en = v_vence, recuperar_intentos = 0
    where id_usuario = p_id_usuario;
  end if;
  return 'sent';
end;
$function$
;

CREATE OR REPLACE FUNCTION public.emitir_desafio_correo(p_id uuid, p_tipo text, p_hash text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.estado_correo_movil(p_id_usuario uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'confirmado', coalesce(
      (select u.correo_pendiente_desde is null from public.usuario u
       where u.id_usuario = p_id_usuario), false),
    'version', coalesce(
      (select e.version from public.correo_movil_estado e
       where e.id_usuario = p_id_usuario), 0)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.inscribir_en_programa(p_id_programa uuid, p_id_usuario uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_programa  record;
  v_inscritos integer;
  v_fila      record;
  -- Las fechas de la BD están en hora de México y sin zona
  v_ahora     timestamp := (now() at time zone 'America/Mexico_City');
begin
  -- 1. Bloquear el programa (las demás inscripciones a ESTE programa esperan)
  select id_programa, cupo_maximo, estado_del_programa, fecha_inicio
    into v_programa
    from programa
   where id_programa = p_id_programa
   for update;

  if not found then
    return jsonb_build_object('codigo', 'PROGRAMA_NO_ENCONTRADO');
  end if;

  -- 2. Programa disponible (estado nulo o sin fecha de inicio = no disponible)
  if coalesce(lower(trim(v_programa.estado_del_programa)), '') <> 'disponible'
     or v_programa.fecha_inicio is null then
    return jsonb_build_object('codigo', 'PROGRAMA_NO_DISPONIBLE');
  end if;

  -- 3. Programa no iniciado
  if v_programa.fecha_inicio <= v_ahora then
    return jsonb_build_object('codigo', 'PROGRAMA_INICIADO');
  end if;

  -- 4. Usuario no inscrito (solo cuenta si su inscripción está aceptada)
  if exists (
    select 1
      from se_inscribe
     where id_programa = p_id_programa
       and id_usuario  = p_id_usuario
       and trim(estado) = 'Aceptado'
  ) then
    return jsonb_build_object('codigo', 'YA_INSCRITO');
  end if;

  -- 5. Cupo (null = sin límite)
  if v_programa.cupo_maximo is not null then
    select count(*)
      into v_inscritos
      from se_inscribe
     where id_programa = p_id_programa
       and trim(estado) = 'Aceptado';

    if v_inscritos >= v_programa.cupo_maximo then
      return jsonb_build_object('codigo', 'SIN_CUPO');
    end if;
  end if;

  -- 6. Inscribir (si ya existía una fila cancelada, se reactiva)
  insert into se_inscribe (id_usuario, id_programa, fecha_inscripcion, estado)
  values (p_id_usuario, p_id_programa, v_ahora, 'Aceptado')
  on conflict (id_usuario, id_programa)
  do update set estado            = 'Aceptado',
                fecha_inscripcion = excluded.fecha_inscripcion,
                asistencia        = null
  returning id_programa, fecha_inscripcion, estado into v_fila;

  return jsonb_build_object(
    'codigo', 'OK',
    'id_programa', v_fila.id_programa,
    'fecha_inscripcion', v_fila.fecha_inscripcion,
    'estado', trim(v_fila.estado)
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.insert_full_dog(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_id_perro UUID;
  v_multimedia RECORD;
  v_caracter_id UUID;
  v_respuesta JSONB;
  
  -- Variables de diagnóstico para la excepción
  v_err_message TEXT;
  v_err_detail TEXT;
  v_err_hint TEXT;
  v_err_table TEXT;
  v_err_column TEXT;
  v_err_constraint TEXT;
BEGIN
  -- 1. Inserción en la tabla principal "perro"
  INSERT INTO perro (
    nombre, 
    sexo, 
    edad_aprox, 
    tamano_medida, 
    descripcion, 
    cuidado_especial,
    esterilizado, 
    vacunado, 
    estado, 
    id_raza, 
    id_tamano
  )
  VALUES (
    payload->>'nombre',
    payload->>'sexo',
    (payload->>'edad_aprox')::INT,
    (payload->>'tamano_medida')::NUMERIC,
    payload->>'descripcion',
    payload->>'cuidado_especial',
    (payload->>'esterilizado')::BOOLEAN,
    (payload->>'vacunado')::BOOLEAN,
    payload->>'estado',
    (payload->>'id_raza')::UUID,
    (payload->>'id_tamano')::UUID
  )
  RETURNING id_perro INTO v_id_perro;

  -- 2. Inserción en la tabla "multimedia" (ACTUALIZADO CON tamano_bytes)
  IF payload ? 'multimedia' THEN
    FOR v_multimedia IN 
      SELECT * FROM jsonb_to_recordset(payload->'multimedia') 
      AS x(url TEXT, tipo TEXT, fecha_subida TEXT, tamano_bytes BIGINT)
    LOOP
      INSERT INTO multimedia (id_perro, url, tipo, fecha_subida, tamano_bytes)
      VALUES (
        v_id_perro, 
        v_multimedia.url, 
        v_multimedia.tipo, 
        CASE 
          WHEN v_multimedia.fecha_subida IS NOT NULL AND v_multimedia.fecha_subida != '' 
          THEN v_multimedia.fecha_subida::TIMESTAMP 
          ELSE NOW()::TIMESTAMP 
        END,
        v_multimedia.tamano_bytes
      );
    END LOOP;
  END IF;

  -- 3. Inserción en la tabla "perro_tiene_caracter"
  IF payload ? 'caracteres' THEN
    FOR v_caracter_id IN 
      SELECT elemento::UUID FROM jsonb_array_elements_text(payload->'caracteres') AS elemento
    LOOP
      INSERT INTO perro_tiene_caracter (id_perro, id_caracter)
      VALUES (v_id_perro, v_caracter_id);
    END LOOP;
  END IF;

  -- 4. Respuesta exitosa
  v_respuesta := jsonb_build_object(
    'id_perro', v_id_perro,
    'nombre', payload->>'nombre',
    'status', 'success'
  );

  RETURN v_respuesta;

EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS 
    v_err_message := MESSAGE_TEXT,
    v_err_detail := PG_EXCEPTION_DETAIL,
    v_err_hint := PG_EXCEPTION_HINT,
    v_err_table := TABLE_NAME,
    v_err_column := COLUMN_NAME,
    v_err_constraint := CONSTRAINT_NAME;

  RAISE EXCEPTION 'DB_ERROR: % | Detalle: % | Tabla: % | Columna: % | Restriccion: %', 
    v_err_message, 
    COALESCE(v_err_detail, 'N/A'), 
    COALESCE(v_err_table, 'N/A'), 
    COALESCE(v_err_column, 'N/A'), 
    COALESCE(v_err_constraint, 'N/A');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.insert_perros_lote(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_perro jsonb;
  v_creados jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(payload) <> 'array' or jsonb_array_length(payload) = 0 then
    raise exception 'LOTE_VACIO: no hay perros para registrar';
  end if;

  for v_perro in select value from jsonb_array_elements(payload) loop
    v_creados := v_creados || jsonb_build_array(public.insert_full_dog(v_perro));
  end loop;

  return v_creados;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.limpiar_datos_prueba()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN

    -- Vaciar las 30 tablas de la base de datos.
    -- El orden permite visualizar las dependencias:
    -- primero las tablas relacionadas y después
    -- las tablas principales y los catálogos.

    TRUNCATE TABLE
        public.notifica,
        public.mensaje,
        public.donativo,
        public.se_inscribe,
        public.programa,
        public.tipo_programa,
        public.periodo_prueba,
        public.seguimiento,
        public.admin_revisa_solicitud_adopcion,
        public.documento_tiene_solicitud_adopcion,
        public.solicitud_adopcion,
        public.documento,
        public.estado_solicitud,
        public.perro_tiene_cuidado_especial,
        public.perro_tiene_caracter,
        public.multimedia,
        public.perro,
        public.cuidado_especial,
        public.caracter,
        public.tamano,
        public.raza,
        public.direcciones_fisicas,
        public.catalogo_de_cps,
        public.datos_confidenciales,
        public.admin,
        public.cliente,
        public.usuario,
        public.rol_tiene_privilegio,
        public.privilegio,
        public.rol
    RESTART IDENTITY;

    RETURN 'OK: todas las tablas fueron limpiadas correctamente.';

END;
$function$
;

CREATE OR REPLACE FUNCTION public.multimedia_bytes_total()
 RETURNS bigint
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- No calcular una suma incompleta si quedan objetos antiguos sin medir.
  IF EXISTS (
    SELECT 1
    FROM public.multimedia
    WHERE tamano_bytes IS NULL
  ) THEN
    RETURN NULL;
  END IF;

  RETURN COALESCE(
    (SELECT SUM(tamano_bytes) FROM public.multimedia),
    0
  )::bigint;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.perfiles_registrar_cliente(p_nombre text, p_apellidos text, p_correo text, p_hash text, p_telefono text, p_fecha_nacimiento date, p_calle text, p_numero_exterior integer, p_codigo_postal text, p_privacidad boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE nuevo_id uuid;
BEGIN
  IF p_privacidad IS DISTINCT FROM true
    OR p_fecha_nacimiento IS NULL
    OR p_fecha_nacimiento > (CURRENT_DATE - interval '18 years')::date
    OR coalesce(p_hash, '') !~ '^[$]2[aby][$][0-9]{2}[$][./A-Za-z0-9]{53}$'
  THEN RAISE EXCEPTION 'Datos de registro inválidos' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.usuario (rol, nombre, apellidos, contrasena, fecha_nacimiento)
  VALUES ('Cliente', p_nombre, p_apellidos, p_hash, p_fecha_nacimiento)
  RETURNING id_usuario INTO nuevo_id;
  INSERT INTO public.cliente (id_usuario) VALUES (nuevo_id);
  INSERT INTO public.datos_confidenciales (id_usuario, correo, telefono, codigo_postal)
  VALUES (nuevo_id, lower(btrim(p_correo)), p_telefono, p_codigo_postal);
  INSERT INTO public.direcciones_fisicas (id_usuario, calle, numero_exterior)
  VALUES (nuevo_id, p_calle, p_numero_exterior);
  INSERT INTO public.perfiles_consentimiento (id_usuario, aviso_version)
  VALUES (nuevo_id, 'registro-web-v1');
  RETURN nuevo_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.restablecer_contrasena_cliente(p_id uuid, p_hash_codigo text, p_hash_contrasena text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.validar_desafio_correo(p_id, 'recuperar', p_hash_codigo) then return false; end if;
  update public.usuario set contrasena = p_hash_contrasena
  where id_usuario = p_id and rol = 'Cliente' and correo_pendiente_desde is null;
  if not found then return false; end if;
  delete from public.correo_movil_desafio where id_usuario = p_id and tipo = 'recuperar';
  return true;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.restablecer_contrasena_correo(p_id uuid, p_hash text, p_contrasena text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_reto public.correo_movil_desafio%rowtype;
  v_rol text;
  v_pendiente timestamptz;
begin
  select rol, correo_pendiente_desde into v_rol, v_pendiente
  from public.usuario where id_usuario = p_id for update;
  if not found or v_rol <> 'Cliente' or v_pendiente is not null then
    return 'invalido';
  end if;

  select * into v_reto from public.correo_movil_desafio
  where id_usuario = p_id and tipo = 'recuperar' for update;
  if not found or v_reto.vence_en <= statement_timestamp() or v_reto.intentos >= 5 then
    return 'invalido';
  end if;
  if v_reto.codigo_hash <> p_hash then
    update public.correo_movil_desafio set intentos = intentos + 1
    where id_usuario = p_id and tipo = 'recuperar';
    return 'invalido';
  end if;

  update public.usuario set
    contrasena = p_contrasena,
    correo_version_movil = correo_version_movil + 1
  where id_usuario = p_id and rol = 'Cliente' and correo_pendiente_desde is null;
  if not found then return 'invalido'; end if;

  delete from public.correo_movil_desafio
  where id_usuario = p_id and tipo = 'recuperar';
  return 'ok';
end;
$function$
;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.solicitudes_documento_es_mio(p_id_documento uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.documento d
    where d.id_documento = p_id_documento
      and d.id_usuario = (select auth.uid())
  );
$function$
;

CREATE OR REPLACE FUNCTION public.solicitudes_es_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.usuario u
    where u.id_usuario = (select auth.uid())
      and u.rol in ('Administrador', 'Root')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.validar_desafio_correo(p_id uuid, p_tipo text, p_hash text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

