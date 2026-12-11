-- ============================================================================
-- Migración: Soporte de trazabilidad de bytes para Cloudflare R2
-- Descripción:
--   1. Añade la columna `tamano_bytes` (int8 / BIGINT) a `public.multimedia`.
--   2. Crea `public.multimedia_bytes_total()` para el control de cuota (9.5 GiB).
--   3. Actualiza `public.insert_full_dog(jsonb)` para guardar `tamano_bytes`.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Cambio en tabla `multimedia`: atributo de peso real en bytes (`int8`)
-- ----------------------------------------------------------------------------
ALTER TABLE public.multimedia
  ADD COLUMN IF NOT EXISTS tamano_bytes BIGINT;

COMMENT ON COLUMN public.multimedia.tamano_bytes IS
  'Tamaño real del objeto en bytes (int8) verificado vía HeadObject en Cloudflare R2.';

-- ----------------------------------------------------------------------------
-- 2. Función RPC de cuota total (usada por el candado 507 de 9.5 GiB y widget)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.multimedia_bytes_total()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.multimedia WHERE tamano_bytes IS NULL) THEN NULL
    ELSE COALESCE(SUM(tamano_bytes), 0)::BIGINT
  END
  FROM public.multimedia;
$$;

-- ----------------------------------------------------------------------------
-- 3. Cambio en RPC `insert_full_dog`: persistir `tamano_bytes` por cada archivo
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.insert_full_dog(payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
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
$$;

COMMIT;