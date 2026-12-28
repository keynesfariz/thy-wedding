-- Deferred circular foreign keys and Slice 1 non-RPC database triggers

ALTER TABLE public.weddings
  ADD CONSTRAINT weddings_primary_countdown_occasion_id_fkey
  FOREIGN KEY (primary_countdown_occasion_id)
  REFERENCES public.occasions (id)
  ON DELETE SET NULL;

ALTER TABLE public.weddings
  ADD CONSTRAINT weddings_published_design_version_id_fkey
  FOREIGN KEY (published_design_version_id)
  REFERENCES public.design_versions (id);

ALTER TABLE public.weddings
  ADD CONSTRAINT weddings_logo_media_id_fkey
  FOREIGN KEY (logo_media_id)
  REFERENCES public.media_assets (id)
  ON DELETE SET NULL;

ALTER TABLE public.weddings
  ADD CONSTRAINT weddings_hero_media_id_fkey
  FOREIGN KEY (hero_media_id)
  REFERENCES public.media_assets (id)
  ON DELETE SET NULL;

ALTER TABLE public.weddings
  ADD CONSTRAINT weddings_og_image_media_id_fkey
  FOREIGN KEY (og_image_media_id)
  REFERENCES public.media_assets (id)
  ON DELETE SET NULL;

ALTER TABLE public.wedding_features
  ADD CONSTRAINT wedding_features_banner_media_id_fkey
  FOREIGN KEY (banner_media_id)
  REFERENCES public.media_assets (id)
  ON DELETE SET NULL;

ALTER TABLE public.designs
  ADD CONSTRAINT designs_current_version_id_fkey
  FOREIGN KEY (current_version_id)
  REFERENCES public.design_versions (id)
  ON DELETE SET NULL;

ALTER TABLE public.designs
  ADD CONSTRAINT designs_studio_published_version_id_fkey
  FOREIGN KEY (studio_published_version_id)
  REFERENCES public.design_versions (id)
  ON DELETE SET NULL;

-- 1. Auto-create public.profiles on auth.users insert
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    pg_catalog.left(
      COALESCE(
        NEW.raw_user_meta_data ->> 'display_name',
        NEW.raw_user_meta_data ->> 'full_name',
        ''
      ),
      80
    ),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.handle_new_user() TO service_role;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_user();

-- 2. Protect server-managed column on public.profiles
CREATE OR REPLACE FUNCTION private.guard_profiles_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_privileged_actor() THEN
    IF NEW.wallet_credits_balance IS DISTINCT FROM OLD.wallet_credits_balance THEN
      RAISE EXCEPTION 'Cannot directly modify profiles.wallet_credits_balance'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_profiles_update() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.guard_profiles_update() TO authenticated, service_role;

CREATE TRIGGER trg_profiles_guard_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_profiles_update();

-- 3. Post-publish slug lock, server-managed column guard & full publish-gate guard on public.weddings
CREATE OR REPLACE FUNCTION private.assert_wedding_publishable(
  p_wedding_id uuid,
  p_published_design_version_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_design RECORD;
BEGIN
  IF p_published_design_version_id IS NULL THEN
    RAISE EXCEPTION 'Cannot publish wedding without an active design version'
      USING ERRCODE = '42501';
  END IF;

  SELECT d.id, d.tier, d.exclusive_billing_status, d.parent_design_id, d.root_design_id
  INTO v_design
  FROM public.design_versions dv
  JOIN public.designs d ON d.id = dv.design_id
  WHERE dv.id = p_published_design_version_id
    AND d.wedding_id = p_wedding_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cannot publish wedding with a design version not owned by this wedding'
      USING ERRCODE = '42501';
  END IF;

  IF v_design.tier = 'exclusive' AND v_design.exclusive_billing_status <> 'paid' THEN
    RAISE EXCEPTION 'Cannot publish wedding with an unpaid exclusive design'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.designs studio
    WHERE studio.id IN (v_design.root_design_id, v_design.parent_design_id)
      AND studio.kind = 'studio'
      AND studio.studio_price_idr > 0
      AND NOT EXISTS (
        SELECT 1
        FROM public.wedding_design_entitlements e
        WHERE e.wedding_id = p_wedding_id
          AND e.studio_design_id = studio.id
          AND e.billing_status = 'paid'
      )
  ) THEN
    RAISE EXCEPTION 'Cannot publish wedding with an unpaid studio design'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION private.assert_wedding_publishable(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.assert_wedding_publishable(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.guard_weddings_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_privileged_actor() THEN
    IF OLD.published_at IS NOT NULL AND NEW.slug IS DISTINCT FROM OLD.slug THEN
      RAISE EXCEPTION 'Cannot change wedding slug after publication'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.published_at IS NOT NULL AND NEW.published_at IS DISTINCT FROM OLD.published_at THEN
      RAISE EXCEPTION 'Cannot change wedding published_at after publication'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.is_paid IS DISTINCT FROM OLD.is_paid THEN
      RAISE EXCEPTION 'Cannot directly modify weddings.is_paid'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.starter_credits_remaining IS DISTINCT FROM OLD.starter_credits_remaining THEN
      RAISE EXCEPTION 'Cannot directly modify weddings.starter_credits_remaining'
        USING ERRCODE = '42501';
    END IF;

    IF (NEW.status IS DISTINCT FROM OLD.status OR NEW.published_at IS DISTINCT FROM OLD.published_at)
       AND NOT private.is_wedding_owner(OLD.id) THEN
      RAISE EXCEPTION 'Only wedding owners can change publication status'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.status = 'published'
       AND (
         OLD.status IS DISTINCT FROM 'published'
         OR NEW.published_design_version_id IS DISTINCT FROM OLD.published_design_version_id
       ) THEN
      IF NOT OLD.is_paid THEN
        RAISE EXCEPTION 'Cannot publish an unpaid wedding'
          USING ERRCODE = '42501';
      END IF;

      PERFORM private.assert_wedding_publishable(OLD.id, NEW.published_design_version_id);
    END IF;
  END IF;

  IF NEW.status = 'published' AND NEW.published_at IS NULL THEN
    NEW.published_at := COALESCE(OLD.published_at, now());
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_weddings_update() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.guard_weddings_update() TO authenticated, service_role;

CREATE TRIGGER trg_weddings_guard_update
  BEFORE UPDATE ON public.weddings
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_weddings_update();

-- 4. Server-managed & owner-only paid toggle guard on public.wedding_features
CREATE OR REPLACE FUNCTION private.guard_wedding_features_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_privileged_actor() THEN
    IF NEW.billing_status IS DISTINCT FROM OLD.billing_status THEN
      RAISE EXCEPTION 'Cannot directly modify wedding_features.billing_status'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.is_paid_feature IS DISTINCT FROM OLD.is_paid_feature THEN
      RAISE EXCEPTION 'Cannot directly modify wedding_features.is_paid_feature'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.is_paid_feature = true
       AND NEW.enabled IS DISTINCT FROM OLD.enabled
       AND NOT private.is_wedding_owner(OLD.wedding_id) THEN
      RAISE EXCEPTION 'Only wedding owners can toggle paid features'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_wedding_features_update() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.guard_wedding_features_update() TO authenticated, service_role;

CREATE TRIGGER trg_wedding_features_guard_update
  BEFORE UPDATE ON public.wedding_features
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_wedding_features_update();

-- 5. Server-managed & owner-only design column guard on public.designs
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

REVOKE ALL ON FUNCTION private.guard_designs_update() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.guard_designs_update() TO authenticated, service_role;

CREATE TRIGGER trg_designs_guard_update
  BEFORE UPDATE ON public.designs
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_designs_update();

-- 6. Max 10 community Designs per Wedding (exempts Studio Designs)
CREATE OR REPLACE FUNCTION private.enforce_max_designs_per_wedding()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_design_count integer;
BEGIN
  IF NEW.kind = 'community' AND NEW.wedding_id IS NOT NULL THEN
    PERFORM 1
    FROM public.weddings w
    WHERE w.id = NEW.wedding_id
    FOR UPDATE;

    SELECT count(*)::integer
    INTO v_design_count
    FROM public.designs d
    WHERE d.wedding_id = NEW.wedding_id
      AND d.kind = 'community';

    IF v_design_count >= 10 THEN
      RAISE EXCEPTION 'Wedding design limit of 10 reached'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_max_designs_per_wedding() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.enforce_max_designs_per_wedding() TO authenticated, service_role;

CREATE TRIGGER trg_designs_max_per_wedding
  BEFORE INSERT ON public.designs
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_max_designs_per_wedding();

-- 7. Max 50 Design Versions per Design with strictly monotonic version_number
CREATE OR REPLACE FUNCTION private.enforce_design_version_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_max_version integer;
  v_count integer;
BEGIN
  PERFORM 1
  FROM public.designs d
  WHERE d.id = NEW.design_id
  FOR UPDATE;

  SELECT COALESCE(MAX(dv.version_number), 0), count(*)::integer
  INTO v_max_version, v_count
  FROM public.design_versions dv
  WHERE dv.design_id = NEW.design_id;

  IF v_count >= 50 OR v_max_version >= 50 THEN
    RAISE EXCEPTION 'Design version limit of 50 reached'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.version_number IS NULL THEN
    NEW.version_number := v_max_version + 1;
  ELSIF NEW.version_number <> v_max_version + 1 THEN
    RAISE EXCEPTION 'design_versions.version_number must be strictly monotonic (expected %, got %)',
      v_max_version + 1,
      NEW.version_number
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_design_version_insert() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.enforce_design_version_insert() TO authenticated, service_role;

CREATE TRIGGER trg_design_versions_enforce_insert
  BEFORE INSERT ON public.design_versions
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_design_version_insert();

-- 8. Block direct UPDATE and non-cascade DELETE on immutable public.design_versions
CREATE OR REPLACE FUNCTION private.block_design_version_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'design_versions rows are immutable and cannot be updated'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM public.designs d WHERE d.id = OLD.design_id) THEN
      RAISE EXCEPTION 'design_versions rows are immutable and cannot be deleted directly'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.block_design_version_mutation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.block_design_version_mutation() TO authenticated, service_role;

CREATE TRIGGER trg_design_versions_immutable
  BEFORE UPDATE OR DELETE ON public.design_versions
  FOR EACH ROW
  EXECUTE FUNCTION private.block_design_version_mutation();
