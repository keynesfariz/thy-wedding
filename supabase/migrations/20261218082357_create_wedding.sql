SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.create_wedding (
  p_slug             text,
  p_locale           text,
  p_default_timezone text,
  p_partners         jsonb,
  p_title            text,
  p_start_at         timestamp without time zone,
  p_venue_name       text,
  p_display_name     text                        DEFAULT NULL::text,
  p_feature_keys     text[]                      DEFAULT '{}'::text[],
  p_source_design_id uuid                        DEFAULT NULL::uuid,
  p_end_at           timestamp without time zone DEFAULT NULL::timestamp WITHOUT time zone,
  p_until_finish     boolean                     DEFAULT false
)
  RETURNS TABLE (
    wedding_id uuid,
    slug       text,
    design_id  uuid
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  caller uuid := auth.uid();
  occasion uuid;
  version uuid;
  original public.design_versions;
  lineage uuid;
BEGIN
  IF caller IS NULL THEN RAISE insufficient_privilege; END IF;
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_timezone_names WHERE name = p_default_timezone)
    OR jsonb_array_length(p_partners) IS DISTINCT FROM 2
    OR EXISTS (
      SELECT FROM jsonb_array_elements(p_partners) partner,
        unnest(array['full_name','nickname','role_label']) field
      WHERE jsonb_typeof(partner->field) IS DISTINCT FROM 'string'
        OR btrim(partner->>field) = ''
    )
  THEN RAISE EXCEPTION 'Invalid wedding details'; END IF;

  UPDATE public.profiles SET
    display_name = coalesce(nullif(btrim(p_display_name),''), display_name),
    onboarding_completed_at = coalesce(onboarding_completed_at, now())
  WHERE id = caller AND coalesce(nullif(btrim(p_display_name),''), btrim(display_name)) <> '';
  IF NOT FOUND THEN RAISE EXCEPTION 'Display name required'; END IF;

  INSERT INTO public.weddings(slug,locale,default_timezone,partners)
  VALUES(p_slug,p_locale,p_default_timezone,p_partners)
  RETURNING id INTO wedding_id;
  slug := p_slug;
  INSERT INTO public.wedding_collaborators(wedding_id,user_id,role)
  VALUES(wedding_id,caller,'owner');
  INSERT INTO public.wedding_features(wedding_id,feature_key,is_paid_feature,enabled,billing_status,sort_order)
  SELECT wedding_id, key, n > 8, n <= 8 OR coalesce(key = ANY(p_feature_keys),false),
    CASE WHEN n <= 8 THEN 'free' ELSE 'unpaid' END,n-1
  FROM unnest(array['opening_cover','hero','couple_intro','entourage','countdown','occasions','faq','footer',
    'love_story','photo_gallery','video_embed','smart_rsvp','cash_fund_registry','wishes']) WITH ORDINALITY AS f(key,n);

  INSERT INTO public.occasions(wedding_id,title,start_at,end_at,until_finish,venue_name)
  VALUES(wedding_id,btrim(p_title),p_start_at AT TIME ZONE p_default_timezone,
    p_end_at AT TIME ZONE p_default_timezone,p_until_finish,p_venue_name)
  RETURNING id INTO occasion;
  UPDATE public.weddings SET primary_countdown_occasion_id = occasion WHERE id = wedding_id;

  SELECT v.* INTO original FROM public.public_gallery_designs g
    JOIN public.design_versions v ON v.id = g.design_version_id AND v.design_id = g.design_id
    WHERE g.design_id = p_source_design_id AND (g.kind = 'studio' OR g.tier = 'open');
  SELECT coalesce(d.root_design_id,d.id) INTO lineage FROM public.designs d WHERE d.id = original.design_id;
  INSERT INTO public.designs(wedding_id,creator_id,kind,name,parent_design_id,root_design_id)
  VALUES(wedding_id,caller,'community','First design',original.design_id,lineage)
  RETURNING id INTO design_id;
  INSERT INTO public.design_versions(design_id,version_number,source,tokens_json,google_fonts_json,
    sanitized_css,sanitizer_version,created_by)
  VALUES(design_id,1,CASE WHEN original.id IS NULL THEN 'starter' ELSE 'remix' END,
    coalesce(original.tokens_json,'{"background":"#ffffff","foreground":"#222222"}'),
    (SELECT coalesce(jsonb_agg(font),'[]') FROM jsonb_array_elements_text(original.google_fonts_json) font
      WHERE font IN ('Inter','Lora','Playfair Display','Cormorant Garamond','Montserrat','Roboto','Poppins','DM Sans')),
    coalesce(original.sanitized_css,''),coalesce(original.sanitizer_version,'1'),caller)
  RETURNING id INTO version;
  UPDATE public.designs SET current_version_id = version WHERE id = design_id;
  INSERT INTO public.ai_credit_transactions(bucket,wedding_id,delta,reason,actor_user_id)
  VALUES('wedding_starter',wedding_id,5,'wedding_starter_grant',caller);
  RETURN NEXT;
END;
$function$;

REVOKE ALL
  ON FUNCTION "public"."create_wedding"(text, text, text, jsonb, text, timestamp WITHOUT time zone, text, text, text[], uuid, timestamp WITHOUT time zone, boolean)
  FROM PUBLIC, "anon", "service_role";

GRANT EXECUTE
  ON FUNCTION "public"."create_wedding"(text, text, text, jsonb, text, timestamp WITHOUT time zone, text, text, text[], uuid, timestamp WITHOUT time zone, boolean)
  TO "authenticated";

REVOKE ALL
  ON FUNCTION "public"."create_wedding"(text, text, text, jsonb, text, timestamp WITHOUT time zone, text, text, text[], uuid, timestamp WITHOUT time zone, boolean)
  FROM "postgres";

GRANT EXECUTE
  ON FUNCTION "public"."create_wedding"(text, text, text, jsonb, text, timestamp WITHOUT time zone, text, text, text[], uuid, timestamp WITHOUT time zone, boolean)
  TO "postgres";
