BEGIN;

-- =============================================================================
-- Slice 1.4 pgTAP Suite 2:
--   1. Auto-profile creation trigger on auth.users insert (with 80-char clamp)
--   2. Cross-Wedding tenant isolation (Wedding A vs Wedding B vs Outsider)
--   3. Owner vs Editor role boundaries across invites, publish/archive/delete,
--      collaborator removal, paid features, design tier, billing, & payments
--   4. Server-managed column immutability for authenticated non-admin callers
--   5. SaaS Admin app_metadata.is_saas_admin = true allow vs
--      spoofed user_metadata.is_saas_admin = true rejection
--   6. Triggers: post-publish slug lock + admin override, max 10 community
--      designs per wedding (+ studio exemption), max 50 immutable monotonic
--      design_versions (+ parent cascade delete)
-- =============================================================================

SELECT plan(101);

CREATE TEMP TABLE _s2_ids (
  k text PRIMARY KEY,
  v uuid NOT NULL
);
GRANT SELECT ON TABLE _s2_ids TO authenticated, service_role;

-- Helper to switch JWT claims cleanly inside this transaction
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
-- 1. Seed users (triggering auto-profile creation) & two isolated Weddings
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_owner_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_editor_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  v_editor_a2 uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
  v_owner_b uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
  v_outsider uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
  v_spoofed_admin uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
  v_real_admin uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';
  v_long_name_user uuid := 'ffffffff-ffff-4fff-8fff-fffffffffff1';

  v_wedding_a uuid;
  v_wedding_b uuid;
  v_disposable_wedding uuid;
  v_occ_a uuid;
  v_occ_b uuid;
  v_guest_a uuid;
  v_guest_b uuid;
  v_design_a uuid;
  v_design_b uuid;
  v_studio_design uuid;
  v_dv_a uuid;
  v_order_a_draft uuid;
  v_order_b_paid uuid;
  v_feat_a_free uuid;
  v_feat_a_paid uuid;
BEGIN
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  VALUES
    (v_owner_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'owner-a@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Owner A","avatar_url":"https://example.com/a.png"}'::jsonb, now(), now()),
    (v_editor_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'editor-a@example.com', 'x', now(), '{}'::jsonb, '{"full_name":"Editor A"}'::jsonb, now(), now()),
    (v_editor_a2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'editor-a2@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Editor A2"}'::jsonb, now(), now()),
    (v_owner_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'owner-b@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Owner B"}'::jsonb, now(), now()),
    (v_outsider, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'outsider@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Outsider"}'::jsonb, now(), now()),
    (v_spoofed_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'spoofed@example.com', 'x', now(), '{"is_saas_admin":false}'::jsonb, '{"display_name":"Spoof","is_saas_admin":true}'::jsonb, now(), now()),
    (v_real_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'admin@example.com', 'x', now(), '{"is_saas_admin":true}'::jsonb, '{"display_name":"Real Admin"}'::jsonb, now(), now()),
    (v_long_name_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'longname@example.com', 'x', now(), '{}'::jsonb, jsonb_build_object('display_name', repeat('A', 100)), now(), now());

  -- Wedding A (draft initially, so we can test pre-publish vs post-publish slug lock)
  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('wedding-a-draft', 'draft', false)
  RETURNING id INTO v_wedding_a;

  -- Wedding B (separate tenant, published)
  INSERT INTO public.weddings (slug, status, is_paid, published_at)
  VALUES ('wedding-b-tenant', 'published', true, now())
  RETURNING id INTO v_wedding_b;

  -- Disposable wedding owned by Owner A (for testing Owner DELETE)
  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('wedding-a-disposable', 'draft', false)
  RETURNING id INTO v_disposable_wedding;

  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES
    (v_wedding_a, v_owner_a, 'owner'),
    (v_wedding_a, v_editor_a, 'editor'),
    (v_wedding_a, v_editor_a2, 'editor'),
    (v_wedding_b, v_owner_b, 'owner'),
    (v_disposable_wedding, v_owner_a, 'owner');

  INSERT INTO public.wedding_invites (wedding_id, email, token_hash, invited_by)
  VALUES
    (v_wedding_a, 'pending-a@example.com', 'tok_hash_wedding_a_1', v_owner_a),
    (v_wedding_b, 'pending-b@example.com', 'tok_hash_wedding_b_1', v_owner_b);

  INSERT INTO public.wedding_features (wedding_id, feature_key, is_paid_feature, enabled, billing_status)
  VALUES (v_wedding_a, 'hero', false, true, 'free')
  RETURNING id INTO v_feat_a_free;

  INSERT INTO public.wedding_features (wedding_id, feature_key, is_paid_feature, enabled, billing_status)
  VALUES (v_wedding_a, 'smart_rsvp', true, false, 'unpaid')
  RETURNING id INTO v_feat_a_paid;

  INSERT INTO public.wedding_features (wedding_id, feature_key, is_paid_feature, enabled, billing_status)
  VALUES (v_wedding_b, 'smart_rsvp', true, true, 'paid');

  INSERT INTO public.occasions (wedding_id, title, start_at)
  VALUES (v_wedding_a, 'Akad A', now() + interval '10 days')
  RETURNING id INTO v_occ_a;

  INSERT INTO public.occasions (wedding_id, title, start_at)
  VALUES (v_wedding_b, 'Akad B', now() + interval '20 days')
  RETURNING id INTO v_occ_b;

  INSERT INTO public.guests (wedding_id, display_name, rsvp_token)
  VALUES (v_wedding_a, 'Guest A', 'TenantATok01')
  RETURNING id INTO v_guest_a;

  INSERT INTO public.guests (wedding_id, display_name, rsvp_token)
  VALUES (v_wedding_b, 'Guest B', 'TenantBTok01')
  RETURNING id INTO v_guest_b;

  INSERT INTO public.wishes (wedding_id, guest_id, author_name, message)
  VALUES
    (v_wedding_a, v_guest_a, 'Guest A', 'Congrats A!'),
    (v_wedding_b, v_guest_b, 'Guest B', 'Congrats B!');

  INSERT INTO public.media_assets (
    wedding_id, uploaded_by, bucket_id, storage_path, category, mime_type, size_bytes, status
  )
  VALUES
    (v_wedding_a, v_owner_a, 'wedding-media', 'weddings/a/hero.webp', 'hero', 'image/webp', 50000, 'ready'),
    (v_wedding_b, v_owner_b, 'wedding-media', 'weddings/b/hero.webp', 'hero', 'image/webp', 50000, 'ready');

  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier)
  VALUES (v_wedding_a, v_owner_a, 'community', 'Design A1', 'open')
  RETURNING id INTO v_design_a;

  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier)
  VALUES (v_wedding_b, v_owner_b, 'community', 'Design B1', 'open')
  RETURNING id INTO v_design_b;

  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier, studio_published, studio_price_idr)
  VALUES (NULL, v_real_admin, 'studio', 'Studio Classic', 'open', true, 149000)
  RETURNING id INTO v_studio_design;

  INSERT INTO public.design_versions (
    design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version, created_by
  )
  VALUES (v_design_a, 1, 'starter', '{}'::jsonb, '', '1.0.0', v_owner_a)
  RETURNING id INTO v_dv_a;

  INSERT INTO public.design_versions (
    design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version, created_by
  )
  VALUES (v_design_b, 1, 'starter', '{}'::jsonb, '', '1.0.0', v_owner_b);

  INSERT INTO public.billing_orders (wedding_id, buyer_user_id, order_kind, status, total_idr)
  VALUES (v_wedding_a, v_owner_a, 'initial_publish', 'draft', 99000)
  RETURNING id INTO v_order_a_draft;

  INSERT INTO public.billing_orders (wedding_id, buyer_user_id, order_kind, status, total_idr, paid_at)
  VALUES (v_wedding_b, v_owner_b, 'initial_publish', 'paid', 178000, now())
  RETURNING id INTO v_order_b_paid;

  INSERT INTO public.payment_histories (
    billing_order_id, wedding_id, entry_type, amount_idr, payment_method, recorded_by
  )
  VALUES
    (v_order_a_draft, v_wedding_a, 'payment', 99000, 'bank_transfer', v_real_admin),
    (v_order_b_paid, v_wedding_b, 'payment', 178000, 'bank_transfer', v_real_admin);

  INSERT INTO public.ai_credit_transactions (bucket, wedding_id, user_id, delta, reason, actor_user_id)
  VALUES
    ('wedding_starter', v_wedding_a, v_owner_a, 5, 'wedding_starter_grant', v_owner_a),
    ('wedding_starter', v_wedding_b, v_owner_b, 5, 'wedding_starter_grant', v_owner_b);

  INSERT INTO public.pricing_catalog (code, item_type, label, price_idr, is_active)
  VALUES ('inactive_catalog_item', 'feature', 'Legacy Addon', 25000, false);

  INSERT INTO _s2_ids (k, v) VALUES
    ('owner_a', v_owner_a),
    ('editor_a', v_editor_a),
    ('editor_a2', v_editor_a2),
    ('owner_b', v_owner_b),
    ('outsider', v_outsider),
    ('spoofed_admin', v_spoofed_admin),
    ('real_admin', v_real_admin),
    ('long_name_user', v_long_name_user),
    ('wedding_a', v_wedding_a),
    ('wedding_b', v_wedding_b),
    ('disposable_wedding', v_disposable_wedding),
    ('occ_a', v_occ_a),
    ('occ_b', v_occ_b),
    ('guest_a', v_guest_a),
    ('guest_b', v_guest_b),
    ('design_a', v_design_a),
    ('design_b', v_design_b),
    ('studio_design', v_studio_design),
    ('dv_a', v_dv_a),
    ('order_a_draft', v_order_a_draft),
    ('order_b_paid', v_order_b_paid),
    ('feat_a_free', v_feat_a_free),
    ('feat_a_paid', v_feat_a_paid);
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Verify auto-profile creation trigger (display_name, full_name, 80-char cap)
-- -----------------------------------------------------------------------------
SELECT is(
  (SELECT display_name FROM public.profiles WHERE id = (SELECT v FROM _s2_ids WHERE k = 'owner_a')),
  'Owner A',
  'Trigger auto-creates profile from raw_user_meta_data.display_name'
);

SELECT is(
  (SELECT display_name FROM public.profiles WHERE id = (SELECT v FROM _s2_ids WHERE k = 'editor_a')),
  'Editor A',
  'Trigger falls back to raw_user_meta_data.full_name when display_name absent'
);

SELECT is(
  (SELECT char_length(display_name) FROM public.profiles WHERE id = (SELECT v FROM _s2_ids WHERE k = 'long_name_user')),
  80,
  'Trigger truncates auto-created profile display_name to 80 characters'
);

-- -----------------------------------------------------------------------------
-- 3. Cross-Wedding Tenant Isolation (Owner A vs Wedding B & Outsider)
-- -----------------------------------------------------------------------------
SELECT pg_temp.set_actor((SELECT v FROM _s2_ids WHERE k = 'owner_a'));

SELECT is(
  (SELECT count(*)::integer FROM public.weddings WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_b')),
  0,
  'Owner A cannot SELECT Wedding B'
);

SELECT is(
  (SELECT count(*)::integer FROM public.weddings WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')),
  1,
  'Owner A can SELECT Wedding A'
);

SELECT is(
  (SELECT count(*)::integer FROM public.profiles),
  3,
  'Owner A can SELECT only self + co-collaborators on Wedding A (3 profiles)'
);

SELECT is(
  (SELECT count(*)::integer FROM public.profiles WHERE id = (SELECT v FROM _s2_ids WHERE k = 'owner_b')),
  0,
  'Owner A cannot SELECT unrelated Owner B profile'
);

SELECT is(
  (SELECT count(*)::integer FROM public.guests WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_b')),
  0,
  'Owner A cannot SELECT guests of Wedding B'
);

SELECT is(
  (SELECT count(*)::integer FROM public.occasions WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_b')),
  0,
  'Owner A cannot SELECT occasions of Wedding B'
);

SELECT is(
  (SELECT count(*)::integer FROM public.wishes WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_b')),
  0,
  'Owner A cannot SELECT wishes of Wedding B'
);

SELECT is(
  (SELECT count(*)::integer FROM public.designs WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_b')),
  0,
  'Owner A cannot SELECT community designs of Wedding B'
);

SELECT is(
  (SELECT count(*)::integer FROM public.designs WHERE kind = 'studio'),
  0,
  'Owner A cannot directly SELECT studio designs via public.designs'
);

SELECT is(
  (SELECT count(*)::integer FROM public.payment_histories WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_b')),
  0,
  'Owner A cannot SELECT payment_histories of Wedding B'
);

SELECT throws_ok(
  $$INSERT INTO public.guests (wedding_id, display_name, rsvp_token)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_b'), 'Cross Tenant', 'CrossTen0001')$$,
  '42501', NULL, 'Owner A cannot INSERT guest into Wedding B'
);

WITH u AS (
  UPDATE public.guests
  SET display_name = 'Tampered'
  WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_b')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM u), 0, 'Owner A cannot UPDATE guests of Wedding B');

WITH d AS (
  DELETE FROM public.weddings
  WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_b')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM d), 0, 'Owner A cannot DELETE Wedding B');

SELECT is(
  (SELECT count(*)::integer FROM public.pricing_catalog WHERE code = 'inactive_catalog_item'),
  0,
  'Non-admin authenticated user cannot SELECT inactive pricing_catalog items'
);

-- Outsider checks
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s2_ids WHERE k = 'outsider'));

SELECT is((SELECT count(*)::integer FROM public.weddings), 0, 'Outsider sees 0 weddings');
SELECT is((SELECT count(*)::integer FROM public.profiles), 1, 'Outsider sees only own profile');

SELECT throws_ok(
  $$INSERT INTO public.weddings (slug) VALUES ('outsider-direct-insert')$$,
  '42501', NULL, 'Authenticated non-admin cannot INSERT directly into weddings'
);

SELECT lives_ok(
  $$INSERT INTO public.billing_orders (wedding_id, buyer_user_id, order_kind, status, total_idr)
    VALUES (NULL, (SELECT v FROM _s2_ids WHERE k = 'outsider'), 'credit_topup', 'draft', 49000)$$,
  'Authenticated user can INSERT own draft credit_topup billing_order'
);

SELECT throws_ok(
  $$INSERT INTO public.billing_orders (wedding_id, buyer_user_id, order_kind, status, total_idr)
    VALUES (NULL, (SELECT v FROM _s2_ids WHERE k = 'outsider'), 'credit_topup', 'paid', 49000)$$,
  '42501', NULL, 'Authenticated user cannot INSERT credit_topup billing_order directly as paid'
);

-- -----------------------------------------------------------------------------
-- 4. Editor Role Boundaries on Wedding A (Allowed vs Blocked)
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s2_ids WHERE k = 'editor_a'));

-- Allowed editor reads & edits
SELECT is(
  (SELECT count(*)::integer FROM public.weddings WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')),
  1,
  'Editor A can SELECT Wedding A'
);

SELECT lives_ok(
  $$UPDATE public.weddings
    SET whatsapp_template = 'Hello {guest_name}!'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  'Editor A can UPDATE Wedding A content fields'
);

SELECT lives_ok(
  $$UPDATE public.wedding_features
    SET enabled = false
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'feat_a_free')$$,
  'Editor A can toggle free wedding_features'
);

SELECT lives_ok(
  $$INSERT INTO public.guests (wedding_id, display_name, rsvp_token)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), 'Editor Added Guest', 'EditorAdd001')$$,
  'Editor A can INSERT guests into Wedding A'
);

SELECT lives_ok(
  $$UPDATE public.wishes
    SET couple_reply = 'Thank you!'
    WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  'Editor A can moderate/reply to wishes on Wedding A'
);

SELECT throws_ok(
  $$INSERT INTO public.wishes (wedding_id, author_name, message)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), 'Fake Guest', 'Spoofed wish')$$,
  '42501', NULL, 'Editor A cannot directly INSERT into wishes (guest BFF only)'
);

SELECT throws_ok(
  $$INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'design_a'), 2, 'ai', '{}'::jsonb, 'body { background: url(https://evil.example/x); }', '1.0.0')$$,
  '42501', NULL, 'Editor A cannot directly INSERT into design_versions (server-mediated CSS sanitizer only)'
);

-- Blocked Owner-only boundaries for Editor A
SELECT is(
  (SELECT count(*)::integer FROM public.wedding_invites WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')),
  0,
  'Editor A cannot SELECT wedding_invites (Owner-only)'
);

SELECT throws_ok(
  $$INSERT INTO public.wedding_invites (wedding_id, email, token_hash)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), 'sneaky@example.com', 'editor_invite_hash')$$,
  '42501', NULL, 'Editor A cannot INSERT wedding_invites (Owner-only)'
);

WITH u AS (
  UPDATE public.wedding_invites
  SET revoked_at = now()
  WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM u), 0, 'Editor A cannot UPDATE wedding_invites');

SELECT throws_ok(
  $$UPDATE public.weddings
    SET status = 'published', published_at = now()
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  '42501',
  'Only wedding owners can change publication status',
  'Editor A cannot publish Wedding A (Owner-only)'
);

SELECT throws_ok(
  $$UPDATE public.weddings
    SET status = 'archived'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  '42501',
  'Only wedding owners can change publication status',
  'Editor A cannot archive Wedding A (Owner-only)'
);

WITH d AS (
  DELETE FROM public.weddings
  WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM d), 0, 'Editor A cannot DELETE Wedding A (Owner-only)');

WITH d AS (
  DELETE FROM public.wedding_collaborators
  WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')
    AND user_id = (SELECT v FROM _s2_ids WHERE k = 'owner_a')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM d), 0, 'Editor A cannot remove Owner A from wedding_collaborators');

WITH d AS (
  DELETE FROM public.wedding_collaborators
  WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')
    AND user_id = (SELECT v FROM _s2_ids WHERE k = 'editor_a2')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM d), 0, 'Editor A cannot remove another Editor (Editor A2)');

SELECT throws_ok(
  $$UPDATE public.wedding_features
    SET enabled = true
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'feat_a_paid')$$,
  '42501',
  'Only wedding owners can toggle paid features',
  'Editor A cannot toggle paid wedding_features (Owner-only)'
);

SELECT throws_ok(
  $$UPDATE public.designs
    SET tier = 'exclusive'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'design_a')$$,
  '42501',
  'Only wedding owners can change design tier or gallery showcase',
  'Editor A cannot change design tier (Owner-only)'
);

SELECT throws_ok(
  $$INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), (SELECT v FROM _s2_ids WHERE k = 'editor_a'), 'community', 'Sneaky Exclusive', 'exclusive')$$,
  '42501', NULL, 'Editor A cannot INSERT exclusive-tier design (Owner-only)'
);

SELECT throws_ok(
  $$INSERT INTO public.billing_orders (wedding_id, buyer_user_id, order_kind, status, total_idr)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), (SELECT v FROM _s2_ids WHERE k = 'editor_a'), 'initial_publish', 'pending_verification', 99000)$$,
  '42501', NULL, 'Editor A cannot submit wedding billing_orders (Owner-only)'
);

WITH u AS (
  UPDATE public.billing_orders
  SET status = 'pending_verification'
  WHERE id = (SELECT v FROM _s2_ids WHERE k = 'order_a_draft')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM u), 0, 'Editor A cannot UPDATE wedding billing_orders');

SELECT throws_ok(
  $$INSERT INTO public.billing_order_items (billing_order_id, item_type, label_snapshot, unit_price_idr)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'order_a_draft'), 'base_wedding', 'Base', 99000)$$,
  '42501', NULL, 'Editor A cannot INSERT billing_order_items on wedding order'
);

SELECT throws_ok(
  $$INSERT INTO public.wedding_design_entitlements (wedding_id, studio_design_id, billing_status)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), (SELECT v FROM _s2_ids WHERE k = 'studio_design'), 'pending_verification')$$,
  '42501', NULL, 'Editor A cannot INSERT wedding_design_entitlements (Owner-only)'
);

SELECT is(
  (SELECT count(*)::integer FROM public.payment_histories WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')),
  0,
  'Editor A cannot SELECT payment_histories (Owner-only)'
);

-- -----------------------------------------------------------------------------
-- 5. Owner Role Capabilities & Server-Managed Column Immutability
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s2_ids WHERE k = 'owner_a'));

-- Owner-only capabilities succeed
SELECT is(
  (SELECT count(*)::integer FROM public.wedding_invites WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')),
  1,
  'Owner A can SELECT wedding_invites for Wedding A'
);

SELECT lives_ok(
  $$INSERT INTO public.wedding_invites (wedding_id, email, token_hash, invited_by)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), 'new-editor@example.com', 'owner_invite_hash_2', (SELECT v FROM _s2_ids WHERE k = 'owner_a'))$$,
  'Owner A can INSERT wedding_invites'
);

SELECT lives_ok(
  $$UPDATE public.wedding_invites
    SET revoked_at = now()
    WHERE token_hash = 'owner_invite_hash_2'$$,
  'Owner A can UPDATE (revoke) wedding_invites'
);

SELECT lives_ok(
  $$UPDATE public.wedding_features
    SET enabled = true
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'feat_a_paid')$$,
  'Owner A can toggle paid wedding_features'
);

SELECT lives_ok(
  $$UPDATE public.designs
    SET tier = 'exclusive', showcase_in_gallery = true
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'design_a')$$,
  'Owner A can change design tier and showcase_in_gallery'
);

SELECT lives_ok(
  $$INSERT INTO public.billing_order_items (billing_order_id, item_type, label_snapshot, unit_price_idr)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'order_a_draft'), 'base_wedding', 'Base Wedding', 99000)$$,
  'Owner A can INSERT billing_order_items on draft wedding order'
);

SELECT lives_ok(
  $$UPDATE public.billing_orders
    SET status = 'pending_verification', submitted_at = now()
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'order_a_draft')$$,
  'Owner A can submit draft billing_order to pending_verification'
);

SELECT throws_ok(
  $$UPDATE public.billing_orders
    SET status = 'paid'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'order_a_draft')$$,
  '42501', NULL, 'Owner A cannot directly transition billing_orders.status to paid'
);

SELECT throws_ok(
  $$UPDATE public.billing_orders
    SET order_kind = 'credit_topup'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'order_a_draft')$$,
  '42501', NULL, 'Owner A cannot mutate wedding billing_orders.order_kind to credit_topup'
);

SELECT throws_ok(
  $$INSERT INTO public.wedding_design_entitlements (wedding_id, studio_design_id, billing_status)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), (SELECT v FROM _s2_ids WHERE k = 'studio_design'), 'paid')$$,
  '42501', NULL, 'Owner A cannot INSERT wedding_design_entitlements directly as paid'
);

SELECT lives_ok(
  $$INSERT INTO public.wedding_design_entitlements (wedding_id, studio_design_id, billing_status)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), (SELECT v FROM _s2_ids WHERE k = 'studio_design'), 'pending_verification')$$,
  'Owner A can INSERT wedding_design_entitlements as pending_verification'
);

SELECT is(
  (SELECT count(*)::integer FROM public.payment_histories WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')),
  1,
  'Owner A can SELECT payment_histories for Wedding A'
);

WITH d AS (
  DELETE FROM public.wedding_collaborators
  WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')
    AND user_id = (SELECT v FROM _s2_ids WHERE k = 'editor_a2')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM d), 1, 'Owner A can remove Editor A2 from wedding_collaborators');

WITH d AS (
  DELETE FROM public.wedding_collaborators
  WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')
    AND user_id = (SELECT v FROM _s2_ids WHERE k = 'owner_a')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM d), 0, 'Owner A cannot delete own owner row in wedding_collaborators');

SELECT throws_ok(
  $$UPDATE public.designs
    SET wedding_id = (SELECT v FROM _s2_ids WHERE k = 'disposable_wedding')
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'design_a')$$,
  '42501',
  'Cannot move a design to a different wedding',
  'Owner A cannot reparent a design to another owned wedding (prevents 10-design cap bypass)'
);

SELECT throws_ok(
  $$INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'design_a'), 2, 'ai', '{}'::jsonb, 'body { background: url(https://evil.example/x); }', '1.0.0')$$,
  '42501', NULL, 'Owner A cannot directly INSERT into design_versions (server-mediated CSS sanitizer only)'
);

WITH d AS (
  DELETE FROM public.weddings
  WHERE id = (SELECT v FROM _s2_ids WHERE k = 'disposable_wedding')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM d), 1, 'Owner A can DELETE an owned wedding');

-- Server-managed column immutability checks (even for Owner!)
SELECT lives_ok(
  $$UPDATE public.profiles
    SET display_name = 'Owner A Updated'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'owner_a')$$,
  'Owner A can update own profiles.display_name'
);

SELECT throws_ok(
  $$UPDATE public.profiles
    SET wallet_credits_balance = 999
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'owner_a')$$,
  '42501',
  'Cannot directly modify profiles.wallet_credits_balance',
  'Owner A cannot directly modify profiles.wallet_credits_balance'
);

SELECT throws_ok(
  $$UPDATE public.weddings
    SET is_paid = true
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  '42501',
  'Cannot directly modify weddings.is_paid',
  'Owner A cannot directly modify weddings.is_paid'
);

SELECT throws_ok(
  $$UPDATE public.weddings
    SET starter_credits_remaining = 99
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  '42501',
  'Cannot directly modify weddings.starter_credits_remaining',
  'Owner A cannot directly modify weddings.starter_credits_remaining'
);

SELECT throws_ok(
  $$UPDATE public.wedding_features
    SET billing_status = 'paid'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'feat_a_paid')$$,
  '42501',
  'Cannot directly modify wedding_features.billing_status',
  'Owner A cannot directly modify wedding_features.billing_status'
);

SELECT throws_ok(
  $$UPDATE public.designs
    SET exclusive_billing_status = 'paid'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'design_a')$$,
  '42501',
  'Cannot directly modify designs.exclusive_billing_status',
  'Owner A cannot directly modify designs.exclusive_billing_status'
);

SELECT throws_ok(
  $$UPDATE public.designs
    SET remix_count = 42
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'design_a')$$,
  '42501',
  'Cannot directly modify designs.remix_count',
  'Owner A cannot directly modify designs.remix_count'
);

SELECT throws_ok(
  $$INSERT INTO public.designs (wedding_id, creator_id, kind, name, exclusive_billing_status)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), (SELECT v FROM _s2_ids WHERE k = 'owner_a'), 'community', 'Spoofed Paid', 'paid')$$,
  '42501', NULL, 'Owner A cannot INSERT design with exclusive_billing_status = paid'
);

SELECT throws_ok(
  $$INSERT INTO public.ai_credit_transactions (bucket, wedding_id, user_id, delta, reason)
    VALUES ('user_wallet', (SELECT v FROM _s2_ids WHERE k = 'wedding_a'), (SELECT v FROM _s2_ids WHERE k = 'owner_a'), 100, 'topup_purchase')$$,
  '42501', NULL, 'Owner A cannot directly INSERT into ai_credit_transactions'
);

-- Editor self-removal works
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s2_ids WHERE k = 'editor_a'));

WITH d AS (
  DELETE FROM public.wedding_collaborators
  WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')
    AND user_id = (SELECT v FROM _s2_ids WHERE k = 'editor_a')
  RETURNING id
)
SELECT is((SELECT count(*)::integer FROM d), 1, 'Editor A can remove themselves from wedding_collaborators');

-- -----------------------------------------------------------------------------
-- 6. Post-publish slug lock (pre-publish allowed, post-publish blocked, admin allowed)
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s2_ids WHERE k = 'owner_a'));

SELECT lives_ok(
  $$UPDATE public.weddings
    SET slug = 'wedding-a-renamed-draft'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  'Owner A can rename slug while wedding is unpublished (published_at IS NULL)'
);

SELECT throws_ok(
  $$UPDATE public.weddings
    SET status = 'published', published_at = now()
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  '42501',
  'Cannot publish an unpaid wedding',
  'Owner A cannot publish Wedding A while is_paid is false'
);

-- Privileged server billing workflow marks Wedding A paid and sets its live design version
RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE public.designs
  SET exclusive_billing_status = 'paid'
  WHERE id = (SELECT v FROM _s2_ids WHERE k = 'design_a');
UPDATE public.weddings
  SET is_paid = true,
      published_design_version_id = (SELECT v FROM _s2_ids WHERE k = 'dv_a')
  WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a');

RESET ROLE;
SELECT pg_temp.set_actor((SELECT v FROM _s2_ids WHERE k = 'owner_a'));

SELECT lives_ok(
  $$UPDATE public.weddings
    SET status = 'published', published_at = now()
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  'Owner A can publish Wedding A once is_paid is true'
);

SELECT throws_ok(
  $$UPDATE public.weddings
    SET published_at = NULL
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  '42501',
  'Cannot change wedding published_at after publication',
  'Owner A cannot clear published_at after publication to bypass slug lock'
);

SELECT throws_ok(
  $$UPDATE public.weddings
    SET slug = 'wedding-a-post-publish-change'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  '42501',
  'Cannot change wedding slug after publication',
  'Owner A cannot change wedding slug after publication'
);

-- -----------------------------------------------------------------------------
-- 7. Spoofed user_metadata.is_saas_admin rejection vs real app_metadata admin
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s2_ids WHERE k = 'spoofed_admin'),
  '{"is_saas_admin":false}'::jsonb,
  '{"is_saas_admin":true}'::jsonb
);

SELECT is(
  private.is_saas_admin(),
  false,
  'Spoofed user_metadata.is_saas_admin = true evaluates private.is_saas_admin() as false'
);

SELECT is(
  (SELECT count(*)::integer FROM public.weddings),
  0,
  'Spoofed admin sees 0 weddings'
);

SELECT is(
  (SELECT count(*)::integer FROM public.guests),
  0,
  'Spoofed admin sees 0 guests'
);

SELECT is(
  (SELECT count(*)::integer FROM public.pricing_catalog WHERE code = 'inactive_catalog_item'),
  0,
  'Spoofed admin cannot see inactive pricing_catalog rows'
);

SELECT throws_ok(
  $$INSERT INTO public.pricing_catalog (code, item_type, label, price_idr)
    VALUES ('spoofed_price', 'feature', 'Spoofed', 0)$$,
  '42501', NULL, 'Spoofed admin cannot INSERT into pricing_catalog'
);

SELECT throws_ok(
  $$INSERT INTO public.designs (wedding_id, creator_id, kind, name, studio_published)
    VALUES (NULL, (SELECT v FROM _s2_ids WHERE k = 'spoofed_admin'), 'studio', 'Fake Studio', true)$$,
  '42501', NULL, 'Spoofed admin cannot INSERT studio designs'
);

-- Real SaaS Admin (app_metadata.is_saas_admin = true)
RESET ROLE;
SELECT pg_temp.set_actor(
  (SELECT v FROM _s2_ids WHERE k = 'real_admin'),
  '{"is_saas_admin":true}'::jsonb,
  '{}'::jsonb
);

SELECT is(
  private.is_saas_admin(),
  true,
  'Real app_metadata.is_saas_admin = true evaluates private.is_saas_admin() as true'
);

SELECT is(
  (SELECT count(*)::integer FROM public.weddings WHERE id IN (
    (SELECT v FROM _s2_ids WHERE k = 'wedding_a'),
    (SELECT v FROM _s2_ids WHERE k = 'wedding_b')
  )),
  2,
  'SaaS Admin can SELECT across all tenants (Wedding A and Wedding B)'
);

SELECT is(
  (SELECT count(*)::integer FROM public.pricing_catalog WHERE code = 'inactive_catalog_item'),
  1,
  'SaaS Admin can SELECT inactive pricing_catalog items'
);

SELECT lives_ok(
  $$UPDATE public.weddings
    SET slug = 'wedding-a-admin-override', is_paid = true, starter_credits_remaining = 10
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a')$$,
  'SaaS Admin can override locked slug and mutate server-managed wedding columns'
);

SELECT lives_ok(
  $$UPDATE public.profiles
    SET wallet_credits_balance = 50
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'owner_a')$$,
  'SaaS Admin can update profiles.wallet_credits_balance'
);

SELECT lives_ok(
  $$UPDATE public.billing_orders
    SET status = 'paid', paid_at = now()
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'order_a_draft')$$,
  'SaaS Admin can transition billing_orders to paid'
);

SELECT lives_ok(
  $$INSERT INTO public.payment_histories (billing_order_id, wedding_id, entry_type, amount_idr, payment_method, recorded_by)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'order_a_draft'), (SELECT v FROM _s2_ids WHERE k = 'wedding_a'), 'adjustment', 10000, 'manual', (SELECT v FROM _s2_ids WHERE k = 'real_admin'))$$,
  'SaaS Admin can INSERT payment_histories'
);

SELECT lives_ok(
  $$INSERT INTO public.designs (wedding_id, creator_id, kind, name, studio_published, studio_price_idr)
    VALUES (NULL, (SELECT v FROM _s2_ids WHERE k = 'real_admin'), 'studio', 'Admin Studio Theme', true, 249000)$$,
  'SaaS Admin can INSERT studio designs'
);

-- -----------------------------------------------------------------------------
-- 8. Trigger Invariants: Max 10 Designs per Wedding (+ Studio exemption)
--    and Max 50 Immutable Monotonic Design Versions (+ parent cascade delete)
-- -----------------------------------------------------------------------------
RESET ROLE;

-- Wedding A already has 1 community design (design_a). Insert 9 more (total 10).
DO $$
DECLARE
  v_wedding_a uuid := (SELECT v FROM _s2_ids WHERE k = 'wedding_a');
  v_owner_a uuid := (SELECT v FROM _s2_ids WHERE k = 'owner_a');
  i integer;
BEGIN
  FOR i IN 2..10 LOOP
    INSERT INTO public.designs (wedding_id, creator_id, kind, name)
    VALUES (v_wedding_a, v_owner_a, 'community', format('Design A%s', i));
  END LOOP;
END;
$$;

SELECT is(
  (SELECT count(*)::integer FROM public.designs WHERE wedding_id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a') AND kind = 'community'),
  10,
  'Wedding A accepts up to 10 community designs'
);

SELECT throws_ok(
  $$INSERT INTO public.designs (wedding_id, creator_id, kind, name)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'wedding_a'), (SELECT v FROM _s2_ids WHERE k = 'owner_a'), 'community', 'Design A11 Over Cap')$$,
  '23514',
  'Wedding design limit of 10 reached',
  '11th community design on same wedding is rejected by max-10 trigger'
);

-- Studio designs are exempt from the 10-design cap (insert 11 more studio designs)
DO $$
DECLARE
  v_admin uuid := (SELECT v FROM _s2_ids WHERE k = 'real_admin');
  i integer;
BEGIN
  FOR i IN 1..11 LOOP
    INSERT INTO public.designs (wedding_id, creator_id, kind, name, studio_published)
    VALUES (NULL, v_admin, 'studio', format('Studio Exemption %s', i), true);
  END LOOP;
END;
$$;

SELECT ok(
  (SELECT count(*)::integer FROM public.designs WHERE kind = 'studio') >= 12,
  'Studio designs are exempt from the max-10-per-wedding trigger'
);

-- Design Versions: service_role inserts still enforce monotonic, max 50 cap, immutability, cascade delete
SET LOCAL ROLE service_role;

SELECT throws_ok(
  $$INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'design_a'), 3, 'ai', '{}'::jsonb, '', '1.0.0')$$,
  '23514', NULL, 'Skipping version_number (1 -> 3) is rejected by monotonic version trigger'
);

DO $$
DECLARE
  v_design_a uuid := (SELECT v FROM _s2_ids WHERE k = 'design_a');
  i integer;
BEGIN
  FOR i IN 2..50 LOOP
    INSERT INTO public.design_versions (
      design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version
    )
    VALUES (v_design_a, i, 'ai', '{}'::jsonb, format('/* v%s */', i), '1.0.0');
  END LOOP;
END;
$$;

SELECT is(
  (SELECT count(*)::integer FROM public.design_versions WHERE design_id = (SELECT v FROM _s2_ids WHERE k = 'design_a')),
  50,
  'Design A accepts up to 50 monotonic design_versions'
);

SELECT throws_ok(
  $$INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
    VALUES ((SELECT v FROM _s2_ids WHERE k = 'design_a'), 51, 'ai', '{}'::jsonb, '', '1.0.0')$$,
  '23514',
  'Design version limit of 50 reached',
  '51st design_version on same design is rejected by max-50 trigger'
);

SELECT throws_ok(
  $$UPDATE public.design_versions
    SET summary = 'Mutated snapshot'
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'dv_a')$$,
  '42501',
  'design_versions rows are immutable and cannot be updated',
  'design_versions rows cannot be updated (immutable trigger)'
);

SELECT throws_ok(
  $$DELETE FROM public.design_versions
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'dv_a')$$,
  '42501',
  'design_versions rows are immutable and cannot be deleted directly',
  'design_versions rows cannot be directly deleted (immutable trigger)'
);

-- Unpoint live version before testing parent design cascade delete
UPDATE public.weddings
  SET published_design_version_id = NULL
  WHERE id = (SELECT v FROM _s2_ids WHERE k = 'wedding_a');

-- Deleting parent design row cascades cleanly to design_versions
SELECT lives_ok(
  $$DELETE FROM public.designs
    WHERE id = (SELECT v FROM _s2_ids WHERE k = 'design_a')$$,
  'Deleting parent designs row cascades deletion of its design_versions'
);

SELECT is(
  (SELECT count(*)::integer FROM public.design_versions WHERE design_id = (SELECT v FROM _s2_ids WHERE k = 'design_a')),
  0,
  'All cascaded design_versions are removed when parent design is deleted'
);

SELECT * FROM finish();
ROLLBACK;
