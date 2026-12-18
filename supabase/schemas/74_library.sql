-- One row per placement, including repeated uses in a single section.
CREATE FUNCTION private.media_links(doc jsonb)
RETURNS TABLE(asset text, placement text) LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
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
$$;

CREATE FUNCTION public.wedding_media_usage(p_wedding_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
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
$$;

-- Lock through commit so a concurrent delete cannot strand a JSON reference.
CREATE FUNCTION private.guard_wedding_media() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
$$;
REVOKE ALL ON FUNCTION private.media_links(jsonb), private.guard_wedding_media(),
  public.wedding_media_usage(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.wedding_media_usage(uuid) TO service_role;

CREATE TRIGGER guard_content_media BEFORE INSERT OR UPDATE OF hero_media_id,og_image_media_id,
  logo_media_id,partners,entourage,love_story_items,gallery_items,gifts_config,default_dress_code
  ON public.weddings FOR EACH ROW EXECUTE FUNCTION private.guard_wedding_media();
CREATE TRIGGER guard_occasion_media BEFORE INSERT OR UPDATE OF wedding_id,dress_code
  ON public.occasions FOR EACH ROW EXECUTE FUNCTION private.guard_wedding_media();
CREATE TRIGGER guard_feature_media BEFORE INSERT OR UPDATE OF wedding_id,banner_media_id
  ON public.wedding_features FOR EACH ROW EXECUTE FUNCTION private.guard_wedding_media();
