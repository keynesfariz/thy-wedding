-- Separate a Studio Design's working version (current_version_id) from its
-- explicitly published Shared Gallery version (studio_published_version_id).

ALTER TABLE public.designs
  ADD COLUMN studio_published_version_id uuid;

ALTER TABLE public.designs
  ADD CONSTRAINT designs_studio_published_version_id_fkey
  FOREIGN KEY (studio_published_version_id)
  REFERENCES public.design_versions (id)
  ON DELETE SET NULL;

ALTER TABLE public.designs
  ADD CONSTRAINT designs_studio_published_version_kind_check
  CHECK (kind = 'studio' OR studio_published_version_id IS NULL);

CREATE INDEX designs_studio_published_version_id_idx
  ON public.designs (studio_published_version_id)
  WHERE studio_published_version_id IS NOT NULL;

-- Backfill currently listed Studio Designs without changing their visible version.
UPDATE public.designs
SET studio_published_version_id = current_version_id
WHERE kind = 'studio'
  AND studio_published = true
  AND current_version_id IS NOT NULL
  AND studio_published_version_id IS NULL;

-- Protect studio_published_version_id from non-privileged updates.
CREATE OR REPLACE FUNCTION private.guard_designs_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_privileged_actor() THEN
    IF NEW.wedding_id IS DISTINCT FROM OLD.wedding_id THEN
      RAISE EXCEPTION 'Cannot move a design to a different wedding'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.exclusive_billing_status IS DISTINCT FROM OLD.exclusive_billing_status THEN
      RAISE EXCEPTION 'Cannot directly modify designs.exclusive_billing_status'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.remix_count IS DISTINCT FROM OLD.remix_count THEN
      RAISE EXCEPTION 'Cannot directly modify designs.remix_count'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.kind IS DISTINCT FROM OLD.kind
       OR NEW.studio_published IS DISTINCT FROM OLD.studio_published
       OR NEW.studio_published_version_id IS DISTINCT FROM OLD.studio_published_version_id
       OR NEW.studio_price_idr IS DISTINCT FROM OLD.studio_price_idr THEN
      RAISE EXCEPTION 'Cannot directly modify studio design attributes'
        USING ERRCODE = '42501';
    END IF;

    IF (NEW.tier IS DISTINCT FROM OLD.tier OR NEW.showcase_in_gallery IS DISTINCT FROM OLD.showcase_in_gallery)
       AND (OLD.wedding_id IS NULL OR NOT private.is_wedding_owner(OLD.wedding_id)) THEN
      RAISE EXCEPTION 'Only wedding owners can change design tier or gallery showcase'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Ensure studio_published_version_id always references a version belonging to the same design.
CREATE OR REPLACE FUNCTION private.guard_design_lineage()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF NEW.parent_design_id IS DISTINCT FROM OLD.parent_design_id
      OR NEW.root_design_id IS DISTINCT FROM OLD.root_design_id
      OR NEW.wedding_id IS DISTINCT FROM OLD.wedding_id
    THEN RAISE insufficient_privilege; END IF;
    IF NEW.current_version_id IS DISTINCT FROM OLD.current_version_id AND NOT EXISTS (
      SELECT FROM public.design_versions WHERE id=NEW.current_version_id AND design_id=NEW.id
    ) THEN RAISE insufficient_privilege; END IF;
    IF NEW.studio_published_version_id IS NOT NULL
      AND NEW.studio_published_version_id IS DISTINCT FROM OLD.studio_published_version_id
      AND NOT EXISTS (
        SELECT FROM public.design_versions WHERE id=NEW.studio_published_version_id AND design_id=NEW.id
      ) THEN RAISE insufficient_privilege; END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_designs_lineage ON public.designs;
CREATE TRIGGER trg_designs_lineage
  BEFORE UPDATE OF parent_design_id, root_design_id, wedding_id, current_version_id, studio_published_version_id ON public.designs
  FOR EACH ROW EXECUTE FUNCTION private.guard_design_lineage();

-- Block non-admin community inserts from setting studio_published_version_id.
DROP POLICY "designs_insert_authenticated" ON public.designs;
CREATE POLICY "designs_insert_authenticated"
  ON public.designs FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      kind = 'community'
      AND wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
      AND exclusive_billing_status IN ('none', 'unpaid')
      AND remix_count = 0
      AND studio_published = false
      AND studio_published_version_id IS NULL
      AND studio_price_idr = 0
      AND (
        (tier = 'open' AND showcase_in_gallery = false)
        OR (SELECT private.is_wedding_owner(wedding_id))
      )
    )
    OR (SELECT private.is_saas_admin())
  );

-- Switch Shared Gallery projection to use studio_published_version_id for Studio Designs.
CREATE OR REPLACE VIEW public.public_gallery_designs
WITH (security_invoker = true) AS
SELECT
  d.id AS design_id,
  d.studio_published_version_id AS design_version_id,
  d.kind,
  d.name,
  d.tier,
  d.studio_price_idr,
  d.remix_count,
  p.display_name AS creator_display_name,
  p.avatar_url AS creator_avatar_url,
  d.updated_at AS published_at
FROM public.designs d
JOIN public.design_versions dv
  ON dv.id = d.studio_published_version_id
 AND dv.design_id = d.id
LEFT JOIN public.profiles p ON p.id = d.creator_id
WHERE d.kind = 'studio'
  AND d.studio_published = true
  AND d.studio_published_version_id IS NOT NULL
UNION ALL
SELECT
  d.id AS design_id,
  w.published_design_version_id AS design_version_id,
  d.kind,
  d.name,
  d.tier,
  d.studio_price_idr,
  d.remix_count,
  p.display_name AS creator_display_name,
  p.avatar_url AS creator_avatar_url,
  w.published_at AS published_at
FROM public.designs d
JOIN public.weddings w ON w.id = d.wedding_id
JOIN public.design_versions dv
  ON dv.id = w.published_design_version_id
 AND dv.design_id = d.id
LEFT JOIN public.profiles p ON p.id = d.creator_id
WHERE d.kind = 'community'
  AND w.status = 'published'
  AND w.published_design_version_id IS NOT NULL
  AND (
    d.tier = 'open'
    OR (d.tier = 'exclusive' AND d.showcase_in_gallery = true)
  );

REVOKE ALL ON public.public_gallery_designs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_gallery_designs TO service_role;

-- Working saves and AI generations never alter the public Studio Design version.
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
    tokens_json,google_fonts_json,raw_css,sanitized_css,sanitizer_version)
  VALUES (r.design_id,r.parent_version_id,r.actor_user_id,'ai',p_result->>'summary',p_result->>'prompt_summary',
    p_result->'tokens_json',p_result->'google_fonts_json',p_result->>'raw_css',p_result->>'sanitized_css',
    p_result->>'sanitizer_version') RETURNING id INTO v_id;
  UPDATE public.designs SET current_version_id=v_id,updated_at=now() WHERE id=r.design_id;
  UPDATE public.generation_runs SET status='succeeded',phase='completed',result_version_id=v_id,completed_at=now()
    WHERE id=r.id;
  saved := v_id;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_generation(uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_generation(uuid,jsonb) TO service_role;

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
    tokens_json,google_fonts_json,raw_css,sanitized_css,sanitizer_version)
  VALUES (p_design_id,p_parent_id,p_actor_id,'manual',p_style->'tokens',p_style->'googleFonts',
    p_style->>'rawCss',p_style->>'sanitizedCss',p_style->>'sanitizerVersion')
  RETURNING id INTO version;
  UPDATE public.designs SET current_version_id=version,updated_at=now() WHERE id=p_design_id;
  RETURN QUERY SELECT version,design.current_version_id,false;
END;
$$;
REVOKE ALL ON FUNCTION public.save_manual_version(uuid,uuid,uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_manual_version(uuid,uuid,uuid,jsonb) TO service_role;

-- Remixes of Studio Designs copy studio_published_version_id, never the private working version.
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
GRANT EXECUTE ON FUNCTION "public"."create_remix_design"(uuid, uuid, text, uuid) TO "authenticated", "postgres", "service_role";
