-- PostgreSQL 17 / Supabase. Ejecutar una sola vez como postgres, en una transacción.
-- No incluye correos, miembros, destinos, técnicos ni movimientos inventados.
-- Sin BEGIN/COMMIT: permite que Supabase o psql --single-transaction controlen el commit.

-- Fallar cerrado si conviven lecturas del esquema legacy: no alterar objetos ajenos.
DO $preflight$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN ('equipment', 'movements', 'operationOptions', 'operation_options')
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
      AND (pg_catalog.has_table_privilege('anon', c.oid, 'SELECT')
        OR pg_catalog.has_table_privilege('authenticated', c.oid, 'SELECT'))
  ) THEN
    RAISE EXCEPTION 'Hay lecturas legacy concedidas a anon/authenticated; auditar y cerrar antes de migrar.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('material_trim', 'material_normalize', 'material_access_role',
        'material_record', 'material_add_option', 'material_add_equipment',
        'material_snapshot', 'material_history')
  ) THEN
    RAISE EXCEPTION 'Hay funciones material preexistentes; revisar sobrecargas/privilegios antes de migrar.';
  END IF;
END;
$preflight$;

-- Aproxima exactamente el conjunto de espacios ECMAScript; NFD quita U+0300..036F.
CREATE FUNCTION public.material_trim(p_value text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
SET search_path = ''
AS $function$
  SELECT pg_catalog.regexp_replace(p_value,
    U&'^[\0009-\000d\0020\00a0\1680\2000-\200a\2028\2029\202f\205f\3000\feff]+|[\0009-\000d\0020\00a0\1680\2000-\200a\2028\2029\202f\205f\3000\feff]+$', '', 'g');
$function$;

CREATE FUNCTION public.material_normalize(p_value text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
SET search_path = ''
AS $function$
  SELECT pg_catalog.upper(pg_catalog.regexp_replace(pg_catalog.normalize(p_value, 'NFD'),
    U&'[\0300-\036f\0009-\000d\0020\00a0\1680\2000-\200a\2028\2029\202f\205f\3000\feff]', '', 'g'));
$function$;

CREATE TABLE public.material_access (
  email text PRIMARY KEY,
  role text NOT NULL CHECK (role IN ('admin', 'operator', 'viewer')),
  active boolean NOT NULL DEFAULT true,
  CONSTRAINT material_access_email_normalized CHECK (
    email = pg_catalog.lower(public.material_trim(email))
    AND pg_catalog.char_length(email) BETWEEN 3 AND 320
    AND email ~ '^[^[:space:]@]+@[^[:space:]@]+$'
  )
);
ALTER TABLE public.material_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_access FORCE ROW LEVEL SECURITY;
-- Intencionadamente SIN políticas: tampoco admin de la aplicación puede leer la lista.

CREATE TABLE public.material_equipment (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY CHECK (id > 0),
  code varchar(40) NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9][A-Z0-9-]{0,39}$'),
  name varchar(250) NOT NULL CHECK (name = public.material_trim(name) AND pg_catalog.char_length(name) >= 2),
  "normalizedName" varchar(250) GENERATED ALWAYS AS (public.material_normalize(name)) STORED NOT NULL UNIQUE
    CHECK (pg_catalog.char_length("normalizedName") > 0),
  category varchar(120) NOT NULL CHECK (category = public.material_trim(category) AND pg_catalog.char_length(category) >= 2),
  state text NOT NULL DEFAULT 'unknown' CHECK (state IN ('unknown', 'warehouse', 'outside')),
  "departureMs" bigint CHECK ("departureMs" BETWEEN 0 AND 9007199254740991),
  destination varchar(200),
  technician varchar(200),
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  "createdMs" bigint NOT NULL DEFAULT (pg_catalog.floor(pg_catalog.date_part('epoch', pg_catalog.clock_timestamp()) * 1000)::bigint)
    CHECK ("createdMs" BETWEEN 0 AND 9007199254740991),
  CONSTRAINT material_equipment_state_fields CHECK (
    (state = 'outside' AND "departureMs" IS NOT NULL
      AND destination IS NOT NULL AND technician IS NOT NULL
      AND pg_catalog.char_length(public.material_trim(destination)) BETWEEN 2 AND 200
      AND pg_catalog.char_length(public.material_trim(technician)) BETWEEN 2 AND 200)
    OR (state IN ('unknown', 'warehouse') AND "departureMs" IS NULL
      AND destination IS NULL AND technician IS NULL)
  ),
  CONSTRAINT material_equipment_state_version CHECK (
    (state = 'unknown' AND version = 0) OR (state <> 'unknown' AND version > 0)
  )
);

CREATE TABLE public.material_options (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY CHECK (id > 0),
  kind text NOT NULL CHECK (kind IN ('destination', 'technician')),
  name varchar(200) NOT NULL CHECK (name = public.material_trim(name) AND pg_catalog.char_length(name) >= 2),
  "normalizedName" varchar(200) GENERATED ALWAYS AS (public.material_normalize(name)) STORED NOT NULL
    CHECK (pg_catalog.char_length("normalizedName") > 0),
  CONSTRAINT material_options_kind_name_unique UNIQUE (kind, "normalizedName")
);

CREATE TABLE public.material_movements (
  id uuid PRIMARY KEY,
  "equipmentId" integer NOT NULL REFERENCES public.material_equipment(id) ON DELETE RESTRICT,
  "equipmentName" varchar(250) NOT NULL CHECK (pg_catalog.char_length("equipmentName") >= 2),
  "equipmentCode" varchar(40) NOT NULL CHECK ("equipmentCode" ~ '^[A-Z0-9][A-Z0-9-]{0,39}$'),
  direction text NOT NULL CHECK (direction IN ('SALIDA', 'ENTRADA')),
  "occurredMs" bigint NOT NULL CHECK ("occurredMs" BETWEEN 0 AND 9007199254740991),
  destination varchar(200) NOT NULL CHECK (pg_catalog.char_length(public.material_trim(destination)) >= 2),
  technician varchar(200) NOT NULL CHECK (pg_catalog.char_length(public.material_trim(technician)) >= 2),
  notes text NOT NULL CHECK (notes = public.material_trim(notes) AND pg_catalog.char_length(notes) <= 1000),
  source text NOT NULL CHECK (source IN ('scanner', 'camera', 'photo', 'manual')),
  "actorOpenId" varchar(64) NOT NULL CHECK (
    "actorOpenId" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  "actorName" varchar(200) NOT NULL CHECK (pg_catalog.char_length("actorName") > 0),
  fingerprint varchar(64) NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  CONSTRAINT material_movements_entry_destination CHECK (direction <> 'ENTRADA' OR destination = 'Almacén Central')
);
CREATE INDEX material_movements_history_idx ON public.material_movements ("occurredMs" DESC, id DESC);
CREATE INDEX material_movements_equipment_idx ON public.material_movements ("equipmentId", "occurredMs" DESC, id DESC);

-- La única autoridad del rol es auth.users + allowlist; nunca JWT email/metadata/role.
CREATE FUNCTION public.material_access_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT a.role
  FROM auth.users AS u
  JOIN public.material_access AS a ON a.email = pg_catalog.lower(u.email)
  WHERE u.id = auth.uid() AND u.email_confirmed_at IS NOT NULL AND a.active
  LIMIT 1;
$function$;

ALTER TABLE public.material_equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_equipment FORCE ROW LEVEL SECURITY;
ALTER TABLE public.material_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_options FORCE ROW LEVEL SECURITY;
ALTER TABLE public.material_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_movements FORCE ROW LEVEL SECURITY;
CREATE POLICY material_equipment_member_select ON public.material_equipment
  FOR SELECT TO authenticated USING ((SELECT public.material_access_role()) IN ('admin', 'operator', 'viewer'));
CREATE POLICY material_options_member_select ON public.material_options
  FOR SELECT TO authenticated USING ((SELECT public.material_access_role()) IN ('admin', 'operator', 'viewer'));
CREATE POLICY material_movements_member_select ON public.material_movements
  FOR SELECT TO authenticated USING ((SELECT public.material_access_role()) IN ('admin', 'operator', 'viewer'));
-- No existen políticas de escritura.

CREATE FUNCTION public.material_add_option(p_kind text, p_name text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_name text;
BEGIN
  IF public.material_access_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Se requiere una cuenta administradora autorizada.' USING ERRCODE = '42501';
  END IF;
  v_name := public.material_trim(p_name);
  IF p_kind IS NULL OR p_kind NOT IN ('destination', 'technician') OR v_name IS NULL
    OR pg_catalog.char_length(v_name) NOT BETWEEN 2 AND 200
    OR public.material_normalize(v_name) = '' THEN
    RAISE EXCEPTION 'Tipo o nombre de opción inválido.' USING ERRCODE = '22023';
  END IF;
  BEGIN
    INSERT INTO public.material_options (kind, name) VALUES (p_kind, v_name);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Ese nombre ya está en la lista para este tipo.' USING ERRCODE = '23505';
  END;
  RETURN pg_catalog.jsonb_build_object('ok', true);
END;
$function$;

CREATE FUNCTION public.material_add_equipment(p_code text, p_name text, p_category text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_code_raw text := public.material_trim(p_code);
  v_code text := pg_catalog.upper(public.material_trim(p_code));
  v_name text := public.material_trim(p_name);
  v_category text := public.material_trim(p_category);
BEGIN
  IF public.material_access_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Se requiere una cuenta administradora autorizada.' USING ERRCODE = '42501';
  END IF;
  IF v_code_raw IS NULL OR v_code_raw !~ '^[A-Za-z0-9][A-Za-z0-9-]{0,39}$'
    OR v_name IS NULL OR pg_catalog.char_length(v_name) NOT BETWEEN 2 AND 250
    OR public.material_normalize(v_name) = ''
    OR v_category IS NULL OR pg_catalog.char_length(v_category) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'Código, nombre o categoría inválidos.' USING ERRCODE = '22023';
  END IF;
  BEGIN
    INSERT INTO public.material_equipment (code, name, category) VALUES (v_code, v_name, v_category);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'El nombre o código ya existe. No se fusionaron equipos.' USING ERRCODE = '23505';
  END;
  RETURN pg_catalog.jsonb_build_object('ok', true);
END;
$function$;

CREATE FUNCTION public.material_record(p_input jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_actor_name text;
  v_role text;
  v_id uuid;
  v_equipment_id integer;
  v_version integer;
  v_technician_id integer;
  v_destination_id integer;
  v_direction text;
  v_source text;
  v_notes text;
  v_destination text := 'Almacén Central';
  v_technician text;
  v_ms bigint;
  v_fingerprint text;
  v_equipment public.material_equipment%ROWTYPE;
  v_prior public.material_movements%ROWTYPE;
  v_movement public.material_movements%ROWTYPE;
BEGIN
  v_role := public.material_access_role();
  IF v_role IS NULL OR v_role NOT IN ('admin', 'operator') THEN
    RAISE EXCEPTION 'Se requiere una cuenta operadora o administradora autorizada.' USING ERRCODE = '42501';
  END IF;
  SELECT pg_catalog.left(u.email, 200) INTO v_actor_name
    FROM auth.users u WHERE u.id = v_actor AND u.email_confirmed_at IS NOT NULL;
  IF v_actor IS NULL OR v_actor_name IS NULL THEN
    RAISE EXCEPTION 'No existe una cuenta confirmada.' USING ERRCODE = '42501';
  END IF;
  IF p_input IS NULL OR pg_catalog.jsonb_typeof(p_input) <> 'object' THEN
    RAISE EXCEPTION 'La solicitud debe ser un objeto JSON.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(p_input) AS k(key)
    WHERE key NOT IN ('id', 'equipmentId', 'version', 'direction', 'destinationId',
      'technicianId', 'notes', 'source', 'confirmed')) THEN
    RAISE EXCEPTION 'La solicitud contiene campos no admitidos; actor y fecha son del servidor.' USING ERRCODE = '22023';
  END IF;
  IF NOT (p_input ?& ARRAY['id', 'equipmentId', 'version', 'direction', 'destinationId', 'technicianId', 'source', 'confirmed'])
    OR (p_input -> 'confirmed') IS DISTINCT FROM 'true'::jsonb
    OR pg_catalog.jsonb_typeof(p_input -> 'id') <> 'string'
    OR (p_input ->> 'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    OR pg_catalog.jsonb_typeof(p_input -> 'direction') <> 'string'
    OR (p_input ->> 'direction') NOT IN ('SALIDA', 'ENTRADA')
    OR pg_catalog.jsonb_typeof(p_input -> 'source') <> 'string'
    OR (p_input ->> 'source') NOT IN ('scanner', 'camera', 'photo', 'manual')
    OR (p_input ? 'notes' AND pg_catalog.jsonb_typeof(p_input -> 'notes') <> 'string') THEN
    RAISE EXCEPTION 'UUID, confirmación, dirección, fuente o notas inválidas.' USING ERRCODE = '22023';
  END IF;
  -- JSON numérico, sin coerción de strings/bools; admite 1.0/1e0 como Number entero de JS.
  IF pg_catalog.jsonb_typeof(p_input -> 'equipmentId') <> 'number'
    OR pg_catalog.jsonb_typeof(p_input -> 'version') <> 'number'
    OR pg_catalog.jsonb_typeof(p_input -> 'technicianId') <> 'number'
    OR pg_catalog.jsonb_typeof(p_input -> 'destinationId') NOT IN ('number', 'null') THEN
    RAISE EXCEPTION 'Los identificadores y la versión deben ser números enteros.' USING ERRCODE = '22023';
  END IF;
  IF (p_input ->> 'equipmentId')::numeric NOT BETWEEN 1 AND 2147483647
    OR pg_catalog.trunc((p_input ->> 'equipmentId')::numeric) <> (p_input ->> 'equipmentId')::numeric
    OR (p_input ->> 'version')::numeric NOT BETWEEN 0 AND 2147483646
    OR pg_catalog.trunc((p_input ->> 'version')::numeric) <> (p_input ->> 'version')::numeric
    OR (p_input ->> 'technicianId')::numeric NOT BETWEEN 1 AND 2147483647
    OR pg_catalog.trunc((p_input ->> 'technicianId')::numeric) <> (p_input ->> 'technicianId')::numeric THEN
    RAISE EXCEPTION 'Identificador positivo o versión no negativa fuera de rango.' USING ERRCODE = '22023';
  END IF;
  IF (p_input -> 'destinationId') <> 'null'::jsonb AND (
    (p_input ->> 'destinationId')::numeric NOT BETWEEN 1 AND 2147483647
    OR pg_catalog.trunc((p_input ->> 'destinationId')::numeric) <> (p_input ->> 'destinationId')::numeric) THEN
    RAISE EXCEPTION 'Destino debe ser un identificador positivo o null.' USING ERRCODE = '22023';
  END IF;
  v_id := (p_input ->> 'id')::uuid;
  v_equipment_id := (p_input ->> 'equipmentId')::numeric::integer;
  v_version := (p_input ->> 'version')::numeric::integer;
  v_technician_id := (p_input ->> 'technicianId')::numeric::integer;
  v_destination_id := (p_input ->> 'destinationId')::numeric::integer;
  v_direction := p_input ->> 'direction';
  v_source := p_input ->> 'source';
  v_notes := public.material_trim(COALESCE(p_input ->> 'notes', ''));
  IF pg_catalog.char_length(v_notes) > 1000 THEN
    RAISE EXCEPTION 'Las notas no pueden exceder 1000 caracteres.' USING ERRCODE = '22023';
  END IF;
  IF v_direction = 'SALIDA' AND v_destination_id IS NULL THEN
    RAISE EXCEPTION 'Selecciona el destino de la salida.' USING ERRCODE = '22023';
  END IF;

  -- sha256 incorporado a PostgreSQL: sin pgcrypto, sin secretos ni extensiones.
  -- Incluye TODO el jsonb recibido (antes de trim/defaults), y la identidad confiable.
  v_fingerprint := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.jsonb_build_object('actor', v_actor::text, 'input', p_input)::text, 'UTF8')), 'hex');
  -- Mismo UUID -> misma llave. Una colisión de hash sólo serializa solicitudes ajenas.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_id::text, 0));
  SELECT m.* INTO v_prior FROM public.material_movements m WHERE m.id = v_id;
  IF FOUND THEN
    IF v_prior.fingerprint IS DISTINCT FROM v_fingerprint THEN
      RAISE EXCEPTION 'Este UUID ya pertenece a una solicitud distinta.' USING ERRCODE = '23505';
    END IF;
    RETURN pg_catalog.to_jsonb(v_prior) || pg_catalog.jsonb_build_object('recovered', true);
  END IF;

  SELECT e.* INTO v_equipment FROM public.material_equipment e
    WHERE e.id = v_equipment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Equipo no encontrado.' USING ERRCODE = 'P0002';
  END IF;
  IF v_equipment.version <> v_version THEN
    RAISE EXCEPTION 'El estado de este equipo cambió; actualiza antes de registrar.' USING ERRCODE = '40001';
  END IF;
  IF (v_equipment.state = 'outside' AND v_direction = 'SALIDA')
    OR (v_equipment.state = 'warehouse' AND v_direction = 'ENTRADA') THEN
    RAISE EXCEPTION 'No se permiten salidas activas ni retornos duplicados.' USING ERRCODE = '22023';
  END IF;
  SELECT o.name INTO v_technician FROM public.material_options o
    WHERE o.id = v_technician_id AND o.kind = 'technician';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selecciona un técnico existente de la configuración.' USING ERRCODE = '22023';
  END IF;
  -- También valida una destinationId no nula de ENTRADA; el snapshot sigue siendo almacén.
  IF v_destination_id IS NOT NULL THEN
    SELECT o.name INTO v_destination FROM public.material_options o
      WHERE o.id = v_destination_id AND o.kind = 'destination';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selecciona un destino existente de la configuración.' USING ERRCODE = '22023';
    END IF;
  END IF;
  IF v_direction = 'ENTRADA' THEN v_destination := 'Almacén Central'; END IF;
  v_ms := pg_catalog.floor(pg_catalog.date_part('epoch', pg_catalog.clock_timestamp()) * 1000)::bigint;

  UPDATE public.material_equipment e SET
    state = CASE WHEN v_direction = 'SALIDA' THEN 'outside' ELSE 'warehouse' END,
    "departureMs" = CASE WHEN v_direction = 'SALIDA' THEN v_ms ELSE NULL END,
    destination = CASE WHEN v_direction = 'SALIDA' THEN v_destination ELSE NULL END,
    technician = CASE WHEN v_direction = 'SALIDA' THEN v_technician ELSE NULL END,
    version = e.version + 1
  WHERE e.id = v_equipment_id AND e.version = v_version;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Otro registro modificó el equipo.' USING ERRCODE = '40001';
  END IF;
  INSERT INTO public.material_movements
    (id, "equipmentId", "equipmentName", "equipmentCode", direction, "occurredMs",
     destination, technician, notes, source, "actorOpenId", "actorName", fingerprint)
  VALUES
    (v_id, v_equipment.id, v_equipment.name, v_equipment.code, v_direction, v_ms,
     v_destination, v_technician, v_notes, v_source, v_actor::text, v_actor_name, v_fingerprint)
  RETURNING * INTO v_movement;
  RETURN pg_catalog.to_jsonb(v_movement) || pg_catalog.jsonb_build_object('recovered', false);
END;
$function$;

-- Definers poseídos por postgres (BYPASSRLS); clientes nunca reciben este rol.
ALTER FUNCTION public.material_trim(text) OWNER TO postgres;
ALTER FUNCTION public.material_normalize(text) OWNER TO postgres;
ALTER FUNCTION public.material_access_role() OWNER TO postgres;
ALTER FUNCTION public.material_add_option(text, text) OWNER TO postgres;
ALTER FUNCTION public.material_add_equipment(text, text, text) OWNER TO postgres;
ALTER FUNCTION public.material_record(jsonb) OWNER TO postgres;
ALTER TABLE public.material_access OWNER TO postgres;
ALTER TABLE public.material_equipment OWNER TO postgres;
ALTER TABLE public.material_options OWNER TO postgres;
ALTER TABLE public.material_movements OWNER TO postgres;

-- Revoca también los grants iniciales de Supabase sobre objetos recién creados.
REVOKE ALL ON TABLE public.material_access, public.material_equipment,
  public.material_options, public.material_movements FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE public.material_equipment_id_seq, public.material_options_id_seq
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.material_trim(text), public.material_normalize(text),
  public.material_access_role(), public.material_add_option(text, text),
  public.material_add_equipment(text, text, text), public.material_record(jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON TABLE public.material_equipment, public.material_options, public.material_movements TO authenticated;
GRANT EXECUTE ON FUNCTION public.material_access_role(), public.material_record(jsonb),
  public.material_add_option(text, text), public.material_add_equipment(text, text, text) TO authenticated;

-- Seed exacto del catálogo original. createdMs = creación del catálogo, NO salida histórica.
INSERT INTO public.material_equipment (code, name, category) VALUES
  ('MIN-001', 'MINI FRAGMENTOS 1.5 2.0 2.4', 'Instrumental'),
  ('RDO-001', 'RADIO DISTAL ORTHOTECH #1', 'Instrumental'),
  ('RDO-002', 'RADIO DISTAL ORTHOTECH #2', 'Instrumental'),
  ('RDO-003', 'RADIO DISTAL ORTHOTECH #3', 'Instrumental'),
  ('RDB-001', 'RADIO DISTAL BONETECH #1', 'Instrumental'),
  ('DCP35-001', 'DCP 3.5 #1', 'Instrumental'),
  ('DCP35-002', 'DCP 3.5 #2', 'Instrumental'),
  ('DCP35-003', 'DCP 3.5 #3', 'Instrumental'),
  ('DCP35-004', 'DCP 3.5 #4', 'Instrumental'),
  ('DCP35-005', 'DCP 3.5 #5', 'Instrumental'),
  ('DCP35-006', 'DCP 3.5 #6', 'Instrumental'),
  ('DCP35-AGM', 'DCP 3.5 AGM', 'Instrumental'),
  ('DCP45-001', 'DCP 4.5 #1', 'Instrumental'),
  ('DCP45-002', 'DCP 4.5 #2', 'Instrumental'),
  ('LCP35-001', 'LCP 3.5 #1', 'Instrumental'),
  ('LCP35-002', 'LCP 3.5 #2', 'Instrumental'),
  ('LCP35-003', 'LCP 3.5 #3', 'Instrumental'),
  ('LCP35-004', 'LCP 3.5 #4', 'Instrumental'),
  ('LCP35-005', 'LCP 3.5 #5', 'Instrumental'),
  ('LCP50-TF-001', 'LCP 5.0 #1 TRAUFIX', 'Instrumental'),
  ('LCP50-TF-002', 'LCP 5.0 #2 TRAUFIX', 'Instrumental'),
  ('LCP50-TX-001', 'LCP 5.0 #1TRAUMEX', 'Instrumental'),
  ('LCP50-TX-002', 'LCP 5.0 #2 TRAUMEX', 'Instrumental'),
  ('LCP50-OT-001', 'LCP 5.0 #1 ORTHOTECH', 'Instrumental'),
  ('DHS-001', 'DHS #1', 'Instrumental'),
  ('DHS-002', 'DHS #2', 'Instrumental'),
  ('THO-001', 'THOMPSON #1', 'Instrumental'),
  ('THO-002', 'THOMPSON #2', 'Instrumental'),
  ('TENS-001', 'CLAVOS TENS', 'Implante'),
  ('CCM-FEM-NX', 'CCM FEMUR NX', 'Instrumental'),
  ('CCM-FEM-ANT', 'CCM FEMUR ANTEROGRADO', 'Instrumental'),
  ('CCM-TIB-001', 'CCM TIBIA', 'Instrumental'),
  ('CCM-HUM-001', 'CCM HUMERO', 'Instrumental'),
  ('CAN40-001', 'CANULADOS 4.0 #1', 'Instrumental'),
  ('CAN40-002', 'CANULADOS 4.0 #2', 'Instrumental'),
  ('CAN65-001', 'CANULADOS 6.5', 'Instrumental'),
  ('PEL-RED-001', 'REDUCCION PELVIS', 'Instrumental'),
  ('CHIP-15CC', 'CHIP 15 CC', 'Biomaterial'),
  ('MAT-10CC', 'MATRIZ 10 CC', 'Biomaterial');
