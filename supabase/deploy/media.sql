-- Run as postgres after deploying /api/media/sweep. Store its full HTTPS URL
-- in Vault as media_sweep_url and a random 32-byte hex token as
-- media_sweep_secret. Set the identical token as server-only MEDIA_SWEEP_SECRET.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

SELECT cron.schedule('thywedding_expire_stale_pending_media','*/5 * * * *',$job$
  SELECT public.expire_stale_pending_media();
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='media_sweep_url'),
    headers := jsonb_build_object('Authorization','Bearer '||
      (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='media_sweep_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$job$);
