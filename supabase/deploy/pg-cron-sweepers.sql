-- Production-only Supabase operations helper (kept outside supabase/schemas/
-- and supabase/migrations/ so local `supabase db diff` stays 100% zero-drift).
--
-- Run as `postgres` on production Supabase after deploying `/api/media/sweep`
-- and storing Vault secrets `media_sweep_url` (full HTTPS URL to
-- `<NEXT_PUBLIC_APP_URL>/api/media/sweep`) and `media_sweep_secret` (random
-- >= 32-byte token matching server-only `MEDIA_SWEEP_SECRET`).
--
-- Safe to re-run: unschedules any prior jobs with the same names before
-- registering the two 5-minute safety-net sweepers.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

DO $cron$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname IN (
    'thywedding_expire_stale_pending_media',
    'thywedding_reclaim_stale_generation_runs'
  );
END
$cron$;

SELECT cron.schedule(
  'thywedding_expire_stale_pending_media',
  '*/5 * * * *',
  $job$
    SELECT public.expire_stale_pending_media();
    SELECT net.http_post(
      url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'media_sweep_url'),
      headers := jsonb_build_object(
        'Authorization',
        'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'media_sweep_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $job$
);

SELECT cron.schedule(
  'thywedding_reclaim_stale_generation_runs',
  '*/5 * * * *',
  $job$
    SELECT public.reclaim_stale_generation_runs();
  $job$
);

SELECT jobid, jobname, schedule, active
FROM cron.job
WHERE jobname IN (
  'thywedding_expire_stale_pending_media',
  'thywedding_reclaim_stale_generation_runs'
)
ORDER BY jobname;
