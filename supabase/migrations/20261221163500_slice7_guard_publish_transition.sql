-- Only re-evaluate publish-gate prerequisites on transition into 'published'
-- or when changing published_design_version_id, so routine settings updates
-- on already-live Weddings (e.g. WhatsApp template or Wishes settings) succeed.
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
