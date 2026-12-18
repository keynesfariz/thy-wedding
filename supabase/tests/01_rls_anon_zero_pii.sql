BEGIN;

-- =============================================================================
-- Slice 1.4 pgTAP Suite 1:
--   1. Zero-PII anon isolation across all 21 sensitive public tables (CRUD)
--   2. Active-only anon SELECT on pricing_catalog (and blocked writes)
--   3. storage.objects lockdown (anon + authenticated write denial,
--      design-references read denial, wedding-media public read)
--   4. private.* schema & SECURITY DEFINER hygiene (search_path='', no PUBLIC/anon)
-- =============================================================================

SELECT plan(121);

-- -----------------------------------------------------------------------------
-- 1. Assert RLS is enabled on all 22 public tables + storage.objects
-- -----------------------------------------------------------------------------
SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relrowsecurity = true
  ),
  22,
  'RLS is enabled on all 22 tables in public schema'
);

SELECT is(
  (
    SELECT c.relrowsecurity
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage'
      AND c.relname = 'objects'
  ),
  true,
  'RLS is enabled on storage.objects'
);

-- -----------------------------------------------------------------------------
-- 2. Seed isolated test fixtures across all 22 tables + both storage buckets
-- -----------------------------------------------------------------------------
CREATE TEMP TABLE _test_ids (
  k text PRIMARY KEY,
  v uuid NOT NULL
);
GRANT SELECT ON TABLE _test_ids TO anon, authenticated;

DO $$
DECLARE
  v_owner_id uuid := '11111111-1111-4111-8111-111111111111';
  v_wedding_id uuid;
  v_occasion_id uuid;
  v_meal_opt_id uuid;
  v_guest_id uuid;
  v_rsvp_id uuid;
  v_media_id uuid;
  v_design_id uuid;
  v_studio_design_id uuid;
  v_dv_id uuid;
  v_order_id uuid;
BEGIN
  -- Create auth.users row (triggers public.profiles auto-creation)
  INSERT INTO auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  VALUES (
    v_owner_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'anon-suite-owner@example.com',
    'not-a-real-hash',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Suite Owner"}'::jsonb,
    now(),
    now()
  );

  UPDATE public.profiles
  SET wallet_credits_balance = 25
  WHERE id = v_owner_id;

  INSERT INTO public.weddings (slug, status, is_paid, published_at)
  VALUES ('anon-suite-wedding', 'published', true, now())
  RETURNING id INTO v_wedding_id;

  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES (v_wedding_id, v_owner_id, 'owner');

  INSERT INTO public.wedding_invites (wedding_id, email, role, token_hash, invited_by)
  VALUES (v_wedding_id, 'invited-editor@example.com', 'editor', 'hash_anon_suite_invite_01', v_owner_id);

  INSERT INTO public.wedding_features (wedding_id, feature_key, is_paid_feature, enabled, billing_status)
  VALUES (v_wedding_id, 'smart_rsvp', true, true, 'paid');

  INSERT INTO public.occasions (wedding_id, title, start_at, visibility)
  VALUES (v_wedding_id, 'Intimate Akad', now() + interval '30 days', 'invite_only')
  RETURNING id INTO v_occasion_id;

  INSERT INTO public.occasion_meal_options (wedding_id, occasion_id, label)
  VALUES (v_wedding_id, v_occasion_id, 'Wagyu Set')
  RETURNING id INTO v_meal_opt_id;

  INSERT INTO public.faqs (wedding_id, occasion_id, question, answer)
  VALUES (v_wedding_id, v_occasion_id, 'Is parking available?', 'Valet is complimentary.');

  INSERT INTO public.guests (wedding_id, display_name, phone, rsvp_token)
  VALUES (v_wedding_id, 'Budi Santoso', '+6281234567890', 'AbCdEf123456')
  RETURNING id INTO v_guest_id;

  INSERT INTO public.guest_occasion_rsvps (wedding_id, guest_id, occasion_id, max_pax, status, attending_pax)
  VALUES (v_wedding_id, v_guest_id, v_occasion_id, 2, 'attending', 2)
  RETURNING id INTO v_rsvp_id;

  INSERT INTO public.rsvp_meal_selections (wedding_id, guest_occasion_rsvp_id, meal_option_id, quantity)
  VALUES (v_wedding_id, v_rsvp_id, v_meal_opt_id, 2);

  INSERT INTO public.wishes (wedding_id, guest_id, author_name, message, moderation_status)
  VALUES (v_wedding_id, v_guest_id, 'Budi Santoso', 'Selamat menempuh hidup baru!', 'approved');

  INSERT INTO public.media_assets (
    wedding_id, uploaded_by, bucket_id, storage_path, category, mime_type, size_bytes, status
  )
  VALUES (
    v_wedding_id, v_owner_id, 'wedding-media', 'weddings/anon-suite/hero.webp',
    'hero', 'image/webp', 120000, 'ready'
  )
  RETURNING id INTO v_media_id;

  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier)
  VALUES (v_wedding_id, v_owner_id, 'community', 'Editorial Ivory', 'open')
  RETURNING id INTO v_design_id;

  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier, studio_published, studio_price_idr)
  VALUES (NULL, v_owner_id, 'studio', 'Studio Atelier', 'open', true, 199000)
  RETURNING id INTO v_studio_design_id;

  INSERT INTO public.design_versions (
    design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version, created_by
  )
  VALUES (
    v_design_id, 1, 'starter', '{"bg":"#fff"}'::jsonb, ':root{}', '1.0.0', v_owner_id
  )
  RETURNING id INTO v_dv_id;

  INSERT INTO public.generation_runs (
    design_id, wedding_id, actor_user_id, parent_version_id, status, phase, credit_source
  )
  VALUES (
    v_design_id, v_wedding_id, v_owner_id, v_dv_id, 'succeeded', 'completed', 'wedding_starter'
  );

  INSERT INTO public.billing_orders (
    wedding_id, buyer_user_id, order_kind, status, total_idr
  )
  VALUES (
    v_wedding_id, v_owner_id, 'initial_publish', 'paid', 178000
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.billing_order_items (
    billing_order_id, item_type, catalog_code, label_snapshot, unit_price_idr
  )
  VALUES (
    v_order_id, 'base_wedding', 'base_wedding', 'Base Wedding Invitation', 99000
  );

  INSERT INTO public.payment_histories (
    billing_order_id, wedding_id, entry_type, amount_idr, payment_method, recorded_by
  )
  VALUES (
    v_order_id, v_wedding_id, 'payment', 178000, 'bank_transfer', v_owner_id
  );

  INSERT INTO public.wedding_design_entitlements (
    wedding_id, studio_design_id, billing_order_id, billing_status, unlocked_at
  )
  VALUES (
    v_wedding_id, v_studio_design_id, v_order_id, 'paid', now()
  );

  INSERT INTO public.ai_credit_transactions (
    bucket, wedding_id, user_id, delta, reason, actor_user_id
  )
  VALUES (
    'wedding_starter', v_wedding_id, v_owner_id, 5, 'wedding_starter_grant', v_owner_id
  );

  -- Inactive pricing_catalog entry (must be invisible to anon)
  INSERT INTO public.pricing_catalog (code, item_type, label, price_idr, is_active)
  VALUES ('retired_feature_test', 'feature', 'Retired Feature', 50000, false);

  -- Storage fixture objects in both buckets
  INSERT INTO storage.objects (bucket_id, name, owner, metadata)
  VALUES
    ('wedding-media', 'test/anon-suite-public.webp', v_owner_id, '{"mimetype":"image/webp"}'::jsonb),
    ('design-references', 'test/anon-suite-private.webp', v_owner_id, '{"mimetype":"image/webp"}'::jsonb);

  INSERT INTO _test_ids (k, v) VALUES
    ('owner', v_owner_id),
    ('wedding', v_wedding_id),
    ('occasion', v_occasion_id),
    ('meal_opt', v_meal_opt_id),
    ('guest', v_guest_id),
    ('rsvp', v_rsvp_id),
    ('media', v_media_id),
    ('design', v_design_id),
    ('studio_design', v_studio_design_id),
    ('dv', v_dv_id),
    ('order', v_order_id);
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Switch to anon role: verify active-only pricing_catalog & 21-table zero-PII
-- -----------------------------------------------------------------------------
SET LOCAL ROLE anon;

-- 3a. pricing_catalog: active rows readable, inactive rows hidden, writes blocked
SELECT is(
  (SELECT count(*)::integer FROM public.pricing_catalog),
  10,
  'anon can SELECT only the 10 active pricing_catalog rows'
);

SELECT is(
  (SELECT count(*)::integer FROM public.pricing_catalog WHERE code = 'retired_feature_test'),
  0,
  'anon cannot SELECT inactive pricing_catalog rows'
);

SELECT throws_ok(
  $$INSERT INTO public.pricing_catalog (code, item_type, label, price_idr) VALUES ('anon_inject', 'feature', 'Hack', 0)$$,
  '42501',
  NULL,
  'anon cannot INSERT into pricing_catalog'
);

UPDATE public.pricing_catalog SET price_idr = 0 WHERE code = 'base_wedding';
SELECT is(
  (SELECT price_idr FROM public.pricing_catalog WHERE code = 'base_wedding'),
  99000::bigint,
  'anon cannot UPDATE pricing_catalog'
);

DELETE FROM public.pricing_catalog WHERE code = 'base_wedding';
SELECT is(
  (SELECT count(*)::integer FROM public.pricing_catalog WHERE code = 'base_wedding'),
  1,
  'anon cannot DELETE from pricing_catalog'
);

-- 3b. public_gallery_designs view must not be directly selectable by anon
SELECT throws_ok(
  $$SELECT count(*) FROM public.public_gallery_designs$$,
  '42501',
  NULL,
  'anon cannot SELECT public_gallery_designs view directly'
);

-- 3c. All 21 sensitive tables: anon SELECT returns 0 rows
SELECT is((SELECT count(*)::integer FROM public.profiles), 0, 'anon SELECT profiles returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.weddings), 0, 'anon SELECT weddings returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.wedding_collaborators), 0, 'anon SELECT wedding_collaborators returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.wedding_invites), 0, 'anon SELECT wedding_invites returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.wedding_features), 0, 'anon SELECT wedding_features returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.occasions), 0, 'anon SELECT occasions returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.occasion_meal_options), 0, 'anon SELECT occasion_meal_options returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.faqs), 0, 'anon SELECT faqs returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.guests), 0, 'anon SELECT guests returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.guest_occasion_rsvps), 0, 'anon SELECT guest_occasion_rsvps returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.rsvp_meal_selections), 0, 'anon SELECT rsvp_meal_selections returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.wishes), 0, 'anon SELECT wishes returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.media_assets), 0, 'anon SELECT media_assets returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.designs), 0, 'anon SELECT designs returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.design_versions), 0, 'anon SELECT design_versions returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.generation_runs), 0, 'anon SELECT generation_runs returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.billing_orders), 0, 'anon SELECT billing_orders returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.billing_order_items), 0, 'anon SELECT billing_order_items returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.payment_histories), 0, 'anon SELECT payment_histories returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.wedding_design_entitlements), 0, 'anon SELECT wedding_design_entitlements returns 0 rows');
SELECT is((SELECT count(*)::integer FROM public.ai_credit_transactions), 0, 'anon SELECT ai_credit_transactions returns 0 rows');

-- 3d. All 21 sensitive tables: anon INSERT raises 42501
SELECT throws_ok(
  $$INSERT INTO public.profiles (id, display_name) VALUES ('22222222-2222-4222-8222-222222222222', 'Anon')$$,
  '42501', NULL, 'anon cannot INSERT profiles'
);
SELECT throws_ok(
  $$INSERT INTO public.weddings (slug) VALUES ('anon-created-slug')$$,
  '42501', NULL, 'anon cannot INSERT weddings'
);
SELECT throws_ok(
  $$INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), (SELECT v FROM _test_ids WHERE k = 'owner'), 'editor')$$,
  '42501', NULL, 'anon cannot INSERT wedding_collaborators'
);
SELECT throws_ok(
  $$INSERT INTO public.wedding_invites (wedding_id, email, token_hash)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), 'x@example.com', 'anon_tok_hash')$$,
  '42501', NULL, 'anon cannot INSERT wedding_invites'
);
SELECT throws_ok(
  $$INSERT INTO public.wedding_features (wedding_id, feature_key, is_paid_feature)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), 'wishes', true)$$,
  '42501', NULL, 'anon cannot INSERT wedding_features'
);
SELECT throws_ok(
  $$INSERT INTO public.occasions (wedding_id, title, start_at)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), 'Anon Event', now())$$,
  '42501', NULL, 'anon cannot INSERT occasions'
);
SELECT throws_ok(
  $$INSERT INTO public.occasion_meal_options (wedding_id, occasion_id, label)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), (SELECT v FROM _test_ids WHERE k = 'occasion'), 'Vegan')$$,
  '42501', NULL, 'anon cannot INSERT occasion_meal_options'
);
SELECT throws_ok(
  $$INSERT INTO public.faqs (wedding_id, question, answer)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), 'Q?', 'A.')$$,
  '42501', NULL, 'anon cannot INSERT faqs'
);
SELECT throws_ok(
  $$INSERT INTO public.guests (wedding_id, display_name, rsvp_token)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), 'Anon Guest', 'ZyXwVu654321')$$,
  '42501', NULL, 'anon cannot INSERT guests'
);
SELECT throws_ok(
  $$INSERT INTO public.guest_occasion_rsvps (wedding_id, guest_id, occasion_id, max_pax)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), (SELECT v FROM _test_ids WHERE k = 'guest'), (SELECT v FROM _test_ids WHERE k = 'occasion'), 2)$$,
  '42501', NULL, 'anon cannot INSERT guest_occasion_rsvps'
);
SELECT throws_ok(
  $$INSERT INTO public.rsvp_meal_selections (wedding_id, guest_occasion_rsvp_id, meal_option_id, quantity)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), (SELECT v FROM _test_ids WHERE k = 'rsvp'), (SELECT v FROM _test_ids WHERE k = 'meal_opt'), 1)$$,
  '42501', NULL, 'anon cannot INSERT rsvp_meal_selections'
);
SELECT throws_ok(
  $$INSERT INTO public.wishes (wedding_id, author_name, message)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), 'Anon', 'Hello')$$,
  '42501', NULL, 'anon cannot INSERT wishes directly'
);
SELECT throws_ok(
  $$INSERT INTO public.media_assets (wedding_id, bucket_id, storage_path, category, mime_type, size_bytes)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), 'wedding-media', 'anon/hack.webp', 'hero', 'image/webp', 1000)$$,
  '42501', NULL, 'anon cannot INSERT media_assets'
);
SELECT throws_ok(
  $$INSERT INTO public.designs (wedding_id, kind, name)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), 'community', 'Anon Design')$$,
  '42501', NULL, 'anon cannot INSERT designs'
);
SELECT throws_ok(
  $$INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'design'), 2, 'manual', '{}'::jsonb, '', '1.0.0')$$,
  '42501', NULL, 'anon cannot INSERT design_versions'
);
SELECT throws_ok(
  $$INSERT INTO public.generation_runs (design_id, wedding_id, actor_user_id, credit_source)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'design'), (SELECT v FROM _test_ids WHERE k = 'wedding'), (SELECT v FROM _test_ids WHERE k = 'owner'), 'wedding_starter')$$,
  '42501', NULL, 'anon cannot INSERT generation_runs'
);
SELECT throws_ok(
  $$INSERT INTO public.billing_orders (wedding_id, buyer_user_id, order_kind, total_idr)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), (SELECT v FROM _test_ids WHERE k = 'owner'), 'initial_publish', 99000)$$,
  '42501', NULL, 'anon cannot INSERT billing_orders'
);
SELECT throws_ok(
  $$INSERT INTO public.billing_order_items (billing_order_id, item_type, label_snapshot, unit_price_idr)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'order'), 'base_wedding', 'Base', 99000)$$,
  '42501', NULL, 'anon cannot INSERT billing_order_items'
);
SELECT throws_ok(
  $$INSERT INTO public.payment_histories (wedding_id, entry_type, amount_idr, payment_method, recorded_by)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), 'payment', 99000, 'cash', (SELECT v FROM _test_ids WHERE k = 'owner'))$$,
  '42501', NULL, 'anon cannot INSERT payment_histories'
);
SELECT throws_ok(
  $$INSERT INTO public.wedding_design_entitlements (wedding_id, studio_design_id)
    VALUES ((SELECT v FROM _test_ids WHERE k = 'wedding'), (SELECT v FROM _test_ids WHERE k = 'studio_design'))$$,
  '42501', NULL, 'anon cannot INSERT wedding_design_entitlements'
);
SELECT throws_ok(
  $$INSERT INTO public.ai_credit_transactions (bucket, wedding_id, user_id, delta, reason)
    VALUES ('user_wallet', (SELECT v FROM _test_ids WHERE k = 'wedding'), (SELECT v FROM _test_ids WHERE k = 'owner'), 100, 'admin_grant')$$,
  '42501', NULL, 'anon cannot INSERT ai_credit_transactions'
);

-- 3e. All 21 sensitive tables: anon UPDATE and DELETE affect 0 rows
WITH u AS (UPDATE public.profiles SET display_name = 'Hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE profiles affects 0 rows');

WITH u AS (UPDATE public.weddings SET locale = 'en' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE weddings affects 0 rows');

WITH u AS (UPDATE public.wedding_collaborators SET role = 'editor' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE wedding_collaborators affects 0 rows');

WITH u AS (UPDATE public.wedding_invites SET revoked_at = now() RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE wedding_invites affects 0 rows');

WITH u AS (UPDATE public.wedding_features SET enabled = false RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE wedding_features affects 0 rows');

WITH u AS (UPDATE public.occasions SET title = 'Hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE occasions affects 0 rows');

WITH u AS (UPDATE public.occasion_meal_options SET label = 'Hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE occasion_meal_options affects 0 rows');

WITH u AS (UPDATE public.faqs SET answer = 'Hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE faqs affects 0 rows');

WITH u AS (UPDATE public.guests SET display_name = 'Hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE guests affects 0 rows');

WITH u AS (UPDATE public.guest_occasion_rsvps SET dietary_notes = 'Hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE guest_occasion_rsvps affects 0 rows');

WITH u AS (UPDATE public.rsvp_meal_selections SET quantity = 9 RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE rsvp_meal_selections affects 0 rows');

WITH u AS (UPDATE public.wishes SET message = 'Hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE wishes affects 0 rows');

WITH u AS (UPDATE public.media_assets SET status = 'expired' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE media_assets affects 0 rows');

WITH u AS (UPDATE public.designs SET name = 'Hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE designs affects 0 rows');

WITH u AS (UPDATE public.design_versions SET summary = 'Hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE design_versions affects 0 rows');

WITH u AS (UPDATE public.generation_runs SET error_code = 'hacked' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE generation_runs affects 0 rows');

WITH u AS (UPDATE public.billing_orders SET status = 'cancelled' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE billing_orders affects 0 rows');

WITH u AS (UPDATE public.billing_order_items SET unit_price_idr = 0 RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE billing_order_items affects 0 rows');

WITH u AS (UPDATE public.payment_histories SET amount_idr = 0 RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE payment_histories affects 0 rows');

WITH u AS (UPDATE public.wedding_design_entitlements SET billing_status = 'paid' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE wedding_design_entitlements affects 0 rows');

WITH u AS (UPDATE public.ai_credit_transactions SET delta = 999 RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon UPDATE ai_credit_transactions affects 0 rows');

WITH d AS (DELETE FROM public.profiles RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE profiles affects 0 rows');

WITH d AS (DELETE FROM public.weddings RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE weddings affects 0 rows');

WITH d AS (DELETE FROM public.wedding_collaborators RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE wedding_collaborators affects 0 rows');

WITH d AS (DELETE FROM public.wedding_invites RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE wedding_invites affects 0 rows');

WITH d AS (DELETE FROM public.wedding_features RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE wedding_features affects 0 rows');

WITH d AS (DELETE FROM public.occasions RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE occasions affects 0 rows');

WITH d AS (DELETE FROM public.occasion_meal_options RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE occasion_meal_options affects 0 rows');

WITH d AS (DELETE FROM public.faqs RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE faqs affects 0 rows');

WITH d AS (DELETE FROM public.guests RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE guests affects 0 rows');

WITH d AS (DELETE FROM public.guest_occasion_rsvps RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE guest_occasion_rsvps affects 0 rows');

WITH d AS (DELETE FROM public.rsvp_meal_selections RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE rsvp_meal_selections affects 0 rows');

WITH d AS (DELETE FROM public.wishes RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE wishes affects 0 rows');

WITH d AS (DELETE FROM public.media_assets RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE media_assets affects 0 rows');

WITH d AS (DELETE FROM public.designs RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE designs affects 0 rows');

WITH d AS (DELETE FROM public.design_versions RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE design_versions affects 0 rows');

WITH d AS (DELETE FROM public.generation_runs RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE generation_runs affects 0 rows');

WITH d AS (DELETE FROM public.billing_orders RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE billing_orders affects 0 rows');

WITH d AS (DELETE FROM public.billing_order_items RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE billing_order_items affects 0 rows');

WITH d AS (DELETE FROM public.payment_histories RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE payment_histories affects 0 rows');

WITH d AS (DELETE FROM public.wedding_design_entitlements RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE wedding_design_entitlements affects 0 rows');

WITH d AS (DELETE FROM public.ai_credit_transactions RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon DELETE ai_credit_transactions affects 0 rows');

-- -----------------------------------------------------------------------------
-- 4. storage.objects lockdown for anon
-- -----------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::integer FROM storage.objects WHERE bucket_id = 'wedding-media' AND name = 'test/anon-suite-public.webp'),
  1,
  'anon can SELECT public objects in wedding-media bucket'
);

SELECT is(
  (SELECT count(*)::integer FROM storage.objects WHERE bucket_id = 'design-references'),
  0,
  'anon cannot SELECT private objects in design-references bucket'
);

SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name) VALUES ('wedding-media', 'test/anon-upload.webp')$$,
  '42501', NULL, 'anon cannot INSERT into storage.objects (wedding-media)'
);

SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name) VALUES ('design-references', 'test/anon-ref.webp')$$,
  '42501', NULL, 'anon cannot INSERT into storage.objects (design-references)'
);

WITH u AS (UPDATE storage.objects SET name = 'test/hacked.webp' WHERE bucket_id = 'wedding-media' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon cannot UPDATE storage.objects (wedding-media)');

WITH u AS (UPDATE storage.objects SET name = 'test/hacked-ref.webp' WHERE bucket_id = 'design-references' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'anon cannot UPDATE storage.objects (design-references)');

SELECT set_config('storage.allow_delete_query', 'true', true);

WITH d AS (DELETE FROM storage.objects WHERE bucket_id = 'wedding-media' RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon cannot DELETE from storage.objects (wedding-media)');

WITH d AS (DELETE FROM storage.objects WHERE bucket_id = 'design-references' RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'anon cannot DELETE from storage.objects (design-references)');

-- -----------------------------------------------------------------------------
-- 5. anon cannot execute private.* helpers directly
-- -----------------------------------------------------------------------------
SELECT throws_ok(
  $$SELECT private.is_saas_admin()$$,
  '42501', NULL, 'anon cannot execute private.is_saas_admin()'
);

SELECT throws_ok(
  $$SELECT private.is_wedding_member((SELECT v FROM _test_ids WHERE k = 'wedding'))$$,
  '42501', NULL, 'anon cannot execute private.is_wedding_member()'
);

SELECT throws_ok(
  $$SELECT private.uuidv7()$$,
  '42501', NULL, 'anon cannot execute private.uuidv7()'
);

-- -----------------------------------------------------------------------------
-- 6. storage.objects lockdown for authenticated
-- -----------------------------------------------------------------------------
RESET ROLE;
SELECT set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', '11111111-1111-4111-8111-111111111111',
    'role', 'authenticated',
    'app_metadata', json_build_object('is_saas_admin', false)
  )::text,
  true
);
SET LOCAL ROLE authenticated;

SELECT is(
  (SELECT count(*)::integer FROM storage.objects WHERE bucket_id = 'wedding-media' AND name = 'test/anon-suite-public.webp'),
  1,
  'authenticated can SELECT public objects in wedding-media bucket'
);

SELECT is(
  (SELECT count(*)::integer FROM storage.objects WHERE bucket_id = 'design-references'),
  0,
  'authenticated cannot SELECT private objects in design-references bucket'
);

SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name) VALUES ('wedding-media', 'test/auth-upload.webp')$$,
  '42501', NULL, 'authenticated cannot INSERT into storage.objects (wedding-media)'
);

SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name) VALUES ('design-references', 'test/auth-ref.webp')$$,
  '42501', NULL, 'authenticated cannot INSERT into storage.objects (design-references)'
);

WITH u AS (UPDATE storage.objects SET name = 'test/auth-hacked.webp' WHERE bucket_id = 'wedding-media' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'authenticated cannot UPDATE storage.objects (wedding-media)');

WITH u AS (UPDATE storage.objects SET name = 'test/auth-hacked-ref.webp' WHERE bucket_id = 'design-references' RETURNING id)
SELECT is((SELECT count(*)::integer FROM u), 0, 'authenticated cannot UPDATE storage.objects (design-references)');

SELECT set_config('storage.allow_delete_query', 'true', true);

WITH d AS (DELETE FROM storage.objects WHERE bucket_id = 'wedding-media' RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'authenticated cannot DELETE from storage.objects (wedding-media)');

WITH d AS (DELETE FROM storage.objects WHERE bucket_id = 'design-references' RETURNING id)
SELECT is((SELECT count(*)::integer FROM d), 0, 'authenticated cannot DELETE from storage.objects (design-references)');

-- -----------------------------------------------------------------------------
-- 7. private.* schema, SECURITY DEFINER, search_path='', and policy hygiene
-- -----------------------------------------------------------------------------
RESET ROLE;

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
      AND (
        p.proconfig IS NULL
        OR NOT EXISTS (
          SELECT 1
          FROM unnest(p.proconfig) AS cfg
          WHERE cfg IN ('search_path=', 'search_path=""')
        )
      )
  ),
  0,
  'Every function in schema private sets search_path = '''''
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
      AND p.proname IN (
        'uuidv7',
        'is_saas_admin',
        'is_wedding_member',
        'is_wedding_owner',
        'shares_wedding_with',
        'wedding_role'
      )
      AND p.prosecdef = true
  ),
  6,
  'All 6 private helper functions are SECURITY DEFINER'
);

SELECT is(
  has_schema_privilege('anon', 'private', 'USAGE'),
  false,
  'anon has no USAGE privilege on schema private'
);

SELECT is(
  has_schema_privilege('public', 'private', 'USAGE'),
  false,
  'PUBLIC has no USAGE privilege on schema private'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
      AND (
        has_function_privilege('anon', p.oid, 'EXECUTE')
        OR has_function_privilege('public', p.oid, 'EXECUTE')
      )
  ),
  0,
  'Neither anon nor PUBLIC has EXECUTE privilege on any private.* function'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename <> 'pricing_catalog'
      AND ('anon' = ANY (roles) OR 'public' = ANY (roles))
  ),
  0,
  'Zero anon/public RLS policies exist on the 21 sensitive public tables'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'pricing_catalog'
      AND 'anon' = ANY (roles)
      AND cmd = 'SELECT'
  ),
  1,
  'Exactly one anon SELECT RLS policy exists on pricing_catalog'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd IN ('INSERT', 'UPDATE', 'DELETE')
  ),
  0,
  'Zero INSERT/UPDATE/DELETE RLS policies exist on storage.objects'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd = 'SELECT'
  ),
  1,
  'Exactly one SELECT RLS policy exists on storage.objects (wedding-media public read)'
);

RESET ROLE;
SELECT throws_ok(
  $$DELETE FROM public.occasions WHERE id = (SELECT v FROM _test_ids WHERE k = 'occasion')$$,
  '23503', NULL, 'Deleting an occasion cannot make a scoped FAQ public'
);

SELECT * FROM finish();
ROLLBACK;
