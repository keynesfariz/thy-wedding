SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.delete_media_asset (
  p_asset_id       uuid,
  p_confirmed_uses text[] DEFAULT NULL::text[]
)
  RETURNS TABLE (
    bucket_id       text,
    storage_path    text,
    used_bytes      bigint,
    remaining_bytes bigint
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE w uuid; asset text := p_asset_id::text; actual text[];
BEGIN
  SELECT id INTO w FROM public.weddings
    WHERE id=(SELECT wedding_id FROM public.media_assets WHERE id=p_asset_id) FOR UPDATE;
  PERFORM FROM public.media_assets WHERE id=p_asset_id AND wedding_id=w AND status='ready' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing asset'; END IF;
  actual := ARRAY(SELECT value->>'id'
    FROM jsonb_array_elements(public.wedding_media_usage(w)->asset));
  IF (p_confirmed_uses IS NULL AND cardinality(actual)>1)
    OR (p_confirmed_uses IS NOT NULL AND actual IS DISTINCT FROM p_confirmed_uses) THEN
    RAISE EXCEPTION 'Media usage changed';
  END IF;
  UPDATE public.weddings SET logo_media_id=nullif(logo_media_id,p_asset_id),
    hero_media_id=nullif(hero_media_id,p_asset_id),og_image_media_id=nullif(og_image_media_id,p_asset_id),
    partners=private.remove_media(partners,asset),
    entourage=private.remove_media(entourage,asset),gallery_items=private.remove_media(gallery_items,asset),
    love_story_items=private.remove_media(love_story_items,asset),gifts_config=private.remove_media(gifts_config,asset),
    default_dress_code=private.remove_media(default_dress_code,asset) WHERE id=w;
  UPDATE public.occasions SET dress_code=private.remove_media(dress_code,asset)
    WHERE wedding_id=w AND dress_code::text LIKE '%'||asset||'%';
  UPDATE public.wedding_features SET banner_media_id=NULL WHERE wedding_id=w AND banner_media_id=p_asset_id;
  -- Release quota atomically with the references. The sweep can retry Storage
  -- cleanup even if the caller never receives the commit acknowledgement.
  UPDATE public.media_assets a SET status='expired' WHERE a.id=p_asset_id AND a.wedding_id=w
    RETURNING a.bucket_id,a.storage_path INTO bucket_id,storage_path;
  used_bytes := private.media_usage(w);
  remaining_bytes := 52428800-used_bytes;
  RETURN NEXT;
END;
$function$;
