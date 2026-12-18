SET local check_function_bodies = off;

ALTER TABLE "public"."media_assets"
  DROP CONSTRAINT "media_assets_category_check";

CREATE OR REPLACE FUNCTION private.media_usage (
  w uuid
)
  RETURNS bigint
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  SELECT coalesce(sum(size_bytes),0)::bigint FROM public.media_assets
  WHERE wedding_id=w AND status IN ('pending','ready');
$function$;

CREATE OR REPLACE FUNCTION private.remove_media (
  doc   jsonb,
  asset text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  IMMUTABLE
  STRICT
  SET search_path TO ''
  AS $function$
BEGIN
  IF jsonb_typeof(doc)='array' THEN
    RETURN (SELECT coalesce(jsonb_agg(private.remove_media(value,asset) ORDER BY ord),'[]')
    FROM jsonb_array_elements(doc) WITH ORDINALITY AS items(value,ord)
    WHERE value->>'media_id' IS DISTINCT FROM asset);
  ELSIF jsonb_typeof(doc)='object' THEN
    RETURN (SELECT coalesce(jsonb_object_agg(key,CASE WHEN key='photo_media_ids'
      THEN value-asset ELSE private.remove_media(value,asset) END),'{}')
    FROM jsonb_each(doc) WHERE NOT (key IN ('photo_media_id','qris_media_id') AND value=to_jsonb(asset)));
  END IF;
  RETURN doc;
END;
$function$;

CREATE OR REPLACE FUNCTION public.confirm_media_upload (
  p_asset_id          uuid,
  p_actual_size_bytes bigint,
  p_actual_mime_type  text
)
  RETURNS TABLE (
    asset_id        uuid,
    bucket_id       text,
    storage_path    text,
    size_bytes      bigint,
    mime_type       text,
    used_bytes      bigint,
    remaining_bytes bigint
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE w uuid; a public.media_assets;
BEGIN
  SELECT id INTO w FROM public.weddings
    WHERE id=(SELECT wedding_id FROM public.media_assets WHERE id=p_asset_id) FOR UPDATE;
  PERFORM public.expire_stale_pending_media(w);
  UPDATE public.media_assets SET status='ready',size_bytes=p_actual_size_bytes,mime_type=p_actual_mime_type
  WHERE id=p_asset_id AND wedding_id=w AND status='pending' RETURNING * INTO a;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid reservation'; END IF;
  used_bytes := private.media_usage(w);
  remaining_bytes := 52428800-used_bytes;
  IF remaining_bytes < 0 THEN RAISE EXCEPTION 'Storage full'; END IF;
  IF a.category='logo' THEN UPDATE public.weddings SET logo_media_id=a.id WHERE id=w; END IF;
  RETURN QUERY SELECT a.id,a.bucket_id,a.storage_path,a.size_bytes,a.mime_type,used_bytes,remaining_bytes;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."confirm_media_upload"(uuid, bigint, text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.delete_media_asset (
  p_asset_id uuid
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
DECLARE w uuid; asset text := p_asset_id::text;
BEGIN
  SELECT id INTO w FROM public.weddings
    WHERE id=(SELECT wedding_id FROM public.media_assets WHERE id=p_asset_id) FOR UPDATE;
  DELETE FROM public.media_assets a WHERE a.id=p_asset_id AND a.wedding_id=w
    RETURNING a.bucket_id,a.storage_path INTO bucket_id,storage_path;
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing asset'; END IF;
  UPDATE public.weddings SET partners=private.remove_media(partners,asset),
    entourage=private.remove_media(entourage,asset),gallery_items=private.remove_media(gallery_items,asset),
    love_story_items=private.remove_media(love_story_items,asset),gifts_config=private.remove_media(gifts_config,asset),
    default_dress_code=private.remove_media(default_dress_code,asset) WHERE id=w;
  UPDATE public.occasions SET dress_code=private.remove_media(dress_code,asset)
    WHERE wedding_id=w AND dress_code::text LIKE '%'||asset||'%';
  used_bytes := private.media_usage(w);
  remaining_bytes := 52428800-used_bytes;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."delete_media_asset"(uuid) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.expire_stale_pending_media (
  p_wedding_id uuid DEFAULT NULL::uuid
)
  RETURNS void
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  UPDATE public.media_assets SET status='expired'
  WHERE status='pending' AND created_at < now()-interval '15 minutes'
    AND (p_wedding_id IS NULL OR wedding_id=p_wedding_id);
$function$;

REVOKE ALL ON FUNCTION "public"."expire_stale_pending_media"(uuid) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.reserve_media_upload (
  p_wedding_id   uuid,
  p_category     text,
  p_mime_type    text,
  p_size_bytes   bigint,
  p_storage_path text,
  p_bucket_id    text   DEFAULT 'wedding-media'::text
)
  RETURNS TABLE (
    asset_id        uuid,
    used_bytes      bigint,
    remaining_bytes bigint
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  PERFORM FROM public.weddings WHERE id=p_wedding_id FOR UPDATE;
  IF NOT FOUND OR (p_bucket_id='design-references') <> (p_category='ai_reference')
    OR split_part(p_storage_path,'/',1) <> p_wedding_id::text THEN
    RAISE EXCEPTION 'Invalid media destination';
  END IF;
  PERFORM public.expire_stale_pending_media(p_wedding_id);
  used_bytes := private.media_usage(p_wedding_id)+p_size_bytes;
  remaining_bytes := 52428800-used_bytes;
  IF remaining_bytes < 0 THEN RAISE EXCEPTION 'Storage full'; END IF;
  -- Table CHECKs enforce the same format and per-file limits on insert and confirm.
  INSERT INTO public.media_assets(wedding_id,bucket_id,storage_path,category,mime_type,size_bytes)
  VALUES(p_wedding_id,p_bucket_id,p_storage_path,p_category,p_mime_type,p_size_bytes)
  RETURNING id INTO asset_id;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."reserve_media_upload"(uuid, text, text, bigint, text, text) FROM PUBLIC, "anon", "authenticated";

ALTER TABLE "public"."media_assets"
  ADD CONSTRAINT "media_assets_category_check"
    CHECK
    ((category = ANY (ARRAY['hero'::text, 'page_banner'::text, 'og_image'::text, 'logo'::text, 'partner'::text, 'entourage'::text, 'love_story'::text, 'gallery'::text,
    'qris'::text, 'wishlist'::text, 'dress_code'::text, 'ai_reference'::text])));

REVOKE ALL ON FUNCTION "private"."media_usage"(uuid) FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."remove_media"(jsonb, text) FROM PUBLIC;

REVOKE ALL ON FUNCTION "public"."confirm_media_upload"(uuid, bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."confirm_media_upload"(uuid, bigint, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."confirm_media_upload"(uuid, bigint, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."delete_media_asset"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."delete_media_asset"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."delete_media_asset"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."expire_stale_pending_media"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."expire_stale_pending_media"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."expire_stale_pending_media"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."reserve_media_upload"(uuid, text, text, bigint, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."reserve_media_upload"(uuid, text, text, bigint, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."reserve_media_upload"(uuid, text, text, bigint, text, text) TO "service_role";
