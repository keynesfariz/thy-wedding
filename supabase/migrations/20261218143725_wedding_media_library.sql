SET local check_function_bodies = off;

DROP TRIGGER "trg_retire_qris" ON "public"."weddings";

DROP FUNCTION "private"."retire_qris"();

DROP FUNCTION "public"."delete_media_asset"(uuid);

CREATE OR REPLACE FUNCTION private.guard_wedding_media()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE doc jsonb := to_jsonb(NEW);
  w uuid := coalesce(doc->>'wedding_id',doc->>'id')::uuid;
  link record;
BEGIN
  FOR link IN SELECT * FROM private.media_links(doc) LOOP
    PERFORM FROM public.media_assets a
    WHERE a.id=link.asset::uuid AND a.id::text=link.asset AND a.wedding_id=w
      AND a.status='ready' AND a.bucket_id='wedding-media' AND a.category<>'ai_reference'
      AND (a.mime_type IN ('image/png','image/webp')
        OR (a.mime_type='image/jpeg' AND link.placement<>'Wedding logo')
        OR (a.mime_type='image/svg+xml' AND a.category='logo' AND link.placement='Wedding logo'))
    FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Incompatible wedding media'; END IF;
  END LOOP;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.media_links (
  doc jsonb
)
  RETURNS TABLE (
    asset     text,
    placement text
  )
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$
  SELECT id, label FROM (VALUES
    (doc->>'hero_media_id','Hero photo'),
    (doc->>'og_image_media_id','Social preview'),
    (doc->>'logo_media_id','Wedding logo'),
    (doc#>>'{gifts_config,qris_media_id}','QRIS'),
    (doc->>'banner_media_id',initcap(replace(doc->>'feature_key','_',' '))||' banner')
  ) direct(id,label) WHERE id IS NOT NULL
  UNION ALL
  SELECT item->>field, label||' '||pos FROM (VALUES
    (doc->'partners','Partner','photo_media_id'),
    (doc->'entourage','Entourage member','photo_media_id'),
    (doc->'love_story_items','Love story','photo_media_id'),
    (doc->'gallery_items','Gallery photo','media_id'),
    (doc#>'{gifts_config,wishlist_items}','Wishlist item','photo_media_id')
  ) sections(items,label,field)
  CROSS JOIN LATERAL jsonb_array_elements(nullif(items,'null')) WITH ORDINALITY a(item,pos)
  WHERE item->>field IS NOT NULL
  UNION ALL
  SELECT id, coalesce(doc->>'title','Default')||' dress code · '||initcap(group_name)||' '||pos
  FROM (VALUES ('women'),('men')) groups(group_name)
  CROSS JOIN LATERAL jsonb_array_elements_text(
    coalesce(doc->'default_dress_code',doc->'dress_code')->group_name->'photo_media_ids'
  ) WITH ORDINALITY a(id,pos);
$function$;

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
DECLARE w uuid; asset text := p_asset_id::text; actual jsonb;
BEGIN
  SELECT id INTO w FROM public.weddings
    WHERE id=(SELECT wedding_id FROM public.media_assets WHERE id=p_asset_id) FOR UPDATE;
  PERFORM FROM public.media_assets WHERE id=p_asset_id FOR UPDATE;
  actual := coalesce(public.wedding_media_usage(w)->asset,'[]');
  IF (p_confirmed_uses IS NULL AND jsonb_array_length(actual)>1)
    OR (p_confirmed_uses IS NOT NULL AND actual IS DISTINCT FROM to_jsonb(p_confirmed_uses)) THEN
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
  DELETE FROM public.media_assets a WHERE a.id=p_asset_id AND a.wedding_id=w
    RETURNING a.bucket_id,a.storage_path INTO bucket_id,storage_path;
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing asset'; END IF;
  used_bytes := private.media_usage(w);
  remaining_bytes := 52428800-used_bytes;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."delete_media_asset"(uuid, text[]) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.wedding_media_usage (
  p_wedding_id uuid
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  WITH documents AS (
    SELECT to_jsonb(w) AS doc FROM public.weddings w WHERE id=p_wedding_id
    UNION ALL SELECT to_jsonb(o) FROM public.occasions o WHERE wedding_id=p_wedding_id
    UNION ALL SELECT to_jsonb(f) FROM public.wedding_features f WHERE wedding_id=p_wedding_id
  ), uses AS (
    SELECT asset,jsonb_agg(placement ORDER BY placement) AS labels
    FROM documents CROSS JOIN LATERAL private.media_links(doc)
    GROUP BY asset
  )
  SELECT coalesce(jsonb_object_agg(asset,labels),'{}') FROM uses;
$function$;

REVOKE ALL ON FUNCTION "public"."wedding_media_usage"(uuid) FROM PUBLIC, "anon", "authenticated";

CREATE TRIGGER guard_occasion_media
  BEFORE INSERT OR UPDATE OF wedding_id, dress_code ON public.occasions
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_wedding_media();

CREATE TRIGGER guard_feature_media
  BEFORE INSERT OR UPDATE OF wedding_id, banner_media_id ON public.wedding_features
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_wedding_media();

CREATE TRIGGER guard_content_media
  BEFORE INSERT OR UPDATE OF hero_media_id,
    og_image_media_id, logo_media_id, partners, entourage, love_story_items, gallery_items, gifts_config, default_dress_code ON public.weddings
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_wedding_media();

REVOKE ALL ON FUNCTION "private"."guard_wedding_media"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."media_links"(jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION "public"."delete_media_asset"(uuid, text[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."delete_media_asset"(uuid, text[]) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."delete_media_asset"(uuid, text[]) TO "service_role";

REVOKE ALL ON FUNCTION "public"."wedding_media_usage"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."wedding_media_usage"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."wedding_media_usage"(uuid) TO "service_role";
