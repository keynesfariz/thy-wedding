CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- Pure-SQL RFC 9562 UUIDv7 generator with zero extension dependency.
CREATE OR REPLACE FUNCTION private.uuidv7()
RETURNS uuid
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH base AS (
    SELECT pg_catalog.overlay(
      pg_catalog.uuid_send(pg_catalog.gen_random_uuid()),
      pg_catalog.substr(
        pg_catalog.int8send(
          pg_catalog.floor(
            extract(epoch FROM pg_catalog.clock_timestamp()) * 1000
          )::bigint
        ),
        3,
        6
      ),
      1,
      6
    ) AS bytes
  ),
  versioned AS (
    SELECT pg_catalog.set_byte(
      pg_catalog.set_byte(
        bytes,
        6,
        (pg_catalog.get_byte(bytes, 6) & 15) | 112
      ),
      8,
      (pg_catalog.get_byte(bytes, 8) & 63) | 128
    ) AS bytes
    FROM base
  )
  SELECT pg_catalog.encode(bytes, 'hex')::uuid
  FROM versioned;
$$;

REVOKE ALL ON FUNCTION private.uuidv7() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.uuidv7() TO authenticated, service_role;

-- Strictly reads server-controlled app_metadata (never client-writable user_metadata).
CREATE OR REPLACE FUNCTION private.is_saas_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    ((SELECT auth.jwt()) -> 'app_metadata' -> 'is_saas_admin') = 'true'::jsonb,
    false
  );
$$;

REVOKE ALL ON FUNCTION private.is_saas_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_saas_admin() TO authenticated, service_role;
