-- Production-only Founder SaaS Admin bootstrap helper (kept outside
-- supabase/schemas/ and supabase/migrations/ for zero local schema drift).
--
-- Grants `raw_app_meta_data.is_saas_admin = true` on `auth.users` for a
-- specified founder email (per ADR 0002; never writes user-editable metadata).
--
-- Usage with psql:
--   {
--     printf "SELECT set_config('app.founder_email', :'founder_email', false);\n"
--     cat supabase/deploy/bootstrap-saas-admin.sql
--   } | psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
--       -v founder_email="founder@example.com" -f -
--
-- Usage in Supabase SQL Editor:
--   1. Run: SELECT set_config('app.founder_email', 'founder@example.com', false);
--   2. Run this script in the same session.
--
-- Safe to re-run (idempotent).

DO $bootstrap$
DECLARE
  target_email text := NULLIF(BTRIM(current_setting('app.founder_email', true)), '');
  updated_count integer := 0;
BEGIN
  IF target_email IS NULL OR target_email = 'founder@example.com' THEN
    RAISE EXCEPTION
      'Set app.founder_email to the real founder email before running bootstrap-saas-admin.sql.';
  END IF;

  UPDATE auth.users
  SET raw_app_meta_data =
    COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"is_saas_admin": true}'::jsonb
  WHERE lower(email) = lower(target_email);

  GET DIAGNOSTICS updated_count = ROW_COUNT;

  IF updated_count = 0 THEN
    RAISE EXCEPTION
      'No auth.users row found for email %. Sign in once first, then re-run.',
      target_email;
  END IF;
END
$bootstrap$;

SELECT
  id,
  email,
  (raw_app_meta_data -> 'is_saas_admin') = 'true'::jsonb AS is_saas_admin
FROM auth.users
WHERE lower(email) = lower(NULLIF(BTRIM(current_setting('app.founder_email', true)), ''));
