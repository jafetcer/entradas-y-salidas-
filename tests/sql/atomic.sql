\set ON_ERROR_STOP on
-- SOLO PostgreSQL 17 LOCAL DESECHABLE, conexión superuser. Nunca Supabase/producción.
-- Todo DDL/DML se revierte. El auth.users simulado es VIEW sobre material_test_auth;
-- no se modifica ni reemplaza ningún auth.users real ni helper de producción.
BEGIN;
DO $guard$
BEGIN
  IF NOT (SELECT r.rolsuper FROM pg_catalog.pg_roles r WHERE r.rolname = current_user) THEN
    RAISE EXCEPTION 'Las pruebas de claims simulados requieren superuser local.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname IN ('auth', 'material_test_auth'))
    OR pg_catalog.to_regclass('public.material_equipment') IS NOT NULL THEN
    RAISE EXCEPTION 'Se requiere una DB local vacía; no ejecutar sobre un proyecto real.';
  END IF;
  IF pg_catalog.current_setting('server_version_num')::integer / 10000 <> 17 THEN
    RAISE EXCEPTION 'Estas pruebas requieren PostgreSQL 17.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
END;
$guard$;

CREATE SCHEMA material_test_auth;
CREATE TABLE material_test_auth.users_fixture (
  id uuid PRIMARY KEY,
  email text NOT NULL,
  email_confirmed_at timestamptz,
  raw_user_meta_data jsonb NOT NULL DEFAULT '{"role":"admin"}',
  raw_app_meta_data jsonb NOT NULL DEFAULT '{"role":"admin"}'
);
CREATE SCHEMA auth;
CREATE VIEW auth.users AS SELECT * FROM material_test_auth.users_fixture;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE SET search_path = '' AS $mock$
  SELECT COALESCE(NULLIF(pg_catalog.current_setting('request.jwt.claim.sub', true), ''),
    NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid;
$mock$;

-- psql resuelve esta ruta respecto a atomic.sql.
\ir ../../supabase/migration.sql

CREATE FUNCTION material_test_auth.assert(p_ok boolean, p_message text)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $test$
BEGIN
  IF p_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'ASSERT: %', p_message; END IF;
END;
$test$;
CREATE FUNCTION material_test_auth.expect_error(p_sql text, p_code text)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $test$
DECLARE v_code text;
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_code = RETURNED_SQLSTATE;
  END;
  IF v_code IS DISTINCT FROM p_code THEN
    RAISE EXCEPTION 'Esperado SQLSTATE %, observado %: %', p_code, COALESCE(v_code, 'sin error'), p_sql;
  END IF;
END;
$test$;
GRANT USAGE ON SCHEMA material_test_auth TO authenticated, anon;
GRANT EXECUTE ON FUNCTION material_test_auth.assert(boolean, text),
  material_test_auth.expect_error(text, text) TO authenticated, anon;

-- Con auth.users vacío, la función auténtica de producción falla cerrada.
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
SET LOCAL ROLE authenticated;
SELECT material_test_auth.assert(public.material_access_role() IS NULL, 'auth.users vacío no concede acceso');
SELECT material_test_auth.assert((SELECT count(*) = 0 FROM public.material_equipment), 'auth.users vacío no lee equipos');
RESET ROLE;

-- Fixtures ficticias, no correo personal. Toda identidad vive en el esquema de test.
INSERT INTO material_test_auth.users_fixture (id, email, email_confirmed_at)
SELECT ('00000000-0000-4000-8000-' || pg_catalog.lpad(i::text, 12, '0'))::uuid,
  'fixture-' || i::text || '@example.invalid',
  CASE WHEN i = 6 THEN NULL ELSE pg_catalog.clock_timestamp() END
FROM pg_catalog.generate_series(1, 7) AS g(i);
INSERT INTO public.material_access (email, role, active)
SELECT email,
  CASE id::text WHEN '00000000-0000-4000-8000-000000000001' THEN 'admin'
    WHEN '00000000-0000-4000-8000-000000000002' THEN 'operator' ELSE 'viewer' END,
  id::text <> '00000000-0000-4000-8000-000000000005'
FROM material_test_auth.users_fixture WHERE id::text <> '00000000-0000-4000-8000-000000000004';
UPDATE material_test_auth.users_fixture SET email = 'changed@example.invalid'
WHERE id = '00000000-0000-4000-8000-000000000007';

-- Privilegios y defensores, evaluados por superuser antes de SET ROLE.
SELECT material_test_auth.assert((SELECT count(*) = 39 FROM public.material_equipment), '39 equipos originales');
SELECT material_test_auth.assert((SELECT bool_and(state = 'unknown' AND version = 0 AND "departureMs" IS NULL
  AND destination IS NULL AND technician IS NULL) FROM public.material_equipment), 'seed sin ubicaciones inventadas');
SELECT material_test_auth.assert(NOT EXISTS (SELECT 1 FROM public.material_movements), 'no hay historial importado');
SELECT material_test_auth.assert(NOT EXISTS (SELECT 1 FROM public.material_options), 'no hay opciones inventadas');
SELECT material_test_auth.assert(NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policy
  WHERE polrelid = 'public.material_access'::regclass), 'allowlist sin políticas');
SELECT material_test_auth.assert(NOT pg_catalog.has_table_privilege('authenticated', 'public.material_access', 'SELECT'), 'allowlist privada');
SELECT material_test_auth.assert(NOT pg_catalog.has_table_privilege('anon', 'public.material_equipment', 'SELECT'), 'anon sin lectura');
SELECT material_test_auth.assert(NOT pg_catalog.has_table_privilege('service_role', 'public.material_equipment', 'INSERT'), 'service_role sin DML directo');
SELECT material_test_auth.assert(NOT pg_catalog.has_function_privilege('service_role', 'public.material_record(jsonb)', 'EXECUTE'), 'service_role sin RPC');
SELECT material_test_auth.assert(NOT EXISTS (
  SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname LIKE 'material_%'
  AND pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')), 'anon sin EXECUTE propias');
SELECT material_test_auth.assert((SELECT bool_and(p.proconfig @> ARRAY['search_path=""'])
  FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname LIKE 'material_%'), 'search_path fijado en funciones');
SELECT material_test_auth.assert(public.material_normalize(U&' T\00e9c ni co\00a0') = 'TECNICO', 'normalización NFD y espacios JS');
SELECT material_test_auth.assert(public.material_trim(U&'\00a0 prueba\feff') = 'prueba', 'trim Unicode');

-- JWT vacío, no miembro, inactivo, sin email confirmado y email cambiado: cero lecturas.
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT material_test_auth.assert(public.material_access_role() IS NULL, 'auth.uid vacío no es miembro');
SELECT material_test_auth.assert((SELECT count(*) = 0 FROM public.material_equipment), 'vacío no lee catálogo');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_option('technician', 'Test Técnico')$sql$, '42501');
RESET ROLE;
DO $test$
DECLARE v_i integer;
BEGIN
  FOREACH v_i IN ARRAY ARRAY[4,5,6,7] LOOP
    PERFORM pg_catalog.set_config('request.jwt.claim.sub',
      '00000000-0000-4000-8000-' || pg_catalog.lpad(v_i::text, 12, '0'), true);
    PERFORM pg_catalog.set_config('request.jwt.claims',
      '{"email":"fixture-1@example.invalid","role":"authenticated","app_metadata":{"role":"admin"},"user_metadata":{"role":"admin"}}', true);
    SET LOCAL ROLE authenticated;
    PERFORM material_test_auth.assert(public.material_access_role() IS NULL, 'claims/metadata no conceden rol');
    PERFORM material_test_auth.assert((SELECT count(*) = 0 FROM public.material_equipment), 'no miembro sin SELECT filas');
    PERFORM material_test_auth.assert((SELECT count(*) = 0 FROM public.material_options), 'no miembro sin opciones');
    PERFORM material_test_auth.assert((SELECT count(*) = 0 FROM public.material_movements), 'no miembro sin historial');
    PERFORM material_test_auth.expect_error($sql$SELECT public.material_record('{}')$sql$, '42501');
    RESET ROLE;
  END LOOP;
END;
$test$;

-- Admin puede usar altas, pero nunca DML directo ni leer allowlist.
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
SET LOCAL ROLE authenticated;
SELECT material_test_auth.assert(public.material_access_role() = 'admin', 'admin desde allowlist');
SELECT material_test_auth.assert((SELECT count(*) = 39 FROM public.material_equipment), 'admin SELECT');
SELECT material_test_auth.expect_error('SELECT * FROM public.material_access', '42501');
SELECT material_test_auth.expect_error($sql$INSERT INTO public.material_options (kind, name) VALUES ('technician', 'No permitido')$sql$, '42501');
SELECT material_test_auth.expect_error($sql$UPDATE public.material_equipment SET state = 'outside' WHERE id = 1$sql$, '42501');
SELECT material_test_auth.expect_error('DELETE FROM public.material_movements', '42501');
SELECT material_test_auth.expect_error($sql$SELECT public.material_normalize('abc')$sql$, '42501');
SELECT material_test_auth.assert(public.material_add_option('technician', '  Técnico Prueba  ') = '{"ok":true}', 'alta técnico');
SELECT material_test_auth.assert(public.material_add_option('destination', ' Hospital Prueba ') = '{"ok":true}', 'alta destino');
SELECT material_test_auth.assert((SELECT name = 'Técnico Prueba' AND "normalizedName" = 'TECNICOPRUEBA'
  FROM public.material_options WHERE kind = 'technician'), 'normaliza técnico');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_option('technician', 'tecnico prueba')$sql$, '23505');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_option('invalid', 'Prueba')$sql$, '22023');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_option('technician', ' ')$sql$, '22023');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_option('technician', repeat('x', 201))$sql$, '22023');
SELECT material_test_auth.assert(public.material_add_equipment(' test-40 ', '  Equipo Éxtra  ', ' Instrumental ') = '{"ok":true}', 'alta equipo');
SELECT material_test_auth.assert((SELECT code = 'TEST-40' AND "normalizedName" = 'EQUIPOEXTRA'
  AND state = 'unknown' AND version = 0 AND "departureMs" IS NULL
  FROM public.material_equipment WHERE code = 'TEST-40'), 'alta equipo normalizada');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_equipment('test-40', 'Nombre Diferente', 'Instrumental')$sql$, '23505');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_equipment('test-41', 'equipo extra', 'Instrumental')$sql$, '23505');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_equipment('https://invalid', 'Equipo', 'Instrumental')$sql$, '22023');
RESET ROLE;

-- Helpers INVOKER: el SQL RPC corre con el rol actual (authenticated), no superuser.
CREATE FUNCTION material_test_auth.input(p_id text, p_version integer, p_direction text DEFAULT 'SALIDA')
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $test$
  SELECT pg_catalog.jsonb_build_object('id', p_id, 'equipmentId', 1, 'version', p_version,
    'direction', p_direction, 'destinationId', CASE WHEN p_direction = 'SALIDA' THEN
      (SELECT id FROM public.material_options WHERE kind = 'destination' AND name = 'Hospital Prueba') ELSE NULL END,
    'technicianId', (SELECT id FROM public.material_options WHERE kind = 'technician' AND name = 'Técnico Prueba'),
    'notes', '  prueba  ', 'source', 'scanner', 'confirmed', true);
$test$;
GRANT EXECUTE ON FUNCTION material_test_auth.input(text, integer, text) TO authenticated;

-- Viewer lee pero no puede registrar ni configurar. Operator registra, no configura.
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
SET LOCAL ROLE authenticated;
SELECT material_test_auth.assert(public.material_access_role() = 'viewer', 'viewer desde allowlist');
SELECT material_test_auth.assert((SELECT count(*) = 40 FROM public.material_equipment), 'viewer SELECT');
SELECT material_test_auth.expect_error($sql$SELECT public.material_record(material_test_auth.input('10000000-0000-4000-8000-000000000001', 0))$sql$, '42501');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_option('technician', 'Otro Técnico')$sql$, '42501');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_equipment('X', 'Otro Equipo', 'Instrumental')$sql$, '42501');
RESET ROLE;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
SET LOCAL ROLE authenticated;
SELECT material_test_auth.assert(public.material_access_role() = 'operator', 'operator desde allowlist');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_option('technician', 'Otro Técnico')$sql$, '42501');
SELECT material_test_auth.expect_error($sql$SELECT public.material_add_equipment('X', 'Otro Equipo', 'Instrumental')$sql$, '42501');

-- Validación estricta de TODO input y no confiar actor/tiempo del cliente.
DO $validation$
DECLARE v_base jsonb := material_test_auth.input('10000000-0000-4000-8000-000000000001', 0);
  v_bad jsonb;
BEGIN
  FOREACH v_bad IN ARRAY ARRAY[
    'null'::jsonb, '[]'::jsonb, '{}'::jsonb,
    v_base || '{"confirmed":false}', v_base || '{"confirmed":"true"}',
    v_base || '{"id":"no-uuid"}', v_base || '{"id":null}',
    v_base || '{"equipmentId":0}', v_base || '{"equipmentId":1.5}',
    v_base || '{"equipmentId":"1"}', v_base || '{"equipmentId":2147483648}',
    v_base || '{"version":-1}', v_base || '{"version":0.2}',
    v_base || '{"version":2147483647}', v_base || '{"version":null}',
    v_base || '{"direction":"OTHER"}', v_base || '{"direction":null}',
    v_base || '{"source":"legacy"}', v_base || '{"source":null}',
    v_base || '{"destinationId":null}', v_base || '{"destinationId":"1"}',
    v_base || '{"destinationId":-2}', v_base || '{"destinationId":1.1}',
    v_base || '{"technicianId":null}', v_base || '{"technicianId":-1}',
    v_base || '{"technicianId":"1"}', v_base || '{"technicianId":1.3}',
    v_base || '{"notes":null}', v_base || '{"notes":5}',
    v_base || pg_catalog.jsonb_build_object('notes', pg_catalog.repeat('x', 1001)),
    v_base || '{"actorName":"Nombre falso"}',
    v_base || '{"actorOpenId":"00000000-0000-4000-8000-000000000001"}',
    v_base || '{"occurredMs":1}', v_base - 'destinationId', v_base - 'confirmed'
  ] LOOP
    PERFORM material_test_auth.expect_error(pg_catalog.format('SELECT public.material_record(%L::jsonb)', v_bad::text), '22023');
  END LOOP;
  PERFORM material_test_auth.expect_error(pg_catalog.format('SELECT public.material_record(%L::jsonb)',
    (v_base || pg_catalog.jsonb_build_object('technicianId', v_base -> 'destinationId'))::text), '22023');
  PERFORM material_test_auth.expect_error(pg_catalog.format('SELECT public.material_record(%L::jsonb)',
    (v_base || pg_catalog.jsonb_build_object('destinationId', v_base -> 'technicianId'))::text), '22023');
  PERFORM material_test_auth.expect_error(pg_catalog.format('SELECT public.material_record(%L::jsonb)',
    (v_base || '{"equipmentId":999999}')::text), 'P0002');
  PERFORM material_test_auth.assert((SELECT version = 0 AND state = 'unknown' FROM public.material_equipment WHERE id = 1), 'errores no modifican estado');
  PERFORM material_test_auth.assert(NOT EXISTS (SELECT 1 FROM public.material_movements), 'errores no crean movimiento');
END;
$validation$;

-- Salida, recuperación sin CAS nueva, fingerprint completo (incluye notas originales).
DO $record$
DECLARE
  v_in jsonb := material_test_auth.input('10000000-0000-4000-8000-000000000001', 0);
  v_first jsonb;
  v_retry jsonb;
  v_before bigint := pg_catalog.floor(pg_catalog.date_part('epoch', pg_catalog.clock_timestamp()) * 1000)::bigint;
BEGIN
  v_first := public.material_record(v_in);
  PERFORM material_test_auth.assert(v_first -> 'recovered' = 'false', 'primera salida no recovered');
  PERFORM material_test_auth.assert(v_first ->> 'actorOpenId' = '00000000-0000-4000-8000-000000000002', 'actor UUID auth.uid');
  PERFORM material_test_auth.assert(v_first ->> 'actorName' = 'fixture-2@example.invalid', 'actorName correo actual');
  PERFORM material_test_auth.assert(v_first ->> 'notes' = 'prueba', 'notas trimmed');
  PERFORM material_test_auth.assert((v_first ->> 'occurredMs')::bigint BETWEEN v_before
    AND pg_catalog.floor(pg_catalog.date_part('epoch', pg_catalog.clock_timestamp()) * 1000)::bigint, 'timestamp servidor UTC ms');
  PERFORM material_test_auth.assert((SELECT state = 'outside' AND version = 1
    AND "departureMs" = (v_first ->> 'occurredMs')::bigint AND destination = 'Hospital Prueba'
    AND technician = 'Técnico Prueba' FROM public.material_equipment WHERE id = 1), 'salida estado coherente');
  v_retry := public.material_record(v_in);
  PERFORM material_test_auth.assert(v_retry -> 'recovered' = 'true'
    AND (v_retry - 'recovered') = (v_first - 'recovered'), 'retry devuelve mismo movimiento');
  PERFORM material_test_auth.expect_error(pg_catalog.format('SELECT public.material_record(%L::jsonb)',
    (v_in || '{"notes":"prueba"}')::text), '23505');
  PERFORM material_test_auth.expect_error(pg_catalog.format('SELECT public.material_record(%L::jsonb)',
    (v_in || '{"source":"manual"}')::text), '23505');
  PERFORM material_test_auth.assert((SELECT count(*) = 1 FROM public.material_movements), 'retry no duplica');
END;
$record$;
SELECT material_test_auth.expect_error($sql$SELECT public.material_record(material_test_auth.input('10000000-0000-4000-8000-000000000002', 0))$sql$, '40001');
SELECT material_test_auth.expect_error($sql$SELECT public.material_record(material_test_auth.input('10000000-0000-4000-8000-000000000002', 1))$sql$, '22023');
RESET ROLE;

-- Mismo UUID / input y otro actor autorizado: conflicto, nunca recupera datos ajenos.
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
SET LOCAL ROLE authenticated;
SELECT material_test_auth.expect_error($sql$SELECT public.material_record(material_test_auth.input('10000000-0000-4000-8000-000000000001', 0))$sql$, '23505');
RESET ROLE;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
SET LOCAL ROLE authenticated;

-- Retorno y reglas de warehouse; primera entrada desde unknown también es válida.
SELECT material_test_auth.assert(public.material_record(material_test_auth.input('10000000-0000-4000-8000-000000000003', 1, 'ENTRADA')) -> 'recovered' = 'false', 'retorno');
SELECT material_test_auth.assert((SELECT state = 'warehouse' AND version = 2 AND "departureMs" IS NULL
  AND destination IS NULL AND technician IS NULL FROM public.material_equipment WHERE id = 1), 'retorno limpia campos externos');
SELECT material_test_auth.assert((SELECT destination = 'Almacén Central' FROM public.material_movements
  WHERE id = '10000000-0000-4000-8000-000000000003'), 'retorno snapshot almacén');
SELECT material_test_auth.expect_error($sql$SELECT public.material_record(material_test_auth.input('10000000-0000-4000-8000-000000000004', 2, 'ENTRADA'))$sql$, '22023');
SELECT material_test_auth.assert(public.material_record(material_test_auth.input('10000000-0000-4000-8000-000000000005', 0, 'ENTRADA') || '{"equipmentId":2}') -> 'recovered' = 'false', 'unknown acepta primera entrada');
RESET ROLE;

-- Forzar fallo del INSERT después del UPDATE: ambos cambios deben revertirse.
CREATE FUNCTION material_test_auth.reject_insert() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $test$
BEGIN RAISE EXCEPTION 'Fallo inducido de inserción' USING ERRCODE = '23514'; END;
$test$;
CREATE TRIGGER material_test_reject_insert BEFORE INSERT ON public.material_movements
  FOR EACH ROW EXECUTE FUNCTION material_test_auth.reject_insert();
SET LOCAL ROLE authenticated;
SELECT material_test_auth.expect_error($sql$SELECT public.material_record(material_test_auth.input('10000000-0000-4000-8000-000000000006', 2))$sql$, '23514');
SELECT material_test_auth.assert((SELECT state = 'warehouse' AND version = 2 AND "departureMs" IS NULL
  FROM public.material_equipment WHERE id = 1), 'UPDATE rollback cuando INSERT falla');
SELECT material_test_auth.assert((SELECT count(*) = 3 FROM public.material_movements), 'INSERT rollback sin historial parcial');
RESET ROLE;
DROP TRIGGER material_test_reject_insert ON public.material_movements;

-- CHECKs siguen protegiendo ante un bug de código privilegiado.
SELECT material_test_auth.expect_error($sql$UPDATE public.material_equipment SET state = 'outside', version = 1 WHERE id = 3$sql$, '23514');
SELECT material_test_auth.expect_error($sql$UPDATE public.material_equipment SET "departureMs" = 1 WHERE id = 1$sql$, '23514');
SELECT material_test_auth.expect_error($sql$UPDATE public.material_equipment SET version = -1 WHERE id = 1$sql$, '23514');

-- Revocación efectiva incluso para recuperar UUID previamente guardado.
UPDATE public.material_access SET active = false WHERE email = 'fixture-2@example.invalid';
SET LOCAL ROLE authenticated;
SELECT material_test_auth.assert((SELECT count(*) = 0 FROM public.material_movements), 'revocado no ve historial');
SELECT material_test_auth.expect_error($sql$SELECT public.material_record(material_test_auth.input('10000000-0000-4000-8000-000000000001', 0))$sql$, '42501');
RESET ROLE;
SET LOCAL ROLE anon;
SELECT material_test_auth.expect_error('SELECT * FROM public.material_equipment', '42501');
SELECT material_test_auth.expect_error('SELECT public.material_access_role()', '42501');
SELECT material_test_auth.expect_error($sql$SELECT public.material_record('{}')$sql$, '42501');
RESET ROLE;
SELECT 'atomic.sql: todas las aserciones pasaron; se revertirá todo' AS result;
ROLLBACK;
