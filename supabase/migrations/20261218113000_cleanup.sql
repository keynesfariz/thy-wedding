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
