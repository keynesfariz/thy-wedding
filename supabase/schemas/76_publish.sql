-- Only the server may replace a live Version, including for admin JWTs.
CREATE OR REPLACE FUNCTION private.guard_published_version()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated'
    AND NEW.published_design_version_id IS DISTINCT FROM OLD.published_design_version_id
  THEN RAISE insufficient_privilege; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_published_version FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_weddings_live_version
  BEFORE UPDATE OF published_design_version_id, status ON public.weddings
  FOR EACH ROW EXECUTE FUNCTION private.guard_published_version();

CREATE OR REPLACE FUNCTION private.guard_design_lineage()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF NEW.parent_design_id IS DISTINCT FROM OLD.parent_design_id
      OR NEW.root_design_id IS DISTINCT FROM OLD.root_design_id
      OR NEW.wedding_id IS DISTINCT FROM OLD.wedding_id
    THEN RAISE insufficient_privilege; END IF;
    IF NEW.current_version_id IS DISTINCT FROM OLD.current_version_id AND EXISTS (
      SELECT FROM public.generation_runs WHERE design_id=NEW.id AND status='running'
    ) THEN RAISE EXCEPTION 'generation_in_progress' USING ERRCODE='23505'; END IF;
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
REVOKE ALL ON FUNCTION private.guard_design_lineage FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_designs_lineage
  BEFORE UPDATE OF parent_design_id, root_design_id, wedding_id, current_version_id, studio_published_version_id ON public.designs
  FOR EACH ROW EXECUTE FUNCTION private.guard_design_lineage();

CREATE OR REPLACE FUNCTION public.studio_design_locked(p_design_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.designs d JOIN public.designs studio
      ON studio.id IN (d.root_design_id,d.parent_design_id)
    WHERE d.id=p_design_id AND studio.kind='studio' AND studio.studio_price_idr>0
      AND NOT EXISTS (
        SELECT FROM public.wedding_design_entitlements e
        WHERE e.wedding_id=d.wedding_id AND e.studio_design_id=studio.id AND e.billing_status='paid'
      )
  )
$$;
REVOKE ALL ON FUNCTION public.studio_design_locked FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.studio_design_locked TO service_role;

CREATE OR REPLACE FUNCTION public.publish_design_version(
  p_wedding_id uuid, p_design_id uuid, p_version_id uuid, p_actor_id uuid
) RETURNS TABLE (wedding_slug text, replaced uuid, old_listing uuid, new_listing uuid)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  wedding public.weddings;
  v_tier text;
  v_exclusive_status text;
BEGIN
  SELECT * INTO wedding FROM public.weddings WHERE id=p_wedding_id FOR UPDATE;
  PERFORM FROM public.wedding_collaborators
    WHERE wedding_id=p_wedding_id AND user_id=p_actor_id AND role='owner' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Owner only' USING ERRCODE='42501'; END IF;

  SELECT d.tier, d.exclusive_billing_status INTO v_tier, v_exclusive_status
    FROM public.designs d JOIN public.design_versions v ON v.design_id=d.id
    WHERE d.wedding_id=p_wedding_id AND d.id=p_design_id AND v.id=p_version_id FOR SHARE OF d;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  IF NOT wedding.is_paid THEN RAISE EXCEPTION 'Pay to Publish' USING ERRCODE='42501'; END IF;
  IF v_tier = 'exclusive' AND v_exclusive_status <> 'paid' THEN
    RAISE EXCEPTION 'Pay Exclusive Design Upgrade' USING ERRCODE='42501';
  END IF;
  IF public.studio_design_locked(p_design_id) THEN
    RAISE EXCEPTION 'Unlock Studio Design' USING ERRCODE='42501';
  END IF;

  wedding_slug := wedding.slug;
  replaced := wedding.published_design_version_id;
  SELECT design_id INTO old_listing FROM public.public_gallery_designs WHERE design_version_id=replaced;
  UPDATE public.weddings SET status='published', published_at=coalesce(published_at,now()),
    published_design_version_id=p_version_id WHERE id=p_wedding_id;
  SELECT design_id INTO new_listing FROM public.public_gallery_designs WHERE design_version_id=p_version_id;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.publish_design_version FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_design_version TO service_role;
