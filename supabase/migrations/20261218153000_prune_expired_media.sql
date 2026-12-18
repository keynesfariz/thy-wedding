-- A crash after Storage removal can leave only the expired row. Allow late
-- uploads a day to settle when this sweep didn't remove the final object.
CREATE FUNCTION public.prune_expired_media(p_removed_paths text[])
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  DELETE FROM public.media_assets a
  WHERE a.status='expired' AND a.id IN (
    SELECT m.id FROM public.media_assets m
    WHERE m.status='expired'
      AND (m.storage_path=ANY(p_removed_paths) OR m.created_at < now()-interval '1 day')
      AND NOT EXISTS (
        SELECT 1 FROM storage.objects o
        WHERE o.bucket_id=m.bucket_id AND o.name=m.storage_path
      )
    ORDER BY m.created_at, m.id
    LIMIT 500
  );
$$;
REVOKE ALL ON FUNCTION public.prune_expired_media(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_expired_media(text[]) TO service_role;
