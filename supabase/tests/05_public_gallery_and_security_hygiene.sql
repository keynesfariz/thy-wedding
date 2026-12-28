BEGIN;

-- =============================================================================
-- Slice 8.1 pgTAP Suite 05: Shared Gallery View & Global Function Security Hygiene
--   1. public_gallery_designs column projection (zero PII, zero wallet balance,
--      zero raw_css, zero prompt_summary, exact expected column allowlist)
--   2. Direct anon & authenticated SELECT denial on public_gallery_designs;
--      service_role SELECT granted
--   3. public_gallery_designs visibility rules:
--      - Includes published Studio Designs (with non-null current_version_id)
--      - Excludes unpublished Studio Designs & Studio Designs without version
--      - Includes published Open Community Designs
--      - Excludes unpublished/draft Community Designs
--      - Excludes published Exclusive Community Designs when showcase_in_gallery = false
--      - Includes published Exclusive Community Designs when showcase_in_gallery = true
--   4. Catalog-wide function security hygiene:
--      - Every private.* function and every SECURITY DEFINER function in
--        public/private enforces SET search_path = ''
--      - Every private.* function and every SECURITY DEFINER function in
--        public/private revokes EXECUTE from PUBLIC and anon
-- =============================================================================

SELECT no_plan();

CREATE TEMP TABLE _s8_g5 (
  k text PRIMARY KEY,
  v uuid NOT NULL
);
GRANT SELECT ON TABLE _s8_g5 TO service_role;

-- -----------------------------------------------------------------------------
-- 1. public_gallery_designs column projection & access privileges
-- -----------------------------------------------------------------------------
SELECT is(
  (
    SELECT array_agg(c.column_name::text ORDER BY c.ordinal_position)
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'public_gallery_designs'
  ),
  ARRAY[
    'design_id',
    'design_version_id',
    'kind',
    'name',
    'tier',
    'studio_price_idr',
    'remix_count',
    'creator_display_name',
    'creator_avatar_url',
    'published_at'
  ]::text[],
  'public_gallery_designs projects only the exact zero-PII, zero-wallet allowlist of columns'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'public_gallery_designs'
      AND c.column_name IN (
        'wallet_credits_balance',
        'email',
        'phone',
        'partners',
        'slug',
        'wedding_id',
        'creator_id',
        'raw_css',
        'prompt_summary'
      )
  ),
  0,
  'public_gallery_designs contains zero PII, zero wallet_credits_balance, zero raw_css, and zero prompt_summary'
);

SELECT ok(
  NOT has_table_privilege('public', 'public.public_gallery_designs', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.public_gallery_designs', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.public_gallery_designs', 'SELECT')
  AND has_table_privilege('service_role', 'public.public_gallery_designs', 'SELECT'),
  'public_gallery_designs denies direct PUBLIC, anon, and authenticated SELECT and grants service_role'
);

-- Direct runtime SELECT denial for anon & authenticated
SET LOCAL ROLE anon;
SELECT throws_ok(
  'SELECT * FROM public.public_gallery_designs LIMIT 1',
  '42501',
  NULL,
  'anon receives permission denied on direct SELECT from public_gallery_designs'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT throws_ok(
  'SELECT * FROM public.public_gallery_designs LIMIT 1',
  '42501',
  NULL,
  'authenticated receives permission denied on direct SELECT from public_gallery_designs'
);
RESET ROLE;

-- -----------------------------------------------------------------------------
-- 2. Seed Studio & Community Designs across all visibility states
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_user uuid := '85000000-0000-4000-8000-000000000001';

  v_studio_pub uuid;
  v_studio_pub_v1 uuid;
  v_studio_unpub uuid;
  v_studio_unpub_v1 uuid;
  v_studio_novers uuid;

  v_w_open_pub uuid;
  v_d_open_pub uuid;
  v_d_open_pub_v1 uuid;

  v_w_open_draft uuid;
  v_d_open_draft uuid;
  v_d_open_draft_v1 uuid;

  v_w_excl_hidden uuid;
  v_d_excl_hidden uuid;
  v_d_excl_hidden_v1 uuid;

  v_w_excl_shown uuid;
  v_d_excl_shown uuid;
  v_d_excl_shown_v1 uuid;
BEGIN
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  VALUES (
    v_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    's8-g5@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Gallery Creator"}'::jsonb, now(), now()
  );

  -- Studio: published with version (VISIBLE)
  INSERT INTO public.designs (kind, name, studio_published, studio_price_idr)
  VALUES ('studio', 'G5 Studio Published', true, 99000)
  RETURNING id INTO v_studio_pub;
  INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
  VALUES (v_studio_pub, 1, 'studio_seed', '{}'::jsonb, '/* s */', '1')
  RETURNING id INTO v_studio_pub_v1;
  UPDATE public.designs
  SET current_version_id = v_studio_pub_v1, studio_published_version_id = v_studio_pub_v1
  WHERE id = v_studio_pub;

  -- Studio: unpublished with version (HIDDEN)
  INSERT INTO public.designs (kind, name, studio_published, studio_price_idr)
  VALUES ('studio', 'G5 Studio Draft', false, 0)
  RETURNING id INTO v_studio_unpub;
  INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
  VALUES (v_studio_unpub, 1, 'studio_seed', '{}'::jsonb, '/* s */', '1')
  RETURNING id INTO v_studio_unpub_v1;
  UPDATE public.designs SET current_version_id = v_studio_unpub_v1 WHERE id = v_studio_unpub;

  -- Studio: published without current_version_id (HIDDEN)
  INSERT INTO public.designs (kind, name, studio_published, studio_price_idr)
  VALUES ('studio', 'G5 Studio No Version', true, 0)
  RETURNING id INTO v_studio_novers;

  -- Community Open on Published Wedding (VISIBLE)
  INSERT INTO public.weddings (slug, status, is_paid) VALUES ('g5-open-pub', 'draft', true)
  RETURNING id INTO v_w_open_pub;
  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier)
  VALUES (v_w_open_pub, v_user, 'community', 'G5 Open Published', 'open')
  RETURNING id INTO v_d_open_pub;
  INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
  VALUES (v_d_open_pub, 1, 'ai', '{}'::jsonb, '/* op */', '1')
  RETURNING id INTO v_d_open_pub_v1;
  UPDATE public.designs SET current_version_id = v_d_open_pub_v1 WHERE id = v_d_open_pub;
  UPDATE public.weddings SET status = 'published', published_at = now(), published_design_version_id = v_d_open_pub_v1
  WHERE id = v_w_open_pub;

  -- Community Open on Draft Wedding (HIDDEN)
  INSERT INTO public.weddings (slug, status, is_paid) VALUES ('g5-open-draft', 'draft', false)
  RETURNING id INTO v_w_open_draft;
  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier)
  VALUES (v_w_open_draft, v_user, 'community', 'G5 Open Draft', 'open')
  RETURNING id INTO v_d_open_draft;
  INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
  VALUES (v_d_open_draft, 1, 'ai', '{}'::jsonb, '/* od */', '1')
  RETURNING id INTO v_d_open_draft_v1;
  UPDATE public.designs SET current_version_id = v_d_open_draft_v1 WHERE id = v_d_open_draft;

  -- Community Exclusive on Published Wedding with showcase_in_gallery = false (HIDDEN)
  INSERT INTO public.weddings (slug, status, is_paid) VALUES ('g5-excl-hidden', 'draft', true)
  RETURNING id INTO v_w_excl_hidden;
  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier, exclusive_billing_status, showcase_in_gallery)
  VALUES (v_w_excl_hidden, v_user, 'community', 'G5 Excl Hidden', 'exclusive', 'paid', false)
  RETURNING id INTO v_d_excl_hidden;
  INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
  VALUES (v_d_excl_hidden, 1, 'ai', '{}'::jsonb, '/* eh */', '1')
  RETURNING id INTO v_d_excl_hidden_v1;
  UPDATE public.designs SET current_version_id = v_d_excl_hidden_v1 WHERE id = v_d_excl_hidden;
  UPDATE public.weddings SET status = 'published', published_at = now(), published_design_version_id = v_d_excl_hidden_v1
  WHERE id = v_w_excl_hidden;

  -- Community Exclusive on Published Wedding with showcase_in_gallery = true (VISIBLE)
  INSERT INTO public.weddings (slug, status, is_paid) VALUES ('g5-excl-shown', 'draft', true)
  RETURNING id INTO v_w_excl_shown;
  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier, exclusive_billing_status, showcase_in_gallery)
  VALUES (v_w_excl_shown, v_user, 'community', 'G5 Excl Shown', 'exclusive', 'paid', true)
  RETURNING id INTO v_d_excl_shown;
  INSERT INTO public.design_versions (design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version)
  VALUES (v_d_excl_shown, 1, 'ai', '{}'::jsonb, '/* es */', '1')
  RETURNING id INTO v_d_excl_shown_v1;
  UPDATE public.designs SET current_version_id = v_d_excl_shown_v1 WHERE id = v_d_excl_shown;
  UPDATE public.weddings SET status = 'published', published_at = now(), published_design_version_id = v_d_excl_shown_v1
  WHERE id = v_w_excl_shown;

  INSERT INTO _s8_g5 (k, v) VALUES
    ('studio_pub', v_studio_pub),
    ('studio_unpub', v_studio_unpub),
    ('studio_novers', v_studio_novers),
    ('open_pub', v_d_open_pub),
    ('open_draft', v_d_open_draft),
    ('excl_hidden', v_d_excl_hidden),
    ('excl_shown', v_d_excl_shown);
END $$;

-- Verify visibility rules via service_role
SET LOCAL ROLE service_role;

SELECT ok(
  EXISTS (SELECT 1 FROM public.public_gallery_designs WHERE design_id = (SELECT v FROM _s8_g5 WHERE k = 'studio_pub')),
  'Published Studio Design with studio_published_version_id is visible in public_gallery_designs'
);

SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.public_gallery_designs WHERE design_id = (SELECT v FROM _s8_g5 WHERE k = 'studio_unpub')),
  'Unpublished Studio Design is excluded from public_gallery_designs'
);

SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.public_gallery_designs WHERE design_id = (SELECT v FROM _s8_g5 WHERE k = 'studio_novers')),
  'Published Studio Design with NULL studio_published_version_id is excluded from public_gallery_designs'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.public_gallery_designs WHERE design_id = (SELECT v FROM _s8_g5 WHERE k = 'open_pub')),
  'Published Open Community Design is visible in public_gallery_designs'
);

SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.public_gallery_designs WHERE design_id = (SELECT v FROM _s8_g5 WHERE k = 'open_draft')),
  'Draft Community Design is excluded from public_gallery_designs'
);

SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.public_gallery_designs WHERE design_id = (SELECT v FROM _s8_g5 WHERE k = 'excl_hidden')),
  'Published Exclusive Community Design with showcase_in_gallery = false is excluded from public_gallery_designs'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.public_gallery_designs WHERE design_id = (SELECT v FROM _s8_g5 WHERE k = 'excl_shown')),
  'Published Exclusive Community Design with showcase_in_gallery = true is visible in public_gallery_designs'
);

RESET ROLE;

-- -----------------------------------------------------------------------------
-- 3. Catalog-wide private.* & SECURITY DEFINER function hygiene
-- -----------------------------------------------------------------------------
SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('public', 'private')
      AND p.prokind = 'f'
      AND (n.nspname = 'private' OR p.prosecdef = true)
      AND (
        p.proconfig IS NULL
        OR NOT ('search_path=""' = ANY(p.proconfig))
      )
  ),
  0,
  'Every private.* and SECURITY DEFINER function in public/private enforces SET search_path = '''''
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('public', 'private')
      AND p.prokind = 'f'
      AND (n.nspname = 'private' OR p.prosecdef = true)
      AND (
        has_function_privilege('public', p.oid, 'EXECUTE')
        OR has_function_privilege('anon', p.oid, 'EXECUTE')
      )
  ),
  0,
  'Every private.* and SECURITY DEFINER function in public/private revokes EXECUTE from PUBLIC and anon'
);

SELECT * FROM finish();
ROLLBACK;
