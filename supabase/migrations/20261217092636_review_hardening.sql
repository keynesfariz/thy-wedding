SET local check_function_bodies = off;

DROP POLICY "billing_orders_update_authenticated" ON "public"."billing_orders";

DROP POLICY "design_versions_insert_authenticated" ON "public"."design_versions";

CREATE OR REPLACE FUNCTION private.guard_designs_update()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION private.guard_profiles_update()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION private.guard_wedding_features_update()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION private.guard_weddings_update()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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

    IF NEW.status = 'published' AND NOT OLD.is_paid THEN
      RAISE EXCEPTION 'Cannot publish an unpaid wedding'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.is_privileged_actor()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  SELECT current_user IN ('postgres', 'supabase_admin', 'service_role')
    OR private.is_saas_admin();
$function$;

CREATE POLICY "billing_orders_update_authenticated" ON "public"."billing_orders"
  FOR UPDATE
  TO "authenticated"
  USING ((((status = ANY (ARRAY['draft'::text, 'pending_verification'::text])) AND (((wedding_id IS
    NOT NULL) AND (order_kind = ANY (ARRAY['initial_publish'::text, 'delta_upgrade'::text])) AND ( SELECT private.is_wedding_owner(billing_orders.wedding_id) AS is_wedding_owner))
    OR ((wedding_id IS NULL) AND (buyer_user_id = ( SELECT auth.uid() AS uid))))) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((((status = ANY (ARRAY['draft'::text, 'pending_verification'::text, 'cancelled'::text])) AND (paid_at IS NULL) AND (((wedding_id IS
    NOT NULL) AND (order_kind = ANY (ARRAY['initial_publish'::text, 'delta_upgrade'::text])) AND ( SELECT private.is_wedding_owner(billing_orders.wedding_id) AS is_wedding_owner))
    OR ((wedding_id IS NULL) AND (order_kind = 'credit_topup'::text) AND (buyer_user_id = ( SELECT auth.uid() AS uid))))) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

REVOKE ALL ON FUNCTION "private"."is_privileged_actor"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."is_privileged_actor"() TO "authenticated", "service_role";
