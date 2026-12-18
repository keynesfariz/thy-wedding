-- Storage is the durable work list. A failed removal, including a late PUT
-- using a still-valid upload token, remains visible on the next sweep.
CREATE FUNCTION public.media_cleanup_candidates()
RETURNS TABLE(bucket_id text, storage_path text)
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT o.bucket_id, o.name FROM storage.objects o
  LEFT JOIN public.media_assets a ON o.name=a.wedding_id::text||'/pending/'||a.id::text
  WHERE o.bucket_id='design-references' AND o.name LIKE '%/pending/%'
    AND (a.status IN ('expired','ready') OR
      (a.id IS NULL AND o.created_at < now()-interval '15 minutes'))
  UNION ALL
  SELECT o.bucket_id, o.name FROM storage.objects o
  JOIN public.media_assets a ON a.bucket_id=o.bucket_id AND a.storage_path=o.name
  WHERE a.status='expired'
  LIMIT 500;
$$;
REVOKE ALL ON FUNCTION public.media_cleanup_candidates() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.media_cleanup_candidates() TO service_role;
-- The old object leaves quota in the same commit as the new reference.
-- The sweeper retries physical cleanup independently of the browser.
CREATE FUNCTION private.retire_qris() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.media_assets SET status='expired'
    WHERE wedding_id=NEW.id AND category='qris' AND status='ready'
      AND id::text=OLD.gifts_config->>'qris_media_id';
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.retire_qris() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER trg_retire_qris AFTER UPDATE OF gifts_config ON public.weddings
  FOR EACH ROW WHEN (OLD.gifts_config->>'qris_media_id' IS DISTINCT FROM NEW.gifts_config->>'qris_media_id')
  EXECUTE FUNCTION private.retire_qris();
