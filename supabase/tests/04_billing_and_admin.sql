BEGIN;

-- =============================================================================
-- Slice 7.1 pgTAP Suite:
--   1. Execute privilege boundaries (anon revoked on all 5 billing/admin RPCs)
--   2. submit_billing_order (initial_publish, delta_upgrade, credit_topup,
--      Owner/self-only, server-side IDR snapshots, duplicate & inactive checks)
--   3. cancel_or_reject_billing_order (Owner/buyer/Admin auth, rollback to
--      unpaid & pending entitlement removal, resubmission)
--   4. mark_billing_order_paid (Admin-only, spoofed metadata rejection, atomic
--      entitlements + wallet credits + payment_histories, double-approval
--      rejection, price snapshot immutability after catalog edits)
--   5. admin_record_payment_adjustment (Admin-only, non-positive refund/revert,
--      refunded order status, revert wedding to unpaid + unpublished)
--   6. admin_adjust_user_credits (Admin-only, user_wallet & wedding_starter,
--      non-zero delta, non-negative balance guard, dual audit ledger)
--   7. Full publish-gate trigger (Base paid, valid published_design_version_id,
--      Exclusive paid, Studio Design entitlement paid, auto published_at stamp,
--      couple slug lock & SaaS Admin slug override)
-- =============================================================================

SELECT no_plan();

CREATE TEMP TABLE _s7_ids (
  k text PRIMARY KEY,
  v uuid NOT NULL
);
GRANT SELECT ON TABLE _s7_ids TO authenticated, service_role;

CREATE OR REPLACE FUNCTION pg_temp.set_actor(
  p_user_id uuid,
  p_app_metadata jsonb DEFAULT '{}'::jsonb,
  p_user_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object(
      'sub', p_user_id::text,
      'role', 'authenticated',
      'app_metadata', p_app_metadata,
      'user_metadata', p_user_metadata
    )::text,
    true
  );
  EXECUTE 'SET LOCAL ROLE authenticated';
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. Function execute privilege boundaries
-- -----------------------------------------------------------------------------
SELECT ok(
  NOT has_function_privilege('anon', f, 'EXECUTE')
  AND has_function_privilege('authenticated', f, 'EXECUTE'),
  f || ' is blocked for anon and callable by authenticated'
)
FROM unnest(ARRAY[
  'public.submit_billing_order(text,uuid,text,text,text,uuid)',
  'public.mark_billing_order_paid(uuid,text,text,text,uuid)',
  'public.cancel_or_reject_billing_order(uuid,text)',
  'public.admin_record_payment_adjustment(text,bigint,text,text,uuid,uuid,text,boolean,boolean,uuid)',
  'public.admin_adjust_user_credits(text,integer,text,text,uuid,uuid,uuid)'
]) AS f;

-- -----------------------------------------------------------------------------
-- 2. Seed actors, weddings, features, studio design, and wedding designs
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_owner uuid := '71000000-0000-4000-8000-000000000001';
  v_editor uuid := '71000000-0000-4000-8000-000000000002';
  v_outsider uuid := '71000000-0000-4000-8000-000000000003';
  v_spoofed_admin uuid := '71000000-0000-4000-8000-000000000004';
  v_real_admin uuid := '71000000-0000-4000-8000-000000000005';

  v_wedding uuid;
  v_other_wedding uuid;
  v_studio_paid uuid;
  v_design_exclusive_studio uuid;
  v_dv_main uuid;
  v_design_other uuid;
  v_dv_other uuid;
BEGIN
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  VALUES
    (v_owner, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     's7-owner@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"S7 Owner"}'::jsonb, now(), now()),
    (v_editor, '00000000-0000-4000-0000-000000000000', 'authenticated', 'authenticated',
     's7-editor@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"S7 Editor"}'::jsonb, now(), now()),
    (v_outsider, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     's7-outsider@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"S7 Outsider"}'::jsonb, now(), now()),
    (v_spoofed_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     's7-spoof@example.com', 'x', now(), '{"is_saas_admin":false}'::jsonb, '{"display_name":"S7 Spoof","is_saas_admin":true}'::jsonb, now(), now()),
    (v_real_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     's7-admin@example.com', 'x', now(), '{"is_saas_admin":true}'::jsonb, '{"display_name":"S7 Admin"}'::jsonb, now(), now());

  INSERT INTO public.weddings (slug, status, is_paid, starter_credits_remaining)
  VALUES ('s7-billing-wedding', 'draft', false, 5)
  RETURNING id INTO v_wedding;

  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('s7-other-wedding', 'draft', false)
  RETURNING id INTO v_other_wedding;

  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES
    (v_wedding, v_owner, 'owner'),
    (v_wedding, v_editor, 'editor'),
    (v_other_wedding, v_outsider, 'owner');

  INSERT INTO public.wedding_features (wedding_id, feature_key, is_paid_feature, enabled, billing_status, sort_order)
  VALUES
    (v_wedding, 'hero', false, true, 'free', 0),
    (v_wedding, 'smart_rsvp', true, true, 'unpaid', 1),
    (v_wedding, 'love_story', true, false, 'unpaid', 2),
    (v_wedding, 'wishes', true, true, 'unpaid', 3);

  INSERT INTO public.designs (kind, name, studio_published, studio_price_idr)
  VALUES ('studio', 'Paid Studio Serif', true, 120000)
  RETURNING id INTO v_studio_paid;

  INSERT INTO public.designs (
    wedding_id, creator_id, kind, name, tier, exclusive_billing_status, parent_design_id, root_design_id
  )
  VALUES (
    v_wedding, v_owner, 'community', 'Couple Bespoke', 'exclusive', 'unpaid', v_studio_paid, v_studio_paid
  )
  RETURNING id INTO v_design_exclusive_studio;

  INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
  VALUES (v_design_exclusive_studio, 1, 'remix', '{}'::jsonb, '/* main */', '1')
  RETURNING id INTO v_dv_main;

  UPDATE public.designs SET current_version_id = v_dv_main WHERE id = v_design_exclusive_studio;

  INSERT INTO public.designs (wedding_id, creator_id, kind, name)
  VALUES (v_other_wedding, v_outsider, 'community', 'Other Design')
  RETURNING id INTO v_design_other;

  INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
  VALUES (v_design_other, 1, 'starter', '{}'::jsonb, '/* other */', '1')
  RETURNING id INTO v_dv_other;

  -- Inactive credit pack for rejection test
  INSERT INTO public.pricing_catalog (code, item_type, label, price_idr, credits_granted, is_active)
  VALUES ('credit_pack_inactive', 'credit_pack', 'Retired Pack', 15000, 5, false)
  ON CONFLICT (code) DO NOTHING;

  INSERT INTO _s7_ids (k, v) VALUES
    ('owner', v_owner),
    ('editor', v_editor),
    ('outsider', v_outsider),
    ('spoofed_admin', v_spoofed_admin),
    ('real_admin', v_real_admin),
    ('wedding', v_wedding),
    ('other_wedding', v_other_wedding),
    ('studio_paid', v_studio_paid),
    ('design_main', v_design_exclusive_studio),
    ('dv_main', v_dv_main),
    ('dv_other', v_dv_other);
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. submit_billing_order role & validation checks
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'editor'));

SELECT throws_ok(
  $$SELECT * FROM public.submit_billing_order('initial_publish', (SELECT v FROM _s7_ids WHERE k = 'wedding'))$$,
  '42501', NULL, 'Editor cannot submit wedding billing order'
);

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'outsider'));

SELECT throws_ok(
  $$SELECT * FROM public.submit_billing_order('initial_publish', (SELECT v FROM _s7_ids WHERE k = 'wedding'))$$,
  '42501', NULL, 'Cross-tenant outsider cannot submit billing order for another wedding'
);

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT throws_ok(
  $$SELECT * FROM public.submit_billing_order('delta_upgrade', (SELECT v FROM _s7_ids WHERE k = 'wedding'))$$,
  '22023', NULL, 'Cannot submit delta_upgrade while wedding base plan is unpaid'
);

SELECT throws_ok(
  $$SELECT * FROM public.submit_billing_order('credit_topup', (SELECT v FROM _s7_ids WHERE k = 'wedding'), 'credit_pack_10')$$,
  '22023', NULL, 'credit_topup rejects non-null wedding_id'
);

SELECT throws_ok(
  $$SELECT * FROM public.submit_billing_order('credit_topup', NULL, 'credit_pack_inactive')$$,
  '22023', NULL, 'credit_topup rejects inactive pricing_catalog pack'
);

-- Owner submits full initial_publish order:
-- Base (99000) + smart_rsvp (79000) + wishes (29000) + exclusive (149000) + studio (120000) = 476000 (5 items)
CREATE TEMP TABLE _s7_order1 AS
SELECT * FROM public.submit_billing_order(
  'initial_publish',
  (SELECT v FROM _s7_ids WHERE k = 'wedding'),
  NULL,
  'BCA-REF-001',
  'Transfer from Couple'
);

SELECT is((SELECT total_idr FROM _s7_order1), 476000::bigint, 'initial_publish snapshots exact server-side IDR total (476,000)');
SELECT is((SELECT item_count FROM _s7_order1), 5, 'initial_publish includes Base + 2 enabled unpaid features + Exclusive + paid Studio Design');
SELECT is(
  (SELECT billing_status FROM public.wedding_features WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding') AND feature_key = 'smart_rsvp'),
  'pending_verification',
  'Enabled unpaid feature transitions to pending_verification on submit'
);
SELECT is(
  (SELECT billing_status FROM public.wedding_features WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding') AND feature_key = 'love_story'),
  'unpaid',
  'Disabled unpaid feature stays unpaid and is not billed'
);
SELECT is(
  (SELECT exclusive_billing_status FROM public.designs WHERE id = (SELECT v FROM _s7_ids WHERE k = 'design_main')),
  'pending_verification',
  'Exclusive design transitions to pending_verification on submit'
);
SELECT is(
  (SELECT billing_status FROM public.wedding_design_entitlements WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding') AND studio_design_id = (SELECT v FROM _s7_ids WHERE k = 'studio_paid')),
  'pending_verification',
  'Paid Studio Design creates pending_verification entitlement on submit'
);

SELECT throws_ok(
  $$SELECT * FROM public.submit_billing_order('initial_publish', (SELECT v FROM _s7_ids WHERE k = 'wedding'))$$,
  '23505', NULL, 'Duplicate pending_verification wedding order is rejected'
);

-- -----------------------------------------------------------------------------
-- 4. cancel_or_reject_billing_order auth & clean rollback
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'editor'));

SELECT throws_ok(
  $$SELECT * FROM public.cancel_or_reject_billing_order((SELECT order_id FROM _s7_order1), 'Editor attempt')$$,
  '42501', NULL, 'Editor cannot cancel pending wedding order'
);

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT lives_ok(
  $$SELECT * FROM public.cancel_or_reject_billing_order((SELECT order_id FROM _s7_order1), 'Need to adjust transfer ref')$$,
  'Wedding Owner can cancel own pending_verification order'
);

SELECT is(
  (SELECT status FROM public.billing_orders WHERE id = (SELECT order_id FROM _s7_order1)),
  'cancelled',
  'Cancelled order status is cancelled'
);
SELECT is(
  (SELECT billing_status FROM public.wedding_features WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding') AND feature_key = 'smart_rsvp'),
  'unpaid',
  'Cancelling order reverts pending feature back to unpaid'
);
SELECT is(
  (SELECT exclusive_billing_status FROM public.designs WHERE id = (SELECT v FROM _s7_ids WHERE k = 'design_main')),
  'unpaid',
  'Cancelling order reverts pending exclusive design back to unpaid'
);
SELECT is_empty(
  $$SELECT 1 FROM public.wedding_design_entitlements WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding')$$,
  'Cancelling order removes pending studio design entitlement'
);

-- Owner can now resubmit cleanly
CREATE TEMP TABLE _s7_order2 AS
SELECT * FROM public.submit_billing_order(
  'initial_publish',
  (SELECT v FROM _s7_ids WHERE k = 'wedding'),
  NULL,
  'BCA-REF-002',
  'Resubmitted transfer'
);
SELECT is((SELECT total_idr FROM _s7_order2), 476000::bigint, 'Resubmitted initial_publish order succeeds with same total');

-- -----------------------------------------------------------------------------
-- 5. Full publish-gate trigger checks BEFORE payment
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT throws_ok(
  $$UPDATE public.weddings SET status = 'published' WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')$$,
  '42501', 'Cannot publish an unpaid wedding',
  'Publish guard blocks unpaid Base Wedding'
);

-- Simulate Base paid only (no published_design_version_id yet)
RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE public.weddings SET is_paid = true WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding');

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT throws_ok(
  $$UPDATE public.weddings SET status = 'published' WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')$$,
  '42501', 'Cannot publish wedding without an active design version',
  'Publish guard blocks missing published_design_version_id'
);

-- Foreign published_design_version_id blocked
RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE public.weddings
  SET published_design_version_id = (SELECT v FROM _s7_ids WHERE k = 'dv_other')
  WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding');

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT throws_ok(
  $$UPDATE public.weddings SET status = 'published' WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')$$,
  '42501', 'Cannot publish wedding with a design version not owned by this wedding',
  'Publish guard blocks foreign design version'
);

-- Own design version with unpaid Exclusive tier blocked (both trigger & publish_design_version)
RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE public.weddings
  SET published_design_version_id = (SELECT v FROM _s7_ids WHERE k = 'dv_main')
  WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding');

SELECT throws_ok(
  $$SELECT * FROM public.publish_design_version(
    (SELECT v FROM _s7_ids WHERE k = 'wedding'),
    (SELECT v FROM _s7_ids WHERE k = 'design_main'),
    (SELECT v FROM _s7_ids WHERE k = 'dv_main'),
    (SELECT v FROM _s7_ids WHERE k = 'owner')
  )$$,
  '42501', 'Pay Exclusive Design Upgrade',
  'publish_design_version blocks unpaid Exclusive active design'
);

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT throws_ok(
  $$UPDATE public.weddings SET status = 'published' WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')$$,
  '42501', 'Cannot publish wedding with an unpaid exclusive design',
  'Publish guard blocks unpaid Exclusive active design'
);

-- Paid Exclusive tier but unpaid Studio Design ancestor still blocked
RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE public.designs
  SET exclusive_billing_status = 'paid'
  WHERE id = (SELECT v FROM _s7_ids WHERE k = 'design_main');

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT throws_ok(
  $$UPDATE public.weddings SET status = 'published' WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')$$,
  '42501', 'Cannot publish wedding with an unpaid studio design',
  'Publish guard blocks unpaid Studio Design entitlement'
);

-- Reset wedding & design back to pre-approval state before mark_billing_order_paid test
RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE public.weddings SET is_paid = false WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding');
UPDATE public.designs SET exclusive_billing_status = 'pending_verification' WHERE id = (SELECT v FROM _s7_ids WHERE k = 'design_main');

-- -----------------------------------------------------------------------------
-- 6. mark_billing_order_paid (Admin-only, spoofed rejection, atomic activation,
--    double-approval rejection, snapshot immutability)
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT throws_ok(
  $$SELECT * FROM public.mark_billing_order_paid((SELECT order_id FROM _s7_order2), 'bank_transfer')$$,
  '42501', NULL, 'Non-admin Owner cannot call mark_billing_order_paid'
);

RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s7_ids WHERE k = 'spoofed_admin'),
  '{"is_saas_admin":false}'::jsonb,
  '{"is_saas_admin":true}'::jsonb
);

SELECT throws_ok(
  $$SELECT * FROM public.mark_billing_order_paid((SELECT order_id FROM _s7_order2), 'bank_transfer')$$,
  '42501', NULL, 'Spoofed user_metadata.is_saas_admin cannot call mark_billing_order_paid'
);

RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s7_ids WHERE k = 'real_admin'),
  '{"is_saas_admin":true}'::jsonb
);

SELECT lives_ok(
  $$SELECT * FROM public.mark_billing_order_paid((SELECT order_id FROM _s7_order2), 'bank_transfer', 'MUTASI-99', 'Verified BCA')$$,
  'Real SaaS Admin can mark pending_verification order paid'
);

SELECT is((SELECT status FROM public.billing_orders WHERE id = (SELECT order_id FROM _s7_order2)), 'paid', 'Order status updated to paid');
SELECT is((SELECT is_paid FROM public.weddings WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')), true, 'Wedding is_paid activated');
SELECT is(
  (SELECT billing_status FROM public.wedding_features WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding') AND feature_key = 'smart_rsvp'),
  'paid', 'Ordered feature billing_status activated to paid'
);
SELECT is(
  (SELECT exclusive_billing_status FROM public.designs WHERE id = (SELECT v FROM _s7_ids WHERE k = 'design_main')),
  'paid', 'Ordered exclusive upgrade activated to paid'
);
SELECT is(
  (SELECT billing_status FROM public.wedding_design_entitlements WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding') AND studio_design_id = (SELECT v FROM _s7_ids WHERE k = 'studio_paid')),
  'paid', 'Ordered studio design entitlement activated to paid'
);
SELECT ok(
  (SELECT unlocked_at IS NOT NULL FROM public.wedding_design_entitlements WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding') AND studio_design_id = (SELECT v FROM _s7_ids WHERE k = 'studio_paid')),
  'Studio design entitlement stamps unlocked_at'
);
SELECT is(
  (SELECT count(*)::integer FROM public.payment_histories WHERE billing_order_id = (SELECT order_id FROM _s7_order2) AND entry_type = 'payment' AND amount_idr = 476000),
  1, 'Immutable payment_histories row created with exact order total'
);

SELECT throws_ok(
  $$SELECT * FROM public.mark_billing_order_paid((SELECT order_id FROM _s7_order2), 'bank_transfer')$$,
  '23514', NULL, 'Double-approval on already-paid order is rejected'
);

SELECT throws_ok(
  $$SELECT * FROM public.mark_billing_order_paid((SELECT order_id FROM _s7_order1), 'bank_transfer')$$,
  '23514', NULL, 'Approving cancelled order is rejected'
);

-- Price snapshot immutability after pricing_catalog price change
UPDATE public.pricing_catalog SET price_idr = 199000 WHERE code = 'base_wedding';
SELECT is(
  (SELECT unit_price_idr FROM public.billing_order_items WHERE billing_order_id = (SELECT order_id FROM _s7_order2) AND item_type = 'base_wedding'),
  99000::bigint,
  'Historical billing_order_items snapshot stays 99,000 after pricing_catalog update'
);

-- -----------------------------------------------------------------------------
-- 7. Publish succeeds now, stamps published_at, locks slug for couple, allows Admin override
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT lives_ok(
  $$UPDATE public.weddings SET status = 'published' WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')$$,
  'Owner can publish Wedding once all 4 publish-gate conditions are satisfied'
);

SELECT ok(
  (SELECT published_at IS NOT NULL FROM public.weddings WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')),
  'First publish automatically stamps published_at'
);

SELECT throws_ok(
  $$UPDATE public.weddings SET slug = 'couple-cannot-change' WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')$$,
  '42501', 'Cannot change wedding slug after publication',
  'Couple slug edit is blocked immediately after first publish'
);

RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s7_ids WHERE k = 'real_admin'),
  '{"is_saas_admin":true}'::jsonb
);

SELECT lives_ok(
  $$UPDATE public.weddings SET slug = 'admin-override-slug' WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')$$,
  'Real SaaS Admin can override locked post-publish slug'
);

-- -----------------------------------------------------------------------------
-- 8. Delta upgrade order & Credit top-up order end-to-end
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'owner'));

SELECT throws_ok(
  $$SELECT * FROM public.submit_billing_order('delta_upgrade', (SELECT v FROM _s7_ids WHERE k = 'wedding'))$$,
  '22023', 'No unpaid items to submit',
  'Empty delta_upgrade order is rejected'
);

-- Enable love_story (29000) and submit delta_upgrade
UPDATE public.wedding_features
  SET enabled = true
  WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding')
    AND feature_key = 'love_story';

CREATE TEMP TABLE _s7_delta AS
SELECT * FROM public.submit_billing_order('delta_upgrade', (SELECT v FROM _s7_ids WHERE k = 'wedding'), NULL, 'DELTA-01');

SELECT is((SELECT total_idr FROM _s7_delta), 29000::bigint, 'delta_upgrade bills only newly enabled unpaid feature');
SELECT is((SELECT item_count FROM _s7_delta), 1, 'delta_upgrade excludes already-paid Base and features');

-- Credit top-up order (wedding_id IS NULL)
CREATE TEMP TABLE _s7_topup AS
SELECT * FROM public.submit_billing_order('credit_topup', NULL, 'credit_pack_10', 'QRIS-TOPUP-01');

SELECT is((SELECT total_idr FROM _s7_topup), 49000::bigint, 'credit_topup snapshots active credit_pack_10 price');

SELECT throws_ok(
  $$SELECT * FROM public.submit_billing_order('credit_topup', NULL, 'credit_pack_25')$$,
  '23505', NULL, 'Duplicate pending credit_topup order for same user is rejected'
);

-- Outsider cannot cancel Owner's top-up order
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'outsider'));

SELECT throws_ok(
  $$SELECT * FROM public.cancel_or_reject_billing_order((SELECT order_id FROM _s7_topup))$$,
  '42501', NULL, 'Another user cannot cancel someone else credit_topup order'
);

-- SaaS Admin approves delta_upgrade & credit_topup
RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s7_ids WHERE k = 'real_admin'),
  '{"is_saas_admin":true}'::jsonb
);

SELECT lives_ok(
  $$SELECT * FROM public.mark_billing_order_paid((SELECT order_id FROM _s7_delta), 'qris')$$,
  'SaaS Admin marks delta_upgrade paid'
);
SELECT is(
  (SELECT billing_status FROM public.wedding_features WHERE wedding_id = (SELECT v FROM _s7_ids WHERE k = 'wedding') AND feature_key = 'love_story'),
  'paid', 'Delta feature activated to paid'
);

SELECT lives_ok(
  $$SELECT * FROM public.mark_billing_order_paid((SELECT order_id FROM _s7_topup), 'qris')$$,
  'SaaS Admin marks credit_topup paid'
);
SELECT is(
  (SELECT wallet_credits_balance FROM public.profiles WHERE id = (SELECT v FROM _s7_ids WHERE k = 'owner')),
  10, 'Approved credit_topup adds 10 credits to buyer wallet'
);
SELECT is(
  (SELECT count(*)::integer FROM public.ai_credit_transactions WHERE billing_order_id = (SELECT order_id FROM _s7_topup) AND reason = 'topup_purchase' AND delta = 10),
  1, 'Approved credit_topup records topup_purchase transaction'
);

-- -----------------------------------------------------------------------------
-- 9. admin_record_payment_adjustment & admin_adjust_user_credits
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s7_ids WHERE k = 'spoofed_admin'),
  '{"is_saas_admin":false}'::jsonb,
  '{"is_saas_admin":true}'::jsonb
);

SELECT throws_ok(
  $$SELECT * FROM public.admin_record_payment_adjustment('refund', -99000, 'bank_transfer', 'Spoof refund', (SELECT v FROM _s7_ids WHERE k = 'wedding'))$$,
  '42501', NULL, 'Spoofed admin cannot call admin_record_payment_adjustment'
);
SELECT throws_ok(
  $$SELECT * FROM public.admin_adjust_user_credits('user_wallet', 5, 'admin_grant', 'Spoof grant', (SELECT v FROM _s7_ids WHERE k = 'owner'))$$,
  '42501', NULL, 'Spoofed admin cannot call admin_adjust_user_credits'
);

RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s7_ids WHERE k = 'real_admin'),
  '{"is_saas_admin":true}'::jsonb
);

SELECT throws_ok(
  $$SELECT * FROM public.admin_record_payment_adjustment('refund', 50000, 'bank_transfer', 'Positive refund rejected', (SELECT v FROM _s7_ids WHERE k = 'wedding'))$$,
  '22023', NULL, 'Refund enforces non-positive IDR amount'
);

SELECT lives_ok(
  $$SELECT * FROM public.admin_record_payment_adjustment(
    'revert', -476000, 'bank_transfer', 'Chargeback revert',
    (SELECT v FROM _s7_ids WHERE k = 'wedding'),
    (SELECT order_id FROM _s7_order2),
    'REV-01', true, true
  )$$,
  'SaaS Admin can record revert, mark order refunded, and revert wedding to unpaid + unpublished'
);

SELECT is((SELECT status FROM public.billing_orders WHERE id = (SELECT order_id FROM _s7_order2)), 'refunded', 'Order marked refunded');
SELECT is((SELECT is_paid FROM public.weddings WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')), false, 'Wedding reverted to is_paid = false');
SELECT is((SELECT status FROM public.weddings WHERE id = (SELECT v FROM _s7_ids WHERE k = 'wedding')), 'unpublished', 'Published wedding reverted to unpublished');

-- admin_adjust_user_credits validation & execution
SELECT throws_ok(
  $$SELECT * FROM public.admin_adjust_user_credits('user_wallet', 0, 'admin_adjustment', 'Zero delta', (SELECT v FROM _s7_ids WHERE k = 'owner'))$$,
  '22023', NULL, 'Zero credit delta rejected'
);

SELECT throws_ok(
  $$SELECT * FROM public.admin_adjust_user_credits('user_wallet', -99, 'admin_adjustment', 'Over-debit', (SELECT v FROM _s7_ids WHERE k = 'owner'))$$,
  '23514', NULL, 'Negative resulting wallet balance rejected'
);

SELECT throws_ok(
  $$SELECT * FROM public.admin_adjust_user_credits('wedding_starter', -10, 'admin_adjustment', 'Over-debit starter', NULL, (SELECT v FROM _s7_ids WHERE k = 'wedding'))$$,
  '23514', NULL, 'Negative resulting wedding starter balance rejected'
);

SELECT is(
  (SELECT new_balance FROM public.admin_adjust_user_credits('user_wallet', 5, 'admin_grant', 'Support courtesy grant', (SELECT v FROM _s7_ids WHERE k = 'owner'))),
  15, 'Admin grant increments user_wallet balance from 10 to 15'
);

SELECT is(
  (SELECT new_balance FROM public.admin_adjust_user_credits('wedding_starter', -2, 'admin_adjustment', 'Starter correction', NULL, (SELECT v FROM _s7_ids WHERE k = 'wedding'))),
  3, 'Admin adjustment decrements wedding_starter balance from 5 to 3'
);

SELECT is(
  (SELECT count(*)::integer FROM public.payment_histories WHERE payment_method = 'admin_credit_adjustment' AND entry_type = 'adjustment' AND recorded_by = (SELECT v FROM _s7_ids WHERE k = 'real_admin')),
  2, 'Each admin credit adjustment appends an audited payment_histories adjustment row'
);

-- -----------------------------------------------------------------------------
-- 10. Regression tests for Slice 7 review fixes
-- -----------------------------------------------------------------------------
RESET ROLE;

DO $$
DECLARE
  v_other_wedding uuid := (SELECT v FROM _s7_ids WHERE k = 'other_wedding');
  v_outsider uuid := (SELECT v FROM _s7_ids WHERE k = 'outsider');
  v_studio_paid uuid := (SELECT v FROM _s7_ids WHERE k = 'studio_paid');
  v_dv_other uuid := (SELECT v FROM _s7_ids WHERE k = 'dv_other');
  v_unused_draft uuid;
  v_exclusive_none_design uuid;
BEGIN
  -- Set active published_design_version_id on other_wedding to its free Open design
  UPDATE public.weddings
    SET published_design_version_id = v_dv_other
    WHERE id = v_other_wedding;

  -- Add an unused draft design (exclusive + paid studio) that should NOT be force-billed
  INSERT INTO public.designs (
    wedding_id, creator_id, kind, name, tier, exclusive_billing_status, parent_design_id, root_design_id
  )
  VALUES (
    v_other_wedding, v_outsider, 'community', 'Unused Draft Studio Exclusive',
    'exclusive', 'none', v_studio_paid, v_studio_paid
  )
  RETURNING id INTO v_unused_draft;

  -- Add a separate exclusive design with default exclusive_billing_status = 'none'
  INSERT INTO public.designs (
    wedding_id, creator_id, kind, name, tier, exclusive_billing_status
  )
  VALUES (
    v_other_wedding, v_outsider, 'community', 'Exclusive Default None',
    'exclusive', 'none'
  )
  RETURNING id INTO v_exclusive_none_design;

  INSERT INTO _s7_ids (k, v) VALUES
    ('unused_draft', v_unused_draft),
    ('exclusive_none_design', v_exclusive_none_design);
END;
$$;

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'outsider'));

-- Regression: unused draft designs are NOT force-billed when active design is free Open
CREATE TEMP TABLE _s7_scope_order AS
SELECT * FROM public.submit_billing_order(
  'initial_publish',
  (SELECT v FROM _s7_ids WHERE k = 'other_wedding'),
  NULL,
  'SCOPE-REF-01'
);

SELECT is((SELECT total_idr FROM _s7_scope_order), 199000::bigint, 'initial_publish bills only Base (current catalog 199,000) and ignores unused draft exclusive/studio designs');
SELECT is((SELECT item_count FROM _s7_scope_order), 1, 'Unused draft designs add 0 line items');
SELECT is(
  (SELECT exclusive_billing_status FROM public.designs WHERE id = (SELECT v FROM _s7_ids WHERE k = 'unused_draft')),
  'none',
  'Unused draft design exclusive_billing_status remains untouched'
);

-- Approve other_wedding base order so we can test delta_upgrade with explicit p_design_id
RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s7_ids WHERE k = 'real_admin'),
  '{"is_saas_admin":true}'::jsonb
);
SELECT lives_ok(
  $$SELECT * FROM public.mark_billing_order_paid((SELECT order_id FROM _s7_scope_order), 'bank_transfer')$$,
  'SaaS Admin approves other_wedding base order'
);

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s7_ids WHERE k = 'outsider'));

-- Reject foreign p_design_id
SELECT throws_ok(
  $$SELECT * FROM public.submit_billing_order(
    'delta_upgrade',
    (SELECT v FROM _s7_ids WHERE k = 'other_wedding'),
    NULL, NULL, NULL,
    (SELECT v FROM _s7_ids WHERE k = 'design_main')
  )$$,
  '22023', 'Selected design not found for this wedding',
  'submit_billing_order rejects foreign p_design_id'
);

-- Regression: Exclusive design with default exclusive_billing_status = 'none' can be billed (no deadlock)
CREATE TEMP TABLE _s7_excl_none_order AS
SELECT * FROM public.submit_billing_order(
  'delta_upgrade',
  (SELECT v FROM _s7_ids WHERE k = 'other_wedding'),
  NULL,
  'EXCL-NONE-01',
  NULL,
  (SELECT v FROM _s7_ids WHERE k = 'exclusive_none_design')
);

SELECT is((SELECT total_idr FROM _s7_excl_none_order), 149000::bigint, 'Exclusive design with default status none is billed (149,000) without deadlock');
SELECT is((SELECT item_count FROM _s7_excl_none_order), 1, 'Explicit p_design_id bills only the selected design');
SELECT is(
  (SELECT exclusive_billing_status FROM public.designs WHERE id = (SELECT v FROM _s7_ids WHERE k = 'exclusive_none_design')),
  'pending_verification',
  'Exclusive design transitions from none to pending_verification'
);

-- Regression: mark_billing_order_paid enforces tier = 'exclusive' even if tier drifted to 'open' while pending
RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE public.designs
  SET tier = 'open'
  WHERE id = (SELECT v FROM _s7_ids WHERE k = 'exclusive_none_design');

RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s7_ids WHERE k = 'real_admin'),
  '{"is_saas_admin":true}'::jsonb
);

SELECT lives_ok(
  $$SELECT * FROM public.mark_billing_order_paid((SELECT order_id FROM _s7_excl_none_order), 'qris')$$,
  'SaaS Admin marks exclusive_upgrade order paid'
);
SELECT is(
  (SELECT tier FROM public.designs WHERE id = (SELECT v FROM _s7_ids WHERE k = 'exclusive_none_design')),
  'exclusive',
  'mark_billing_order_paid enforces designs.tier = exclusive on exclusive_upgrade activation'
);
SELECT is(
  (SELECT exclusive_billing_status FROM public.designs WHERE id = (SELECT v FROM _s7_ids WHERE k = 'exclusive_none_design')),
  'paid',
  'mark_billing_order_paid sets exclusive_billing_status = paid'
);

SELECT * FROM finish();
ROLLBACK;
