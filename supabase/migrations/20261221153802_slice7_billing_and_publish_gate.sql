SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION private.assert_wedding_publishable (
  p_wedding_id                  uuid,
  p_published_design_version_id uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION private.guard_published_version()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF current_user = 'authenticated'
    AND NEW.published_design_version_id IS DISTINCT FROM OLD.published_design_version_id
  THEN RAISE insufficient_privilege; END IF;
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

    IF NEW.status = 'published' THEN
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
$function$;

CREATE OR REPLACE FUNCTION private.is_admin_or_service_caller()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  SELECT pg_catalog.current_setting('role', true) IN ('service_role', 'postgres', 'supabase_admin', 'none')
    OR private.is_saas_admin();
$function$;

CREATE OR REPLACE FUNCTION public.admin_adjust_user_credits (
  p_bucket      text,
  p_delta       integer,
  p_reason      text,
  p_note        text,
  p_user_id     uuid    DEFAULT NULL::uuid,
  p_wedding_id  uuid    DEFAULT NULL::uuid,
  p_recorded_by uuid    DEFAULT NULL::uuid
)
  RETURNS TABLE (
    transaction_id     uuid,
    payment_history_id uuid,
    new_balance        integer
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
DECLARE
  v_recorded_by uuid := COALESCE(auth.uid(), p_recorded_by);
  v_current_balance integer;
  v_new_balance integer;
  v_tx_id uuid;
  v_payment_history_id uuid;
  v_note text := pg_catalog.btrim(COALESCE(p_note, ''));
BEGIN
  IF NOT private.is_admin_or_service_caller() THEN
    RAISE EXCEPTION 'Only SaaS Admins can adjust credits'
      USING ERRCODE = '42501';
  END IF;

  IF v_recorded_by IS NULL THEN
    RAISE EXCEPTION 'recorded_by user id is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_bucket NOT IN ('user_wallet', 'wedding_starter') THEN
    RAISE EXCEPTION 'Invalid credit bucket: %', COALESCE(p_bucket, '<null>')
      USING ERRCODE = '22023';
  END IF;

  IF p_delta IS NULL OR p_delta = 0 THEN
    RAISE EXCEPTION 'Credit adjustment delta must be non-zero'
      USING ERRCODE = '22023';
  END IF;

  IF p_reason NOT IN ('admin_grant', 'admin_adjustment') THEN
    RAISE EXCEPTION 'Invalid admin credit reason: %', COALESCE(p_reason, '<null>')
      USING ERRCODE = '22023';
  END IF;

  IF v_note = '' THEN
    RAISE EXCEPTION 'note is required for credit adjustments'
      USING ERRCODE = '22023';
  END IF;

  IF p_bucket = 'user_wallet' THEN
    IF p_user_id IS NULL THEN
      RAISE EXCEPTION 'user_id is required for user_wallet credit adjustments'
        USING ERRCODE = '22023';
    END IF;

    SELECT p.wallet_credits_balance
    INTO v_current_balance
    FROM public.profiles p
    WHERE p.id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'User profile not found'
        USING ERRCODE = 'P0002';
    END IF;

    v_new_balance := v_current_balance + p_delta;

    IF v_new_balance < 0 THEN
      RAISE EXCEPTION 'Resulting wallet credit balance cannot be negative'
        USING ERRCODE = '23514';
    END IF;

    UPDATE public.profiles
    SET wallet_credits_balance = v_new_balance
    WHERE id = p_user_id;

    INSERT INTO public.ai_credit_transactions (
      bucket,
      wedding_id,
      user_id,
      delta,
      reason,
      actor_user_id,
      note
    )
    VALUES (
      'user_wallet',
      p_wedding_id,
      p_user_id,
      p_delta,
      p_reason,
      v_recorded_by,
      v_note
    )
    RETURNING id INTO v_tx_id;
  ELSE
    IF p_wedding_id IS NULL THEN
      RAISE EXCEPTION 'wedding_id is required for wedding_starter credit adjustments'
        USING ERRCODE = '22023';
    END IF;

    SELECT w.starter_credits_remaining
    INTO v_current_balance
    FROM public.weddings w
    WHERE w.id = p_wedding_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Wedding not found'
        USING ERRCODE = 'P0002';
    END IF;

    v_new_balance := v_current_balance + p_delta;

    IF v_new_balance < 0 THEN
      RAISE EXCEPTION 'Resulting wedding starter credit balance cannot be negative'
        USING ERRCODE = '23514';
    END IF;

    UPDATE public.weddings
    SET starter_credits_remaining = v_new_balance
    WHERE id = p_wedding_id;

    INSERT INTO public.ai_credit_transactions (
      bucket,
      wedding_id,
      user_id,
      delta,
      reason,
      actor_user_id,
      note
    )
    VALUES (
      'wedding_starter',
      p_wedding_id,
      p_user_id,
      p_delta,
      p_reason,
      v_recorded_by,
      v_note
    )
    RETURNING id INTO v_tx_id;
  END IF;

  INSERT INTO public.payment_histories (
    wedding_id,
    entry_type,
    amount_idr,
    payment_method,
    admin_notes,
    recorded_by
  )
  VALUES (
    p_wedding_id,
    'adjustment',
    0,
    'admin_credit_adjustment',
    pg_catalog.format(
      '[%s %s%s] %s',
      p_bucket,
      CASE WHEN p_delta > 0 THEN '+' ELSE '' END,
      p_delta,
      v_note
    ),
    v_recorded_by
  )
  RETURNING id INTO v_payment_history_id;

  transaction_id := v_tx_id;
  payment_history_id := v_payment_history_id;
  new_balance := v_new_balance;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."admin_adjust_user_credits"(text, integer, text, text, uuid, uuid, uuid) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.admin_record_payment_adjustment (
  p_entry_type            text,
  p_amount_idr            bigint,
  p_payment_method        text,
  p_admin_notes           text,
  p_wedding_id            uuid    DEFAULT NULL::uuid,
  p_billing_order_id      uuid    DEFAULT NULL::uuid,
  p_reference_code        text    DEFAULT NULL::text,
  p_mark_order_refunded   boolean DEFAULT false,
  p_revert_wedding_unpaid boolean DEFAULT false,
  p_recorded_by           uuid    DEFAULT NULL::uuid
)
  RETURNS TABLE (
    payment_history_id uuid,
    wedding_id         uuid,
    wedding_slug       text,
    billing_order_id   uuid
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
DECLARE
  v_recorded_by uuid := COALESCE(auth.uid(), p_recorded_by);
  v_order public.billing_orders;
  v_wedding public.weddings;
  v_target_wedding_id uuid;
  v_slug text;
  v_payment_history_id uuid;
BEGIN
  IF NOT private.is_admin_or_service_caller() THEN
    RAISE EXCEPTION 'Only SaaS Admins can record payment adjustments'
      USING ERRCODE = '42501';
  END IF;

  IF v_recorded_by IS NULL THEN
    RAISE EXCEPTION 'recorded_by user id is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_entry_type NOT IN ('refund', 'adjustment', 'revert') THEN
    RAISE EXCEPTION 'Invalid adjustment entry_type: %', COALESCE(p_entry_type, '<null>')
      USING ERRCODE = '22023';
  END IF;

  IF p_payment_method IS NULL OR pg_catalog.btrim(p_payment_method) = '' THEN
    RAISE EXCEPTION 'payment_method is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_admin_notes IS NULL OR pg_catalog.btrim(p_admin_notes) = '' THEN
    RAISE EXCEPTION 'admin_notes is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_entry_type IN ('refund', 'revert') AND p_amount_idr > 0 THEN
    RAISE EXCEPTION 'Refund and revert amounts must be non-positive (<= 0)'
      USING ERRCODE = '22023';
  END IF;

  IF p_billing_order_id IS NOT NULL THEN
    SELECT *
    INTO v_order
    FROM public.billing_orders bo
    WHERE bo.id = p_billing_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Billing order not found'
        USING ERRCODE = 'P0002';
    END IF;

    IF p_wedding_id IS NOT NULL AND v_order.wedding_id IS NOT NULL AND v_order.wedding_id <> p_wedding_id THEN
      RAISE EXCEPTION 'billing_order_id does not belong to the specified wedding_id'
        USING ERRCODE = '22023';
    END IF;

    v_target_wedding_id := COALESCE(p_wedding_id, v_order.wedding_id);

    IF p_mark_order_refunded THEN
      IF v_order.status <> 'paid' THEN
        RAISE EXCEPTION 'Only paid orders can be marked refunded (status: %)', v_order.status
          USING ERRCODE = '23514';
      END IF;

      UPDATE public.billing_orders
      SET status = 'refunded',
          updated_at = now()
      WHERE id = p_billing_order_id;
    END IF;
  ELSE
    IF p_mark_order_refunded THEN
      RAISE EXCEPTION 'billing_order_id is required when mark_order_refunded is true'
        USING ERRCODE = '22023';
    END IF;
    v_target_wedding_id := p_wedding_id;
  END IF;

  IF v_target_wedding_id IS NOT NULL THEN
    SELECT *
    INTO v_wedding
    FROM public.weddings w
    WHERE w.id = v_target_wedding_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Wedding not found'
        USING ERRCODE = 'P0002';
    END IF;

    v_slug := v_wedding.slug;

    IF p_revert_wedding_unpaid THEN
      UPDATE public.weddings
      SET is_paid = false,
          status = CASE WHEN status = 'published' THEN 'unpublished' ELSE status END
      WHERE id = v_target_wedding_id;
    END IF;
  ELSIF p_revert_wedding_unpaid THEN
    RAISE EXCEPTION 'wedding_id is required when revert_wedding_unpaid is true'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.payment_histories (
    billing_order_id,
    wedding_id,
    entry_type,
    amount_idr,
    payment_method,
    reference_code,
    admin_notes,
    recorded_by
  )
  VALUES (
    p_billing_order_id,
    v_target_wedding_id,
    p_entry_type,
    p_amount_idr,
    pg_catalog.btrim(p_payment_method),
    NULLIF(pg_catalog.btrim(p_reference_code), ''),
    pg_catalog.btrim(p_admin_notes),
    v_recorded_by
  )
  RETURNING id INTO v_payment_history_id;

  payment_history_id := v_payment_history_id;
  wedding_id := v_target_wedding_id;
  wedding_slug := v_slug;
  billing_order_id := p_billing_order_id;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."admin_record_payment_adjustment"(text, bigint, text, text, uuid, uuid, text, boolean, boolean, uuid) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.cancel_or_reject_billing_order (
  p_order_id uuid,
  p_reason   text DEFAULT NULL::text
)
  RETURNS TABLE (
    order_id      uuid,
    wedding_id    uuid,
    buyer_user_id uuid
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
DECLARE
  v_order public.billing_orders;
  v_reason text := NULLIF(pg_catalog.btrim(p_reason), '');
BEGIN
  SELECT *
  INTO v_order
  FROM public.billing_orders bo
  WHERE bo.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Billing order not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    private.is_admin_or_service_caller()
    OR (v_order.wedding_id IS NOT NULL AND private.is_wedding_owner(v_order.wedding_id))
    OR (v_order.wedding_id IS NULL AND v_order.buyer_user_id = auth.uid())
  ) THEN
    RAISE EXCEPTION 'Not authorized to cancel or reject this billing order'
      USING ERRCODE = '42501';
  END IF;

  IF v_order.status <> 'pending_verification' THEN
    RAISE EXCEPTION 'Only pending_verification orders can be cancelled or rejected (status: %)', v_order.status
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.billing_orders
  SET status = 'cancelled',
      couple_note = CASE
        WHEN v_reason IS NOT NULL THEN
          CASE
            WHEN couple_note IS NULL OR couple_note = '' THEN v_reason
            ELSE couple_note || E'\n[Cancelled/Rejected]: ' || v_reason
          END
        ELSE couple_note
      END,
      updated_at = now()
  WHERE id = p_order_id;

  IF v_order.wedding_id IS NOT NULL THEN
    UPDATE public.wedding_features wf
    SET billing_status = 'unpaid'
    FROM public.billing_order_items bi
    WHERE bi.billing_order_id = p_order_id
      AND bi.item_type = 'feature'
      AND wf.wedding_id = v_order.wedding_id
      AND wf.feature_key = bi.feature_key
      AND wf.billing_status = 'pending_verification';

    UPDATE public.designs d
    SET exclusive_billing_status = 'unpaid'
    FROM public.billing_order_items bi
    WHERE bi.billing_order_id = p_order_id
      AND bi.item_type = 'exclusive_upgrade'
      AND d.id = bi.design_id
      AND d.wedding_id = v_order.wedding_id
      AND d.exclusive_billing_status = 'pending_verification';

    DELETE FROM public.wedding_design_entitlements e
    WHERE e.wedding_id = v_order.wedding_id
      AND e.billing_order_id = p_order_id
      AND e.billing_status = 'pending_verification';
  END IF;

  order_id := v_order.id;
  wedding_id := v_order.wedding_id;
  buyer_user_id := v_order.buyer_user_id;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."cancel_or_reject_billing_order"(uuid, text) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.mark_billing_order_paid (
  p_order_id       uuid,
  p_payment_method text,
  p_reference_code text DEFAULT NULL::text,
  p_admin_notes    text DEFAULT NULL::text,
  p_recorded_by    uuid DEFAULT NULL::uuid
)
  RETURNS TABLE (
    order_id           uuid,
    wedding_id         uuid,
    wedding_slug       text,
    buyer_user_id      uuid,
    total_idr          bigint,
    payment_history_id uuid
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
DECLARE
  v_recorded_by uuid := COALESCE(auth.uid(), p_recorded_by);
  v_order public.billing_orders;
  v_item RECORD;
  v_payment_history_id uuid;
  v_slug text;
BEGIN
  IF NOT private.is_admin_or_service_caller() THEN
    RAISE EXCEPTION 'Only SaaS Admins can mark billing orders paid'
      USING ERRCODE = '42501';
  END IF;

  IF v_recorded_by IS NULL THEN
    RAISE EXCEPTION 'recorded_by user id is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_payment_method IS NULL OR pg_catalog.btrim(p_payment_method) = '' THEN
    RAISE EXCEPTION 'payment_method is required'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_order
  FROM public.billing_orders bo
  WHERE bo.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Billing order not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status <> 'pending_verification' THEN
    RAISE EXCEPTION 'Billing order is not pending verification (status: %)', v_order.status
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.billing_orders
  SET status = 'paid',
      paid_at = now(),
      updated_at = now()
  WHERE id = p_order_id;

  INSERT INTO public.payment_histories (
    billing_order_id,
    wedding_id,
    entry_type,
    amount_idr,
    payment_method,
    reference_code,
    admin_notes,
    recorded_by
  )
  VALUES (
    p_order_id,
    v_order.wedding_id,
    'payment',
    v_order.total_idr,
    pg_catalog.btrim(p_payment_method),
    COALESCE(NULLIF(pg_catalog.btrim(p_reference_code), ''), v_order.transfer_reference),
    NULLIF(pg_catalog.btrim(p_admin_notes), ''),
    v_recorded_by
  )
  RETURNING id INTO v_payment_history_id;

  FOR v_item IN
    SELECT *
    FROM public.billing_order_items bi
    WHERE bi.billing_order_id = p_order_id
    ORDER BY bi.id
  LOOP
    IF v_item.item_type = 'base_wedding' THEN
      UPDATE public.weddings
      SET is_paid = true
      WHERE id = v_order.wedding_id;
    ELSIF v_item.item_type = 'feature' THEN
      UPDATE public.wedding_features
      SET billing_status = 'paid'
      WHERE public.wedding_features.wedding_id = v_order.wedding_id
        AND public.wedding_features.feature_key = v_item.feature_key;
    ELSIF v_item.item_type = 'exclusive_upgrade' THEN
      UPDATE public.designs
      SET exclusive_billing_status = 'paid'
      WHERE id = v_item.design_id
        AND public.designs.wedding_id = v_order.wedding_id;
    ELSIF v_item.item_type = 'studio_design' THEN
      INSERT INTO public.wedding_design_entitlements (
        wedding_id,
        studio_design_id,
        billing_order_id,
        billing_status,
        unlocked_at
      )
      VALUES (
        v_order.wedding_id,
        v_item.design_id,
        p_order_id,
        'paid',
        now()
      )
      ON CONFLICT (wedding_id, studio_design_id)
      DO UPDATE SET
        billing_order_id = EXCLUDED.billing_order_id,
        billing_status = 'paid',
        unlocked_at = COALESCE(public.wedding_design_entitlements.unlocked_at, now());
    ELSIF v_item.item_type = 'credit_pack' THEN
      IF v_order.buyer_user_id IS NULL OR v_item.credits_granted <= 0 THEN
        RAISE EXCEPTION 'Invalid credit_pack item on order %', p_order_id
          USING ERRCODE = '23514';
      END IF;

      UPDATE public.profiles
      SET wallet_credits_balance = wallet_credits_balance + v_item.credits_granted
      WHERE id = v_order.buyer_user_id;

      INSERT INTO public.ai_credit_transactions (
        bucket,
        user_id,
        delta,
        reason,
        billing_order_id,
        actor_user_id,
        note
      )
      VALUES (
        'user_wallet',
        v_order.buyer_user_id,
        v_item.credits_granted,
        'topup_purchase',
        p_order_id,
        v_recorded_by,
        v_item.label_snapshot
      );
    END IF;
  END LOOP;

  IF v_order.wedding_id IS NOT NULL THEN
    SELECT w.slug
    INTO v_slug
    FROM public.weddings w
    WHERE w.id = v_order.wedding_id;
  END IF;

  order_id := p_order_id;
  wedding_id := v_order.wedding_id;
  wedding_slug := v_slug;
  buyer_user_id := v_order.buyer_user_id;
  total_idr := v_order.total_idr;
  payment_history_id := v_payment_history_id;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."mark_billing_order_paid"(uuid, text, text, text, uuid) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.publish_design_version (
  p_wedding_id uuid,
  p_design_id  uuid,
  p_version_id uuid,
  p_actor_id   uuid
)
  RETURNS TABLE (
    wedding_slug text,
    replaced     uuid,
    old_listing  uuid,
    new_listing  uuid
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.submit_billing_order (
  p_order_kind         text,
  p_wedding_id         uuid DEFAULT NULL::uuid,
  p_credit_pack_code   text DEFAULT NULL::text,
  p_transfer_reference text DEFAULT NULL::text,
  p_couple_note        text DEFAULT NULL::text
)
  RETURNS TABLE (
    order_id   uuid,
    total_idr  bigint,
    item_count integer
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  v_actor_id uuid := auth.uid();
  v_wedding public.weddings;
  v_catalog public.pricing_catalog;
  v_feature RECORD;
  v_design RECORD;
  v_studio RECORD;
  v_order_id uuid;
  v_total bigint := 0;
  v_count integer := 0;
  v_transfer_ref text := NULLIF(pg_catalog.btrim(p_transfer_reference), '');
  v_note text := NULLIF(pg_catalog.btrim(p_couple_note), '');
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF p_order_kind NOT IN ('initial_publish', 'delta_upgrade', 'credit_topup') THEN
    RAISE EXCEPTION 'Invalid order_kind: %', COALESCE(p_order_kind, '<null>')
      USING ERRCODE = '22023';
  END IF;

  IF p_order_kind = 'credit_topup' THEN
    IF p_wedding_id IS NOT NULL THEN
      RAISE EXCEPTION 'credit_topup orders must not specify a wedding_id'
        USING ERRCODE = '22023';
    END IF;

    IF p_credit_pack_code IS NULL OR pg_catalog.btrim(p_credit_pack_code) = '' THEN
      RAISE EXCEPTION 'credit_pack_code is required for credit_topup orders'
        USING ERRCODE = '22023';
    END IF;

    PERFORM 1
    FROM public.profiles p
    WHERE p.id = v_actor_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Buyer profile not found'
        USING ERRCODE = 'P0002';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.billing_orders bo
      WHERE bo.buyer_user_id = v_actor_id
        AND bo.order_kind = 'credit_topup'
        AND bo.status = 'pending_verification'
    ) THEN
      RAISE EXCEPTION 'A credit top-up order is already pending verification'
        USING ERRCODE = '23505';
    END IF;

    SELECT *
    INTO v_catalog
    FROM public.pricing_catalog pc
    WHERE pc.code = pg_catalog.btrim(p_credit_pack_code)
      AND pc.item_type = 'credit_pack'
      AND pc.is_active = true
      AND pc.credits_granted > 0;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active credit pack not found: %', p_credit_pack_code
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.billing_orders (
      wedding_id,
      buyer_user_id,
      order_kind,
      status,
      total_idr,
      transfer_reference,
      couple_note,
      submitted_at
    )
    VALUES (
      NULL,
      v_actor_id,
      'credit_topup',
      'pending_verification',
      v_catalog.price_idr,
      v_transfer_ref,
      v_note,
      now()
    )
    RETURNING id INTO v_order_id;

    INSERT INTO public.billing_order_items (
      billing_order_id,
      item_type,
      catalog_code,
      label_snapshot,
      unit_price_idr,
      credits_granted
    )
    VALUES (
      v_order_id,
      'credit_pack',
      v_catalog.code,
      v_catalog.label,
      v_catalog.price_idr,
      v_catalog.credits_granted
    );

    order_id := v_order_id;
    total_idr := v_catalog.price_idr;
    item_count := 1;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Wedding billing order (initial_publish or delta_upgrade)
  IF p_wedding_id IS NULL THEN
    RAISE EXCEPTION 'wedding_id is required for % orders', p_order_kind
      USING ERRCODE = '22023';
  END IF;

  IF p_credit_pack_code IS NOT NULL THEN
    RAISE EXCEPTION 'credit_pack_code is only allowed for credit_topup orders'
      USING ERRCODE = '22023';
  END IF;

  IF NOT private.is_wedding_owner(p_wedding_id) THEN
    RAISE EXCEPTION 'Only wedding owners can submit wedding billing orders'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_wedding
  FROM public.weddings w
  WHERE w.id = p_wedding_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_order_kind = 'initial_publish' AND v_wedding.is_paid THEN
    RAISE EXCEPTION 'Wedding base plan is already paid; submit a delta_upgrade order instead'
      USING ERRCODE = '22023';
  END IF;

  IF p_order_kind = 'delta_upgrade' AND NOT v_wedding.is_paid THEN
    RAISE EXCEPTION 'Wedding base plan is unpaid; submit an initial_publish order instead'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.billing_orders bo
    WHERE bo.wedding_id = p_wedding_id
      AND bo.status = 'pending_verification'
  ) THEN
    RAISE EXCEPTION 'An order is already pending verification for this wedding'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.billing_orders (
    wedding_id,
    buyer_user_id,
    order_kind,
    status,
    total_idr,
    transfer_reference,
    couple_note,
    submitted_at
  )
  VALUES (
    p_wedding_id,
    v_actor_id,
    p_order_kind,
    'pending_verification',
    0,
    v_transfer_ref,
    v_note,
    now()
  )
  RETURNING id INTO v_order_id;

  -- 1. Base Wedding (initial_publish only)
  IF p_order_kind = 'initial_publish' THEN
    SELECT *
    INTO v_catalog
    FROM public.pricing_catalog pc
    WHERE pc.code = 'base_wedding'
      AND pc.item_type = 'base_wedding'
      AND pc.is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active base_wedding pricing catalog item not found'
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.billing_order_items (
      billing_order_id,
      item_type,
      catalog_code,
      label_snapshot,
      unit_price_idr,
      credits_granted
    )
    VALUES (
      v_order_id,
      'base_wedding',
      v_catalog.code,
      v_catalog.label,
      v_catalog.price_idr,
      0
    );

    v_total := v_total + v_catalog.price_idr;
    v_count := v_count + 1;
  END IF;

  -- 2. Enabled unpaid paid Features
  FOR v_feature IN
    SELECT wf.id, wf.feature_key
    FROM public.wedding_features wf
    WHERE wf.wedding_id = p_wedding_id
      AND wf.is_paid_feature = true
      AND wf.enabled = true
      AND wf.billing_status = 'unpaid'
    ORDER BY wf.feature_key
    FOR UPDATE
  LOOP
    SELECT *
    INTO v_catalog
    FROM public.pricing_catalog pc
    WHERE pc.code = 'feature_' || v_feature.feature_key
      AND pc.item_type = 'feature'
      AND pc.is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active pricing catalog item not found for feature %', v_feature.feature_key
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.billing_order_items (
      billing_order_id,
      item_type,
      catalog_code,
      feature_key,
      label_snapshot,
      unit_price_idr,
      credits_granted
    )
    VALUES (
      v_order_id,
      'feature',
      v_catalog.code,
      v_feature.feature_key,
      v_catalog.label,
      v_catalog.price_idr,
      0
    );

    UPDATE public.wedding_features
    SET billing_status = 'pending_verification'
    WHERE id = v_feature.id;

    v_total := v_total + v_catalog.price_idr;
    v_count := v_count + 1;
  END LOOP;

  -- 3. Unpaid Exclusive Design upgrades
  FOR v_design IN
    SELECT d.id, d.name
    FROM public.designs d
    WHERE d.wedding_id = p_wedding_id
      AND d.tier = 'exclusive'
      AND d.exclusive_billing_status = 'unpaid'
    ORDER BY d.id
    FOR UPDATE
  LOOP
    SELECT *
    INTO v_catalog
    FROM public.pricing_catalog pc
    WHERE pc.code = 'exclusive_design_upgrade'
      AND pc.item_type = 'exclusive_upgrade'
      AND pc.is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active exclusive_design_upgrade pricing catalog item not found'
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.billing_order_items (
      billing_order_id,
      item_type,
      catalog_code,
      design_id,
      label_snapshot,
      unit_price_idr,
      credits_granted
    )
    VALUES (
      v_order_id,
      'exclusive_upgrade',
      v_catalog.code,
      v_design.id,
      v_catalog.label || ' — ' || v_design.name,
      v_catalog.price_idr,
      0
    );

    UPDATE public.designs
    SET exclusive_billing_status = 'pending_verification'
    WHERE id = v_design.id;

    v_total := v_total + v_catalog.price_idr;
    v_count := v_count + 1;
  END LOOP;

  -- 4. Unpaid paid Studio Design unlocks referenced by this Wedding's Designs
  FOR v_studio IN
    SELECT DISTINCT studio.id, studio.name, studio.studio_price_idr
    FROM public.designs d
    JOIN public.designs studio
      ON studio.id IN (d.root_design_id, d.parent_design_id)
    WHERE d.wedding_id = p_wedding_id
      AND studio.kind = 'studio'
      AND studio.studio_price_idr > 0
      AND NOT EXISTS (
        SELECT 1
        FROM public.wedding_design_entitlements e
        WHERE e.wedding_id = p_wedding_id
          AND e.studio_design_id = studio.id
          AND e.billing_status IN ('pending_verification', 'paid')
      )
    ORDER BY studio.id
  LOOP
    INSERT INTO public.billing_order_items (
      billing_order_id,
      item_type,
      design_id,
      label_snapshot,
      unit_price_idr,
      credits_granted
    )
    VALUES (
      v_order_id,
      'studio_design',
      v_studio.id,
      'Studio Design — ' || v_studio.name,
      v_studio.studio_price_idr,
      0
    );

    INSERT INTO public.wedding_design_entitlements (
      wedding_id,
      studio_design_id,
      billing_order_id,
      billing_status
    )
    VALUES (
      p_wedding_id,
      v_studio.id,
      v_order_id,
      'pending_verification'
    );

    v_total := v_total + v_studio.studio_price_idr;
    v_count := v_count + 1;
  END LOOP;

  IF v_count = 0 THEN
    RAISE EXCEPTION 'No unpaid items to submit'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.billing_orders
  SET total_idr = v_total,
      updated_at = now()
  WHERE id = v_order_id;

  order_id := v_order_id;
  total_idr := v_total;
  item_count := v_count;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."submit_billing_order"(text, uuid, text, text, text) FROM PUBLIC, "anon", "service_role";

REVOKE ALL ON FUNCTION "public"."mark_billing_order_paid"(uuid, text, text, text, uuid) FROM PUBLIC, "anon";

REVOKE ALL ON FUNCTION "public"."cancel_or_reject_billing_order"(uuid, text) FROM PUBLIC, "anon";

REVOKE ALL ON FUNCTION "public"."admin_record_payment_adjustment"(text, bigint, text, text, uuid, uuid, text, boolean, boolean, uuid) FROM PUBLIC, "anon";

REVOKE ALL ON FUNCTION "public"."admin_adjust_user_credits"(text, integer, text, text, uuid, uuid, uuid) FROM PUBLIC, "anon";

REVOKE ALL ON FUNCTION "private"."assert_wedding_publishable"(uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."assert_wedding_publishable"(uuid, uuid) TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."is_admin_or_service_caller"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."is_admin_or_service_caller"() TO "authenticated", "service_role";

GRANT EXECUTE ON FUNCTION "public"."admin_adjust_user_credits"(text, integer, text, text, uuid, uuid, uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."admin_adjust_user_credits"(text, integer, text, text, uuid, uuid, uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_adjust_user_credits"(text, integer, text, text, uuid, uuid, uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_adjust_user_credits"(text, integer, text, text, uuid, uuid, uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."admin_record_payment_adjustment"(text, bigint, text, text, uuid, uuid, text, boolean, boolean, uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."admin_record_payment_adjustment"(text, bigint, text, text, uuid, uuid, text, boolean, boolean, uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_record_payment_adjustment"(text, bigint, text, text, uuid, uuid, text, boolean, boolean, uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_record_payment_adjustment"(text, bigint, text, text, uuid, uuid, text, boolean, boolean, uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."cancel_or_reject_billing_order"(uuid, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."cancel_or_reject_billing_order"(uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."cancel_or_reject_billing_order"(uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."cancel_or_reject_billing_order"(uuid, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."mark_billing_order_paid"(uuid, text, text, text, uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."mark_billing_order_paid"(uuid, text, text, text, uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."mark_billing_order_paid"(uuid, text, text, text, uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."mark_billing_order_paid"(uuid, text, text, text, uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."submit_billing_order"(text, uuid, text, text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."submit_billing_order"(text, uuid, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."submit_billing_order"(text, uuid, text, text, text) TO "postgres";
