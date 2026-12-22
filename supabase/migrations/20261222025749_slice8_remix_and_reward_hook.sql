SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION private.award_remix_reward_if_eligible (
  p_wedding_id uuid
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  v_wedding public.weddings;
  v_active_design public.designs;
  v_parent_design public.designs;
  v_tx_id uuid;
BEGIN
  SELECT *
  INTO v_wedding
  FROM public.weddings w
  WHERE w.id = p_wedding_id;

  IF NOT FOUND
     OR v_wedding.status <> 'published'
     OR v_wedding.is_paid IS DISTINCT FROM true
     OR v_wedding.published_design_version_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT d.*
  INTO v_active_design
  FROM public.design_versions dv
  JOIN public.designs d ON d.id = dv.design_id
  WHERE dv.id = v_wedding.published_design_version_id
    AND d.wedding_id = p_wedding_id;

  IF NOT FOUND OR v_active_design.parent_design_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT d.*
  INTO v_parent_design
  FROM public.designs d
  WHERE d.id = v_active_design.parent_design_id;

  IF NOT FOUND
     OR v_parent_design.kind <> 'community'
     OR v_parent_design.creator_id IS NULL THEN
    RETURN false;
  END IF;

  IF v_parent_design.creator_id = v_active_design.creator_id
     OR EXISTS (
       SELECT 1
       FROM public.wedding_collaborators wc
       WHERE wc.wedding_id = p_wedding_id
         AND wc.user_id = v_parent_design.creator_id
     ) THEN
    RETURN false;
  END IF;

  INSERT INTO public.ai_credit_transactions (
    bucket,
    user_id,
    wedding_id,
    delta,
    reason,
    source_design_id,
    remixing_wedding_id,
    actor_user_id,
    note
  )
  VALUES (
    'user_wallet',
    v_parent_design.creator_id,
    NULL,
    1,
    'remix_reward',
    v_parent_design.id,
    p_wedding_id,
    v_active_design.creator_id,
    'Remix reward for ' || v_parent_design.name
  )
  ON CONFLICT (source_design_id, remixing_wedding_id)
    WHERE reason = 'remix_reward'
  DO NOTHING
  RETURNING id INTO v_tx_id;

  IF v_tx_id IS NULL THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.profiles p
  WHERE p.id = v_parent_design.creator_id
  FOR UPDATE;

  UPDATE public.profiles
  SET wallet_credits_balance = wallet_credits_balance + 1
  WHERE id = v_parent_design.creator_id;

  PERFORM 1
  FROM public.designs d
  WHERE d.id = v_parent_design.id
  FOR UPDATE;

  UPDATE public.designs
  SET remix_count = remix_count + 1
  WHERE id = v_parent_design.id;

  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION private.trg_weddings_award_remix_reward()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF NEW.status = 'published'
     AND NEW.is_paid = true
     AND NEW.published_design_version_id IS NOT NULL
     AND (
       OLD.status IS DISTINCT FROM 'published'
       OR OLD.is_paid IS DISTINCT FROM true
       OR OLD.published_design_version_id IS DISTINCT FROM NEW.published_design_version_id
     ) THEN
    PERFORM private.award_remix_reward_if_eligible(NEW.id);
  END IF;

  RETURN NEW;
END;
$function$;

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
    IF NOT v_source.studio_published OR v_source.current_version_id IS NULL THEN
      RAISE EXCEPTION 'Source studio design is not published and cannot be remixed'
        USING ERRCODE = '42501';
    END IF;
    v_source_version_id := v_source.current_version_id;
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

CREATE TRIGGER trg_weddings_award_remix_reward
  AFTER UPDATE OF status, is_paid, published_design_version_id ON public.weddings
  FOR EACH ROW
  EXECUTE FUNCTION private.trg_weddings_award_remix_reward();

REVOKE ALL ON FUNCTION "private"."award_remix_reward_if_eligible"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."award_remix_reward_if_eligible"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "private"."trg_weddings_award_remix_reward"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."trg_weddings_award_remix_reward"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."create_remix_design"(uuid, uuid, text, uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."create_remix_design"(uuid, uuid, text, uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."create_remix_design"(uuid, uuid, text, uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."create_remix_design"(uuid, uuid, text, uuid) TO "service_role";
