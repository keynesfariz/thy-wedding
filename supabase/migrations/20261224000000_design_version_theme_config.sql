-- Persist structured theme settings (ADR 0004) on immutable Design Versions
-- and propagate them through manual saves, AI generation, public invitation
-- projections, and Remixes.

ALTER TABLE public.design_versions
  ADD COLUMN theme_config_json jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.design_versions
  ADD CONSTRAINT design_versions_theme_config_json_object_check
  CHECK (jsonb_typeof(theme_config_json) = 'object');

-- Project theme_config_json on the public invitation shell.
CREATE OR REPLACE FUNCTION public.invitation_public (
  p_slug text
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select to_jsonb(projected) from (
    select w.id,w.slug,w.locale,w.default_timezone,w.hero_media_id,w.logo_media_id,w.og_image_media_id,
      w.opening_cover_enabled,w.logo_adapt_monochrome,w.default_dress_code,w.occasion_labels,
      w.rsvp_deadline,w.wishes_token_only,w.wishes_require_approval,w.published_design_version_id,
      w.partners,w.entourage,w.love_story_items,
      w.gallery_items,w.quote,w.video_embed,d.google_fonts_json,d.theme_config_json,
      case when 'cash_fund_registry'=any(a.features) then w.gifts_config end as gifts_config,
      (select coalesce(jsonb_agg(to_jsonb(metadata)),'[]') from (
        select f.feature_key,f.display_title,f.subtitle,f.nav_label,f.sort_order,f.show_banner,f.banner_media_id
        from public.wedding_features f where f.wedding_id=w.id and f.feature_key=any(a.features)
      ) metadata) as wedding_features
    from public.invitation_availability(p_slug) a join public.weddings w on w.id=a.id
      join public.design_versions d on d.id=w.published_design_version_id
  ) projected
$function$;
REVOKE ALL ON FUNCTION public.invitation_public(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invitation_public(text) TO service_role;

-- Persist theme_config_json on AI generation while preserving #109 (listed = false).
CREATE OR REPLACE FUNCTION public.complete_generation(p_run_id uuid, p_result jsonb)
RETURNS TABLE(saved uuid,replaced uuid,listed boolean) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  r public.generation_runs;
  v_id uuid;
BEGIN
  SELECT d.current_version_id,false INTO replaced,listed
    FROM public.designs d JOIN public.generation_runs g ON g.design_id=d.id
    WHERE g.id=p_run_id FOR UPDATE OF d;
  SELECT * INTO STRICT r FROM public.generation_runs WHERE id=p_run_id AND status='running' FOR UPDATE;
  INSERT INTO public.design_versions(design_id,parent_version_id,created_by,source,summary,prompt_summary,
    tokens_json,google_fonts_json,theme_config_json,raw_css,sanitized_css,sanitizer_version)
  VALUES (r.design_id,r.parent_version_id,r.actor_user_id,'ai',p_result->>'summary',p_result->>'prompt_summary',
    p_result->'tokens_json',p_result->'google_fonts_json',coalesce(p_result->'theme_config_json','{}'::jsonb),
    p_result->>'raw_css',p_result->>'sanitized_css',p_result->>'sanitizer_version') RETURNING id INTO v_id;
  UPDATE public.designs SET current_version_id=v_id,updated_at=now() WHERE id=r.design_id;
  UPDATE public.generation_runs SET status='succeeded',phase='completed',result_version_id=v_id,completed_at=now()
    WHERE id=r.id;
  saved := v_id;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_generation(uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_generation(uuid,jsonb) TO service_role;

-- Persist theme_config_json on manual saves while preserving #109 (listed = false).
CREATE OR REPLACE FUNCTION public.save_manual_version(
  p_design_id uuid, p_actor_id uuid, p_parent_id uuid, p_style jsonb
) RETURNS TABLE(saved uuid,replaced uuid,listed boolean) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  design public.designs;
  version uuid;
BEGIN
  SELECT * INTO STRICT design FROM public.designs WHERE id=p_design_id FOR UPDATE;
  IF design.kind='studio' THEN
    PERFORM 1 FROM auth.users WHERE id=p_actor_id AND raw_app_meta_data->'is_saas_admin'='true'::jsonb FOR SHARE;
  ELSE
    PERFORM 1 FROM public.wedding_collaborators
      WHERE wedding_id=design.wedding_id AND user_id=p_actor_id FOR KEY SHARE;
  END IF;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.design_versions WHERE id=p_parent_id AND design_id=p_design_id) THEN
    RAISE EXCEPTION 'invalid_parent' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.design_versions(design_id,parent_version_id,created_by,source,
    tokens_json,google_fonts_json,theme_config_json,raw_css,sanitized_css,sanitizer_version)
  VALUES (p_design_id,p_parent_id,p_actor_id,'manual',p_style->'tokens',p_style->'googleFonts',
    coalesce(p_style->'themeConfig','{}'::jsonb),p_style->>'rawCss',p_style->>'sanitizedCss',p_style->>'sanitizerVersion')
  RETURNING id INTO version;
  UPDATE public.designs SET current_version_id=version,updated_at=now() WHERE id=p_design_id;
  RETURN QUERY SELECT version,design.current_version_id,false;
END;
$$;
REVOKE ALL ON FUNCTION public.save_manual_version(uuid,uuid,uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_manual_version(uuid,uuid,uuid,jsonb) TO service_role;

-- Copy theme_config_json on Remix while preserving #109 studio_published_version_id resolution.
CREATE OR REPLACE FUNCTION public.create_remix_design (
  p_source_design_id  uuid,
  p_target_wedding_id uuid,
  p_name              text DEFAULT NULL::text,
  p_actor_user_id     uuid DEFAULT NULL::uuid
)
  RETURNS TABLE (
    design_id              uuid,
    design_version_id      uuid,
    wedding_id             uuid,
    studio_unlock_required boolean,
    studio_design_id       uuid,
    studio_price_idr       bigint
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
DECLARE
  v_is_privileged boolean := pg_catalog.current_setting('role', true)
    IN ('service_role', 'postgres', 'supabase_admin', 'none');
  v_actor_id uuid;
  v_source public.designs;
  v_source_version_id uuid;
  v_source_version public.design_versions;
  v_parent_design_id uuid;
  v_root_design_id uuid;
  v_design_name text;
  v_new_design_id uuid;
  v_new_version_id uuid;
  v_studio_design_id uuid;
  v_studio_price_idr bigint := 0;
  v_studio_unlock_required boolean := false;
BEGIN
  IF v_is_privileged THEN
    v_actor_id := COALESCE(auth.uid(), p_actor_user_id);
    IF v_actor_id IS NULL THEN
      RAISE EXCEPTION 'actor_user_id is required'
        USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.wedding_collaborators wc
      WHERE wc.wedding_id = p_target_wedding_id
        AND wc.user_id = v_actor_id
    ) THEN
      RAISE EXCEPTION 'Only wedding collaborators can remix a design into this wedding'
        USING ERRCODE = '42501';
    END IF;
  ELSE
    v_actor_id := auth.uid();
    IF v_actor_id IS NULL THEN
      RAISE EXCEPTION 'Authentication required'
        USING ERRCODE = '42501';
    END IF;

    IF NOT private.is_wedding_member(p_target_wedding_id) THEN
      RAISE EXCEPTION 'Only wedding collaborators can remix a design into this wedding'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  PERFORM 1
  FROM public.weddings w
  WHERE w.id = p_target_wedding_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target wedding not found'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT *
  INTO v_source
  FROM public.designs d
  WHERE d.id = p_source_design_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source design not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_source.kind = 'studio' THEN
    IF NOT v_source.studio_published OR v_source.studio_published_version_id IS NULL THEN
      RAISE EXCEPTION 'Source studio design is not published and cannot be remixed'
        USING ERRCODE = '42501';
    END IF;
    v_source_version_id := v_source.studio_published_version_id;
  ELSIF v_source.kind = 'community' THEN
    IF v_source.tier <> 'open' THEN
      RAISE EXCEPTION 'Exclusive community designs cannot be remixed'
        USING ERRCODE = '42501';
    END IF;

    IF v_source.wedding_id IS NULL THEN
      RAISE EXCEPTION 'Source community design is not published and cannot be remixed'
        USING ERRCODE = '42501';
    END IF;

    SELECT w.published_design_version_id
    INTO v_source_version_id
    FROM public.weddings w
    JOIN public.design_versions dv
      ON dv.id = w.published_design_version_id
     AND dv.design_id = v_source.id
    WHERE w.id = v_source.wedding_id
      AND w.status = 'published';

    IF NOT FOUND OR v_source_version_id IS NULL THEN
      RAISE EXCEPTION 'Source community design is not published and cannot be remixed'
        USING ERRCODE = '42501';
    END IF;
  ELSE
    RAISE EXCEPTION 'Source design is not eligible for remix'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_source_version
  FROM public.design_versions dv
  WHERE dv.id = v_source_version_id
    AND dv.design_id = v_source.id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source design version not found'
      USING ERRCODE = 'P0002';
  END IF;

  v_parent_design_id := v_source.id;
  v_root_design_id := COALESCE(v_source.root_design_id, v_source.id);
  v_design_name := pg_catalog.left(
    COALESCE(NULLIF(pg_catalog.btrim(p_name), ''), v_source.name || ' Remix'),
    100
  );

  INSERT INTO public.designs (
    wedding_id,
    creator_id,
    kind,
    name,
    tier,
    exclusive_billing_status,
    showcase_in_gallery,
    parent_design_id,
    root_design_id,
    remix_count
  )
  VALUES (
    p_target_wedding_id,
    v_actor_id,
    'community',
    v_design_name,
    'open',
    'none',
    false,
    v_parent_design_id,
    v_root_design_id,
    0
  )
  RETURNING id INTO v_new_design_id;

  INSERT INTO public.design_versions (
    design_id,
    version_number,
    parent_version_id,
    source,
    summary,
    prompt_summary,
    tokens_json,
    google_fonts_json,
    theme_config_json,
    sanitized_css,
    raw_css,
    sanitizer_version,
    created_by
  )
  VALUES (
    v_new_design_id,
    1,
    NULL,
    'remix',
    'Remixed from ' || v_source.name,
    NULL,
    v_source_version.tokens_json,
    v_source_version.google_fonts_json,
    v_source_version.theme_config_json,
    v_source_version.sanitized_css,
    NULL,
    v_source_version.sanitizer_version,
    v_actor_id
  )
  RETURNING id INTO v_new_version_id;

  UPDATE public.designs
  SET current_version_id = v_new_version_id
  WHERE id = v_new_design_id;

  SELECT s.id, s.studio_price_idr
  INTO v_studio_design_id, v_studio_price_idr
  FROM public.designs s
  WHERE s.id IN (v_root_design_id, v_parent_design_id)
    AND s.kind = 'studio'
    AND s.studio_price_idr > 0
  LIMIT 1;

  IF v_studio_design_id IS NOT NULL THEN
    v_studio_unlock_required := NOT EXISTS (
      SELECT 1
      FROM public.wedding_design_entitlements e
      WHERE e.wedding_id = p_target_wedding_id
        AND e.studio_design_id = v_studio_design_id
        AND e.billing_status = 'paid'
    );
  ELSE
    v_studio_price_idr := 0;
    v_studio_unlock_required := false;
  END IF;

  design_id := v_new_design_id;
  design_version_id := v_new_version_id;
  wedding_id := p_target_wedding_id;
  studio_unlock_required := v_studio_unlock_required;
  studio_design_id := v_studio_design_id;
  studio_price_idr := v_studio_price_idr;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."create_remix_design"(uuid, uuid, text, uuid) FROM PUBLIC, "anon";
GRANT EXECUTE ON FUNCTION "public"."create_remix_design"(uuid, uuid, text, uuid) TO "authenticated", "postgres", "service_role";
