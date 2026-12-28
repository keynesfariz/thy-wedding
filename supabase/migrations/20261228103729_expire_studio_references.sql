CREATE OR REPLACE FUNCTION private.expire_studio_references()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  UPDATE public.media_assets SET status = 'expired'
  WHERE wedding_id IS NULL AND bucket_id = 'design-references'
    AND storage_path LIKE 'studio/' || OLD.id::text || '/%';
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION private.require_studio_reference_owner()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  PERFORM 1 FROM public.designs
  WHERE kind = 'studio' AND id::text = split_part(NEW.storage_path, '/', 2)
  FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Missing Studio Design' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER expire_studio_references
  AFTER DELETE ON public.designs
  FOR EACH ROW
  WHEN ((old.kind = 'studio'::text))
  EXECUTE FUNCTION private.expire_studio_references();

CREATE TRIGGER require_studio_reference_owner
  AFTER INSERT ON public.media_assets
  FOR EACH ROW
  WHEN (((new.wedding_id IS NULL) AND (new.bucket_id = 'design-references'::text) AND (new.storage_path ~~ 'studio/%'::text)))
  EXECUTE FUNCTION private.require_studio_reference_owner();

REVOKE ALL ON FUNCTION "private"."expire_studio_references"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."require_studio_reference_owner"() FROM PUBLIC, anon, authenticated;

-- Reclaim Studio uploads orphaned before ownership was enforced.
UPDATE public.media_assets AS asset SET status = 'expired'
WHERE asset.wedding_id IS NULL AND asset.bucket_id = 'design-references'
  AND asset.storage_path LIKE 'studio/%' AND asset.status <> 'expired'
  AND NOT EXISTS (
    SELECT 1 FROM public.designs
    WHERE kind = 'studio' AND id::text = split_part(asset.storage_path, '/', 2)
  );
