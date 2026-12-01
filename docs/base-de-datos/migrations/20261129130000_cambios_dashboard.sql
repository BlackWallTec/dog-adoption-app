-- ==========================================================
-- 20261129130000_cambios_dashboard.sql
--
-- Cambios que se hicieron A MANO en el Dashboard de Supabase entre el
-- 2026-11-19 y el 2026-11-30 y que no estaban en ninguna migración.
--
-- YA ESTÁN APLICADOS EN PRODUCCIÓN (Prueba BD2). Esta migración se
-- registra como "applied" con `migration repair`; NO se ejecuta en
-- producción. Sirve para que una base nueva creada desde las migraciones
-- quede igual que producción.
--
-- Va ANTES de 20261129140000_correo_movil.sql porque ese archivo
-- necesita la tabla correo_movil_desafio.
--
-- Contenido tomado de pg_dump de producción del 2026-11-30.
-- ==========================================================

set check_function_bodies = false;

-- ----------------------------------------------------------
-- 1) Catálogo de cuidados especiales -> columna de texto en perro
-- ----------------------------------------------------------
drop table if exists public.perro_tiene_cuidado_especial;
drop table if exists public.cuidado_especial;

alter table public.perro
  add column if not exists cuidado_especial text;

-- ----------------------------------------------------------
-- 2) Políticas de prueba de la HU44 eliminadas
-- ----------------------------------------------------------
drop policy if exists "HU44_lectura_donativos_prueba" on public.donativo;
drop policy if exists "HU44_lectura_usuarios_prueba" on public.usuario;

-- ----------------------------------------------------------
-- 3) Correo móvil: columna de versión en usuario
--    (versión anterior del flujo; ver nota al final)
-- ----------------------------------------------------------
alter table public.usuario
  add column if not exists correo_version_movil integer default 0 not null;
alter table public.usuario
  add constraint usuario_correo_version_movil_check check ((correo_version_movil >= 0));

-- ----------------------------------------------------------
-- 4) Tablas del correo móvil
-- ----------------------------------------------------------
-- correo_movil_desafio
CREATE TABLE public.correo_movil_desafio (
    id_usuario uuid NOT NULL,
    tipo text NOT NULL,
    codigo_hash text NOT NULL,
    enviado_en timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    vence_en timestamp with time zone NOT NULL,
    intentos smallint DEFAULT 0 NOT NULL,
    CONSTRAINT correo_movil_desafio_codigo_hash_check CHECK ((codigo_hash ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT correo_movil_desafio_intentos_check CHECK (((intentos >= 0) AND (intentos <= 5))),
    CONSTRAINT correo_movil_desafio_tipo_check CHECK ((tipo = ANY (ARRAY['confirmar'::text, 'recuperar'::text])))
);

-- correo_movil_estado
CREATE TABLE public.correo_movil_estado (
    id_usuario uuid NOT NULL,
    version integer DEFAULT 0 NOT NULL,
    confirmar_hash text,
    confirmar_enviado_en timestamp with time zone,
    confirmar_vence_en timestamp with time zone,
    confirmar_intentos smallint DEFAULT 0 NOT NULL,
    recuperar_hash text,
    recuperar_enviado_en timestamp with time zone,
    recuperar_vence_en timestamp with time zone,
    recuperar_intentos smallint DEFAULT 0 NOT NULL,
    CONSTRAINT correo_movil_estado_confirmar_intentos_check CHECK (((confirmar_intentos >= 0) AND (confirmar_intentos <= 5))),
    CONSTRAINT correo_movil_estado_recuperar_intentos_check CHECK (((recuperar_intentos >= 0) AND (recuperar_intentos <= 5))),
    CONSTRAINT correo_movil_estado_version_check CHECK ((version >= 0))
);

-- ----------------------------------------------------------
-- 5) Comentarios
-- ----------------------------------------------------------
-- TABLE correo_movil_estado
COMMENT ON TABLE public.correo_movil_estado IS 'Estado privado de los códigos de confirmación y recuperación de Clientes. Sólo service_role.';

-- ----------------------------------------------------------
-- 6) Llaves primarias
-- ----------------------------------------------------------
-- correo_movil_desafio correo_movil_desafio_pkey
ALTER TABLE ONLY public.correo_movil_desafio
    ADD CONSTRAINT correo_movil_desafio_pkey PRIMARY KEY (id_usuario, tipo);

-- correo_movil_estado correo_movil_estado_pkey
ALTER TABLE ONLY public.correo_movil_estado
    ADD CONSTRAINT correo_movil_estado_pkey PRIMARY KEY (id_usuario);

-- ----------------------------------------------------------
-- 7) Llaves foráneas
-- ----------------------------------------------------------
-- correo_movil_desafio correo_movil_desafio_id_usuario_fkey
ALTER TABLE ONLY public.correo_movil_desafio
    ADD CONSTRAINT correo_movil_desafio_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuario(id_usuario) ON DELETE CASCADE;

-- correo_movil_estado correo_movil_estado_id_usuario_fkey
ALTER TABLE ONLY public.correo_movil_estado
    ADD CONSTRAINT correo_movil_estado_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuario(id_usuario) ON DELETE CASCADE;

-- ----------------------------------------------------------
-- 8) RLS (sin políticas: solo funciones / service_role)
-- ----------------------------------------------------------
-- correo_movil_desafio
ALTER TABLE public.correo_movil_desafio ENABLE ROW LEVEL SECURITY;

-- correo_movil_estado
ALTER TABLE public.correo_movil_estado ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------
-- 9) Funciones del correo móvil (versión anterior) e insert_full_dog actualizada
-- ----------------------------------------------------------
-- confirmar_codigo_correo(uuid, text)
CREATE FUNCTION public.confirmar_codigo_correo(p_id uuid, p_hash text) RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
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
$$;

-- consumir_codigo_correo_movil(uuid, text, text, text)
CREATE FUNCTION public.consumir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text, p_contrasena_hash text DEFAULT NULL::text) RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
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
$_$;

-- emitir_codigo_correo(uuid, text, text)
CREATE FUNCTION public.emitir_codigo_correo(p_id uuid, p_tipo text, p_hash text) RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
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
$_$;

-- emitir_codigo_correo_movil(uuid, text, text)
CREATE FUNCTION public.emitir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text) RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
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
$_$;

-- estado_correo_movil(uuid)
CREATE FUNCTION public.estado_correo_movil(p_id_usuario uuid) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'confirmado', coalesce(
      (select u.correo_pendiente_desde is null from public.usuario u
       where u.id_usuario = p_id_usuario), false),
    'version', coalesce(
      (select e.version from public.correo_movil_estado e
       where e.id_usuario = p_id_usuario), 0)
  );
$$;

-- insert_full_dog(jsonb)
CREATE OR REPLACE FUNCTION public.insert_full_dog(payload jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$DECLARE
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

  -- 2. Inserción en la tabla "multimedia"
  IF payload ? 'multimedia' THEN
    FOR v_multimedia IN 
      SELECT * FROM jsonb_to_recordset(payload->'multimedia') 
      AS x(url TEXT, tipo TEXT, fecha_subida TEXT)
    LOOP
      INSERT INTO multimedia (id_perro, url, tipo, fecha_subida)
      VALUES (
        v_id_perro, 
        v_multimedia.url, 
        v_multimedia.tipo, 
        CASE 
          WHEN v_multimedia.fecha_subida IS NOT NULL AND v_multimedia.fecha_subida != '' 
          THEN v_multimedia.fecha_subida::TIMESTAMP 
          ELSE NOW()::TIMESTAMP 
        END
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
END;$$;

-- restablecer_contrasena_correo(uuid, text, text)
CREATE FUNCTION public.restablecer_contrasena_correo(p_id uuid, p_hash text, p_contrasena text) RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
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
$$;

-- ----------------------------------------------------------
-- 10) Permisos
-- ----------------------------------------------------------
-- FUNCTION confirmar_codigo_correo(p_id uuid, p_hash text)
REVOKE ALL ON FUNCTION public.confirmar_codigo_correo(p_id uuid, p_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.confirmar_codigo_correo(p_id uuid, p_hash text) TO service_role;

-- FUNCTION consumir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text, p_contrasena_hash text)
REVOKE ALL ON FUNCTION public.consumir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text, p_contrasena_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.consumir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text, p_contrasena_hash text) TO service_role;

-- FUNCTION emitir_codigo_correo(p_id uuid, p_tipo text, p_hash text)
REVOKE ALL ON FUNCTION public.emitir_codigo_correo(p_id uuid, p_tipo text, p_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.emitir_codigo_correo(p_id uuid, p_tipo text, p_hash text) TO service_role;

-- FUNCTION emitir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text)
REVOKE ALL ON FUNCTION public.emitir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.emitir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text) TO service_role;

-- FUNCTION estado_correo_movil(p_id_usuario uuid)
REVOKE ALL ON FUNCTION public.estado_correo_movil(p_id_usuario uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.estado_correo_movil(p_id_usuario uuid) TO service_role;

-- FUNCTION restablecer_contrasena_correo(p_id uuid, p_hash text, p_contrasena text)
REVOKE ALL ON FUNCTION public.restablecer_contrasena_correo(p_id uuid, p_hash text, p_contrasena text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.restablecer_contrasena_correo(p_id uuid, p_hash text, p_contrasena text) TO service_role;

-- TABLE correo_movil_desafio
GRANT ALL ON TABLE public.correo_movil_desafio TO service_role;

-- TABLE correo_movil_estado
GRANT ALL ON TABLE public.correo_movil_estado TO service_role;

-- COLUMN usuario.correo_version_movil
GRANT SELECT(correo_version_movil),UPDATE(correo_version_movil) ON TABLE public.usuario TO service_role;

-- Supabase da por defecto permisos a anon y authenticated en objetos
-- nuevos; en producción estos objetos no los tienen.
revoke all on table public.correo_movil_desafio from anon, authenticated;
revoke all on table public.correo_movil_estado  from anon, authenticated;
revoke all on function public.confirmar_codigo_correo(p_id uuid, p_hash text) from anon, authenticated;
revoke all on function public.consumir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text, p_contrasena_hash text) from anon, authenticated;
revoke all on function public.emitir_codigo_correo(p_id uuid, p_tipo text, p_hash text) from anon, authenticated;
revoke all on function public.emitir_codigo_correo_movil(p_id_usuario uuid, p_tipo text, p_codigo_hash text) from anon, authenticated;
revoke all on function public.estado_correo_movil(p_id_usuario uuid) from anon, authenticated;
revoke all on function public.restablecer_contrasena_correo(p_id uuid, p_hash text, p_contrasena text) from anon, authenticated;

-- ----------------------------------------------------------
-- 11) Storage: el bucket "documento" pasó a privado, límite 20 MB
-- ----------------------------------------------------------
update storage.buckets
   set public = false,
       file_size_limit = 20971520
 where id = 'documento';

-- ----------------------------------------------------------
-- Nota: correo_movil_estado, usuario.correo_version_movil y las funciones
-- confirmar_codigo_correo, consumir_codigo_correo_movil, emitir_codigo_correo,
-- emitir_codigo_correo_movil, estado_correo_movil y restablecer_contrasena_correo
-- son de una versión anterior del flujo de correo móvil. Según
-- 20261129140000_correo_movil.sql, ya no se usan y se pueden eliminar en
-- una migración futura.
-- ----------------------------------------------------------
