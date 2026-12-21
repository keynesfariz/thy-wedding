-- Slice 7 Review Fixes:
-- 1. Allow exclusive_billing_status IN ('none', 'unpaid') when tier = 'exclusive' in submit_billing_order
-- 2. Scope Exclusive upgrade & Studio Design unlock billing to the active/selected Design (optional p_design_id)
-- 3. Enforce designs.tier = 'exclusive' alongside exclusive_billing_status = 'paid' in mark_billing_order_paid

DROP FUNCTION IF EXISTS public.submit_billing_order(text, uuid, text, text, text);

CREATE OR REPLACE FUNCTION public.submit_billing_order(
  p_order_kind text,
  p_wedding_id uuid DEFAULT NULL,
  p_credit_pack_code text DEFAULT NULL,
  p_transfer_reference text DEFAULT NULL,
  p_couple_note text DEFAULT NULL,
  p_design_id uuid DEFAULT NULL
)
RETURNS TABLE (
  order_id uuid,
  total_idr bigint,
  item_count integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_wedding public.weddings;
  v_catalog public.pricing_catalog;
  v_feature RECORD;
  v_design RECORD;
  v_studio RECORD;
  v_active_design_id uuid;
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

    IF p_design_id IS NOT NULL THEN
      RAISE EXCEPTION 'credit_topup orders must not specify a design_id'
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

  -- Resolve active/selected Design so unused draft designs are never force-billed
  IF p_design_id IS NOT NULL THEN
    SELECT d.id
    INTO v_active_design_id
    FROM public.designs d
    WHERE d.id = p_design_id
      AND d.wedding_id = p_wedding_id
      AND d.kind = 'community';

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected design not found for this wedding'
        USING ERRCODE = '22023';
    END IF;
  ELSIF v_wedding.published_design_version_id IS NOT NULL THEN
    SELECT dv.design_id
    INTO v_active_design_id
    FROM public.design_versions dv
    JOIN public.designs d ON d.id = dv.design_id
    WHERE dv.id = v_wedding.published_design_version_id
      AND d.wedding_id = p_wedding_id
      AND d.kind = 'community';
  ELSE
    SELECT d.id
    INTO v_active_design_id
    FROM public.designs d
    WHERE d.wedding_id = p_wedding_id
      AND d.kind = 'community'
    ORDER BY d.updated_at DESC, d.created_at DESC, d.id DESC
    LIMIT 1;
  END IF;

  -- 3. Unpaid Exclusive Design upgrade for the active/selected Design
  IF v_active_design_id IS NOT NULL THEN
    FOR v_design IN
      SELECT d.id, d.name
      FROM public.designs d
      WHERE d.id = v_active_design_id
        AND d.wedding_id = p_wedding_id
        AND d.tier = 'exclusive'
        AND d.exclusive_billing_status IN ('none', 'unpaid')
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

    -- 4. Unpaid paid Studio Design unlocks referenced by the active/selected Design
    FOR v_studio IN
      SELECT DISTINCT studio.id, studio.name, studio.studio_price_idr
      FROM public.designs d
      JOIN public.designs studio
        ON studio.id IN (d.root_design_id, d.parent_design_id)
      WHERE d.id = v_active_design_id
        AND d.wedding_id = p_wedding_id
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
  END IF;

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
$$;

REVOKE ALL ON FUNCTION public.submit_billing_order(text, uuid, text, text, text, uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.submit_billing_order(text, uuid, text, text, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_billing_order_paid(
  p_order_id uuid,
  p_payment_method text,
  p_reference_code text DEFAULT NULL,
  p_admin_notes text DEFAULT NULL,
  p_recorded_by uuid DEFAULT NULL
)
RETURNS TABLE (
  order_id uuid,
  wedding_id uuid,
  wedding_slug text,
  buyer_user_id uuid,
  total_idr bigint,
  payment_history_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
      SET tier = 'exclusive',
          exclusive_billing_status = 'paid'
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
$$;
