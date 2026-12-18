SET local check_function_bodies = off;

DROP FUNCTION "private"."media_links"(jsonb);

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
  FOR link IN SELECT * FROM private.media_placements(doc) LOOP
    PERFORM FROM public.media_assets a
    WHERE a.id=link.asset::uuid AND a.id::text=link.asset AND a.wedding_id=w
      AND a.status='ready' AND a.bucket_id='wedding-media' AND a.category<>'ai_reference'
      AND (a.mime_type IN ('image/png','image/webp')
        OR (a.mime_type='image/jpeg' AND link.kind<>'logo')
        OR (a.mime_type='image/svg+xml' AND a.category='logo' AND link.kind='logo'))
    FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Incompatible wedding media'; END IF;
  END LOOP;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.media_placements (
  doc jsonb
)
  RETURNS TABLE (
    asset        text,
    kind         text,
    placement_id text,
    label        text
  )
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$
  SELECT id, section, section, title FROM (VALUES
    (doc->>'hero_media_id','hero','Hero photo'),
    (doc->>'og_image_media_id','og_image','Social preview'),
    (doc->>'logo_media_id','logo','Wedding logo'),
    (doc#>>'{gifts_config,qris_media_id}','qris','QRIS'),
    (doc->>'banner_media_id','banner:'||(doc->>'feature_key'),initcap(replace(doc->>'feature_key','_',' '))||' banner')
  ) direct(id,section,title) WHERE id IS NOT NULL
  UNION ALL
  SELECT item->>field, section, section||':'||coalesce(item->>'id',pos::text), title||' '||pos
  FROM (VALUES
    (doc->'partners','partner','Partner','photo_media_id'),
    (doc->'entourage','entourage','Entourage member','photo_media_id'),
    (doc->'love_story_items','love_story','Love story','photo_media_id'),
    (doc->'gallery_items','gallery','Gallery photo','media_id'),
    (doc#>'{gifts_config,wishlist_items}','wishlist','Wishlist item','photo_media_id')
  ) sections(items,section,title,field)
  CROSS JOIN LATERAL jsonb_array_elements(nullif(items,'null')) WITH ORDINALITY a(item,pos)
  WHERE item->>field IS NOT NULL
  UNION ALL
  SELECT id, 'dress_code', 'dress_code:'||(doc->>'id')||':'||group_name||':'||pos,
    coalesce(doc->>'title','Default')||' dress code · '||initcap(group_name)||' '||pos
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
DECLARE w uuid; asset text := p_asset_id::text; actual text[];
BEGIN
  SELECT id INTO w FROM public.weddings
    WHERE id=(SELECT wedding_id FROM public.media_assets WHERE id=p_asset_id) FOR UPDATE;
  PERFORM FROM public.media_assets WHERE id=p_asset_id FOR UPDATE;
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
  DELETE FROM public.media_assets a WHERE a.id=p_asset_id AND a.wedding_id=w
    RETURNING a.bucket_id,a.storage_path INTO bucket_id,storage_path;
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing asset'; END IF;
  used_bytes := private.media_usage(w);
  remaining_bytes := 52428800-used_bytes;
  RETURN NEXT;
END;
$function$;

CREATE OR REPLACE FUNCTION public.wedding_media_usage (
  p_wedding_id uuid
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  WITH documents AS (
    SELECT to_jsonb(w) AS doc FROM public.weddings w WHERE id=p_wedding_id
    UNION ALL SELECT to_jsonb(o) FROM public.occasions o WHERE wedding_id=p_wedding_id
    UNION ALL SELECT to_jsonb(f) FROM public.wedding_features f WHERE wedding_id=p_wedding_id
  ), uses AS (
    SELECT asset,jsonb_agg(jsonb_build_object('id',placement_id,'label',label) ORDER BY placement_id) AS placements
    FROM documents CROSS JOIN LATERAL private.media_placements(doc)
    GROUP BY asset
  )
  SELECT coalesce(jsonb_object_agg(asset,placements),'{}') FROM uses;
$function$;

REVOKE ALL ON FUNCTION "private"."media_placements"(jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."media_placements"(jsonb) TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "public"."wedding_media_usage"(uuid) FROM "authenticated";

GRANT EXECUTE ON FUNCTION "public"."wedding_media_usage"(uuid) TO "authenticated";
