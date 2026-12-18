-- Labels may repeat or change. Identify placements by their section and
-- persistent row ID, using positions only for fixed slots or legacy rows.
CREATE FUNCTION private.media_placements(doc jsonb)
RETURNS TABLE(asset text, kind text, placement_id text, label text)
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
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
$$;

CREATE FUNCTION public.wedding_media_usage(p_wedding_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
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
$$;

-- Lock through commit so a concurrent delete cannot strand a JSON reference.
CREATE FUNCTION private.guard_wedding_media() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
$$;
REVOKE ALL ON FUNCTION private.media_placements(jsonb), private.guard_wedding_media(),
  public.wedding_media_usage(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.media_placements(jsonb), public.wedding_media_usage(uuid)
  TO authenticated,service_role;

CREATE TRIGGER guard_content_media BEFORE INSERT OR UPDATE OF hero_media_id,og_image_media_id,
  logo_media_id,partners,entourage,love_story_items,gallery_items,gifts_config,default_dress_code
  ON public.weddings FOR EACH ROW EXECUTE FUNCTION private.guard_wedding_media();
CREATE TRIGGER guard_occasion_media BEFORE INSERT OR UPDATE OF wedding_id,dress_code
  ON public.occasions FOR EACH ROW EXECUTE FUNCTION private.guard_wedding_media();
CREATE TRIGGER guard_feature_media BEFORE INSERT OR UPDATE OF wedding_id,banner_media_id
  ON public.wedding_features FOR EACH ROW EXECUTE FUNCTION private.guard_wedding_media();
