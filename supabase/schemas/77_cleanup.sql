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

-- Serialize Studio reservations with deletion, including requests authorized
-- before a concurrent delete. Only server-side uploads create private assets.
CREATE FUNCTION private.require_studio_reference_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.designs
  WHERE kind = 'studio' AND id::text = split_part(NEW.storage_path, '/', 2)
  FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Missing Studio Design' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.require_studio_reference_owner() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER require_studio_reference_owner
AFTER INSERT ON public.media_assets FOR EACH ROW
WHEN (NEW.wedding_id IS NULL AND NEW.bucket_id = 'design-references'
  AND NEW.storage_path LIKE 'studio/%')
EXECUTE FUNCTION private.require_studio_reference_owner();

-- Release files to the service-only sweep in the same transaction. The
-- deleting admin cannot update private assets directly.
CREATE FUNCTION private.expire_studio_references()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.media_assets SET status = 'expired'
  WHERE wedding_id IS NULL AND bucket_id = 'design-references'
    AND storage_path LIKE 'studio/' || OLD.id::text || '/%';
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION private.expire_studio_references() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER expire_studio_references
AFTER DELETE ON public.designs FOR EACH ROW WHEN (OLD.kind = 'studio')
EXECUTE FUNCTION private.expire_studio_references();
