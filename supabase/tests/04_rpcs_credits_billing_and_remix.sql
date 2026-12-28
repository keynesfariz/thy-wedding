BEGIN;

-- =============================================================================
-- Slice 8.1 pgTAP Suite 04: Remix RPC & One-Time Paid/Published Credit Reward
--   1. Execute privilege boundaries (PUBLIC & anon revoked; authenticated &
--      service_role granted on create_remix_design; private reward helper
--      revoked from PUBLIC, anon, authenticated)
--   2. create_remix_design eligibility:
--      - Allows published Studio Designs (free & paid)
--      - Allows published Open Community Designs (clones published version,
--        not newer unpublished draft current_version_id)
--      - Rejects Exclusive Community Designs (even when showcase_in_gallery=true)
--      - Rejects draft/unpublished/archived Community Designs & unpublished Studio
--      - Rejects non-member target Weddings
--      - Enforces 10-Design per Wedding cap
--   3. Privacy-safe v1 cloning & 0 AI Credits spent:
--      - parent_design_id & root_design_id set correctly
--      - version_number = 1, source = 'remix', prompt_summary IS NULL,
--        raw_css IS NULL, tokens_json / google_fonts_json / sanitized_css /
--        sanitizer_version copied
--      - Zero credits deducted from wedding_starter or user_wallet
--   4. Paid Studio Design publish-gate preservation across single-hop &
--      multi-hop remixes (root_design_id preserved; blocked until entitlement paid)
--   5. One-time paid/published Remix reward hook:
--      - Awards +1 AI Credit to direct parent Community Design creator's
--        profiles.wallet_credits_balance, records 'remix_reward' in
--        ai_credit_transactions, increments parent designs.remix_count by +1
--      - Idempotent across unpublish/re-publish and version switches
--      - Awards 0 credits & 0 remix_count on self-remix (same creator)
--      - Awards 0 credits & 0 remix_count on collaborator self-remix
--      - Awards 0 credits & 0 remix_count on Studio Design remixes
--      - Multi-hop chain (A -> B -> C): credits direct parent B only while
--        preserving root_design_id = A
--      - Fires when an already-paid & published wedding switches its live
--        published_design_version_id to a Remix Design
-- =============================================================================

SELECT no_plan();

CREATE TEMP TABLE _s8_ids (
  k text PRIMARY KEY,
  v uuid NOT NULL
);
GRANT SELECT ON TABLE _s8_ids TO authenticated, service_role;

CREATE OR REPLACE FUNCTION pg_temp.set_actor(
  p_user_id uuid,
  p_app_metadata jsonb DEFAULT '{}'::jsonb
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
      'user_metadata', '{}'::jsonb
    )::text,
    true
  );
  EXECUTE 'SET LOCAL ROLE authenticated';
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. Execute privilege boundaries
-- -----------------------------------------------------------------------------
SELECT ok(
  NOT has_function_privilege('public', 'public.create_remix_design(uuid,uuid,text,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.create_remix_design(uuid,uuid,text,uuid)', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.create_remix_design(uuid,uuid,text,uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.create_remix_design(uuid,uuid,text,uuid)', 'EXECUTE'),
  'create_remix_design revokes PUBLIC/anon and grants authenticated & service_role'
);

SELECT ok(
  NOT has_function_privilege('public', 'private.award_remix_reward_if_eligible(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'private.award_remix_reward_if_eligible(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.award_remix_reward_if_eligible(uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'private.award_remix_reward_if_eligible(uuid)', 'EXECUTE'),
  'private.award_remix_reward_if_eligible is restricted to service_role only'
);

-- -----------------------------------------------------------------------------
-- 2. Seed actors, source designs, and target weddings
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_creator_a uuid := '81000000-0000-4000-8000-000000000001';
  v_creator_b uuid := '81000000-0000-4000-8000-000000000002';
  v_creator_c uuid := '81000000-0000-4000-8000-000000000003';
  v_outsider  uuid := '81000000-0000-4000-8000-000000000004';
  v_collab    uuid := '81000000-0000-4000-8000-000000000005';

  v_w_a uuid;
  v_w_a_excl uuid;
  v_w_a_draft uuid;
  v_w_b uuid;
  v_w_c uuid;
  v_w_self uuid;
  v_w_collab uuid;
  v_w_switch uuid;
  v_w_cap uuid;

  v_studio_free uuid;
  v_studio_free_v1 uuid;
  v_studio_paid uuid;
  v_studio_paid_v1 uuid;
  v_studio_unpub uuid;
  v_studio_unpub_v1 uuid;

  v_comm_open uuid;
  v_comm_open_v1 uuid;
  v_comm_open_v2 uuid;
  v_comm_excl_showcased uuid;
  v_comm_excl_v1 uuid;
  v_comm_draft uuid;
  v_comm_draft_v1 uuid;

  v_switch_base uuid;
  v_switch_base_v1 uuid;
  v_cap_i integer;
BEGIN
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  VALUES
    (v_creator_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     's8-a@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Creator A"}'::jsonb, now(), now()),
    (v_creator_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     's8-b@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Creator B"}'::jsonb, now(), now()),
    (v_creator_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     's8-c@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Creator C"}'::jsonb, now(), now()),
    (v_outsider,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     's8-outsider@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Outsider"}'::jsonb, now(), now()),
    (v_collab,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     's8-collab@example.com', 'x', now(), '{}'::jsonb, '{"display_name":"Collaborator"}'::jsonb, now(), now());

  -- Studio designs: free published, paid published, unpublished
  INSERT INTO public.designs (kind, name, studio_published, studio_price_idr)
  VALUES ('studio', 'Studio Minimal Free', true, 0)
  RETURNING id INTO v_studio_free;

  INSERT INTO public.design_versions (
    design_id, version_number, source, summary, prompt_summary,
    tokens_json, google_fonts_json, sanitized_css, raw_css, sanitizer_version
  )
  VALUES (
    v_studio_free, 1, 'studio_seed', 'Free studio seed', 'SECRET STUDIO PROMPT',
    '{"background":"#faf8f5","foreground":"#1c1917"}'::jsonb, '["Playfair Display","Inter"]'::jsonb,
    '.tw-root{color:#1c1917}', '.tw-root{color:red;/*raw*/}', '1'
  )
  RETURNING id INTO v_studio_free_v1;
  UPDATE public.designs
  SET current_version_id = v_studio_free_v1, studio_published_version_id = v_studio_free_v1
  WHERE id = v_studio_free;

  INSERT INTO public.designs (kind, name, studio_published, studio_price_idr)
  VALUES ('studio', 'Studio Atelier Paid', true, 150000)
  RETURNING id INTO v_studio_paid;

  INSERT INTO public.design_versions (
    design_id, version_number, source, summary, prompt_summary,
    tokens_json, google_fonts_json, sanitized_css, raw_css, sanitizer_version
  )
  VALUES (
    v_studio_paid, 1, 'studio_seed', 'Paid studio seed', 'SECRET PAID PROMPT',
    '{"background":"#111111","foreground":"#f5f0e8"}'::jsonb, '["Cormorant Garamond"]'::jsonb,
    '.tw-root{background:#111111}', '.tw-root{background:blue;/*raw*/}', '1'
  )
  RETURNING id INTO v_studio_paid_v1;
  UPDATE public.designs
  SET current_version_id = v_studio_paid_v1, studio_published_version_id = v_studio_paid_v1
  WHERE id = v_studio_paid;

  INSERT INTO public.designs (kind, name, studio_published, studio_price_idr)
  VALUES ('studio', 'Studio Draft Hidden', false, 0)
  RETURNING id INTO v_studio_unpub;

  INSERT INTO public.design_versions (
    design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version
  )
  VALUES (v_studio_unpub, 1, 'studio_seed', '{}'::jsonb, '/* hidden */', '1')
  RETURNING id INTO v_studio_unpub_v1;
  UPDATE public.designs SET current_version_id = v_studio_unpub_v1 WHERE id = v_studio_unpub;

  -- Creator A's published Open Community Design (with published v1 + newer draft v2)
  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('s8-wedding-a-open', 'draft', true)
  RETURNING id INTO v_w_a;
  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES (v_w_a, v_creator_a, 'owner');

  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier)
  VALUES (v_w_a, v_creator_a, 'community', 'Botanical Ivory', 'open')
  RETURNING id INTO v_comm_open;

  INSERT INTO public.design_versions (
    design_id, version_number, source, summary, prompt_summary,
    tokens_json, google_fonts_json, sanitized_css, raw_css, sanitizer_version, created_by
  )
  VALUES (
    v_comm_open, 1, 'ai', 'Published v1', 'PRIVATE COUPLE PROMPT DO NOT LEAK',
    '{"background":"#f7f4ef","accent":"#4f6d5a"}'::jsonb, '["Lora","DM Sans"]'::jsonb,
    '.tw-hero{color:#4f6d5a}', '.tw-hero{background:url(evil)}', '2', v_creator_a
  )
  RETURNING id INTO v_comm_open_v1;

  INSERT INTO public.design_versions (
    design_id, version_number, parent_version_id, source, summary, prompt_summary,
    tokens_json, google_fonts_json, sanitized_css, raw_css, sanitizer_version, created_by
  )
  VALUES (
    v_comm_open, 2, v_comm_open_v1, 'ai', 'Unpublished draft v2', 'DRAFT PROMPT V2',
    '{"background":"#000000","accent":"#ff0000"}'::jsonb, '["Roboto"]'::jsonb,
    '.tw-hero{color:#ff0000}', '.tw-hero{raw:v2}', '2', v_creator_a
  )
  RETURNING id INTO v_comm_open_v2;

  UPDATE public.designs SET current_version_id = v_comm_open_v2 WHERE id = v_comm_open;
  UPDATE public.weddings
  SET status = 'published', published_at = now(), published_design_version_id = v_comm_open_v1
  WHERE id = v_w_a;

  -- Creator A's published Exclusive Community Design with showcase_in_gallery = true
  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('s8-wedding-a-excl', 'draft', true)
  RETURNING id INTO v_w_a_excl;
  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES (v_w_a_excl, v_creator_a, 'owner');

  INSERT INTO public.designs (
    wedding_id, creator_id, kind, name, tier, exclusive_billing_status, showcase_in_gallery
  )
  VALUES (v_w_a_excl, v_creator_a, 'community', 'Exclusive Velvet', 'exclusive', 'paid', true)
  RETURNING id INTO v_comm_excl_showcased;

  INSERT INTO public.design_versions (
    design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version, created_by
  )
  VALUES (v_comm_excl_showcased, 1, 'ai', '{"background":"#2a1b2e"}'::jsonb, '/* excl */', '1', v_creator_a)
  RETURNING id INTO v_comm_excl_v1;
  UPDATE public.designs SET current_version_id = v_comm_excl_v1 WHERE id = v_comm_excl_showcased;
  UPDATE public.weddings
  SET status = 'published', published_at = now(), published_design_version_id = v_comm_excl_v1
  WHERE id = v_w_a_excl;

  -- Creator A's unpublished draft Community Design
  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('s8-wedding-a-draft', 'draft', false)
  RETURNING id INTO v_w_a_draft;
  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES (v_w_a_draft, v_creator_a, 'owner');

  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier)
  VALUES (v_w_a_draft, v_creator_a, 'community', 'Draft Only Theme', 'open')
  RETURNING id INTO v_comm_draft;

  INSERT INTO public.design_versions (
    design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version, created_by
  )
  VALUES (v_comm_draft, 1, 'starter', '{}'::jsonb, '/* draft */', '1', v_creator_a)
  RETURNING id INTO v_comm_draft_v1;
  UPDATE public.designs SET current_version_id = v_comm_draft_v1 WHERE id = v_comm_draft;

  -- Target weddings for Creator B, Creator C, Self-Remix, Collaborator Self-Remix, Live Switch, Cap=10
  INSERT INTO public.weddings (slug, status, is_paid, starter_credits_remaining)
  VALUES ('s8-wedding-b', 'draft', false, 5)
  RETURNING id INTO v_w_b;
  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES (v_w_b, v_creator_b, 'owner');

  INSERT INTO public.weddings (slug, status, is_paid, starter_credits_remaining)
  VALUES ('s8-wedding-c', 'draft', true, 5)
  RETURNING id INTO v_w_c;
  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES (v_w_c, v_creator_c, 'owner');

  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('s8-wedding-self', 'draft', true)
  RETURNING id INTO v_w_self;
  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES (v_w_self, v_creator_a, 'owner');

  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('s8-wedding-collab', 'draft', true)
  RETURNING id INTO v_w_collab;
  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES
    (v_w_collab, v_collab, 'owner'),
    (v_w_collab, v_creator_a, 'editor');

  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('s8-wedding-switch', 'draft', true)
  RETURNING id INTO v_w_switch;
  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES (v_w_switch, v_creator_c, 'owner');

  INSERT INTO public.designs (wedding_id, creator_id, kind, name, tier)
  VALUES (v_w_switch, v_creator_c, 'community', 'Switch Original Starter', 'open')
  RETURNING id INTO v_switch_base;
  INSERT INTO public.design_versions (
    design_id, version_number, source, tokens_json, sanitized_css, sanitizer_version, created_by
  )
  VALUES (v_switch_base, 1, 'starter', '{}'::jsonb, '/* switch */', '1', v_creator_c)
  RETURNING id INTO v_switch_base_v1;
  UPDATE public.designs SET current_version_id = v_switch_base_v1 WHERE id = v_switch_base;
  UPDATE public.weddings
  SET status = 'published', published_at = now(), published_design_version_id = v_switch_base_v1
  WHERE id = v_w_switch;

  -- Wedding at the 10-Design cap
  INSERT INTO public.weddings (slug, status, is_paid)
  VALUES ('s8-wedding-cap', 'draft', false)
  RETURNING id INTO v_w_cap;
  INSERT INTO public.wedding_collaborators (wedding_id, user_id, role)
  VALUES (v_w_cap, v_creator_b, 'owner');

  FOR v_cap_i IN 1..10 LOOP
    INSERT INTO public.designs (wedding_id, creator_id, kind, name)
    VALUES (v_w_cap, v_creator_b, 'community', 'Cap Design ' || v_cap_i);
  END LOOP;

  INSERT INTO _s8_ids (k, v) VALUES
    ('creator_a', v_creator_a),
    ('creator_b', v_creator_b),
    ('creator_c', v_creator_c),
    ('outsider', v_outsider),
    ('collab', v_collab),
    ('w_a', v_w_a),
    ('w_b', v_w_b),
    ('w_c', v_w_c),
    ('w_self', v_w_self),
    ('w_collab', v_w_collab),
    ('w_switch', v_w_switch),
    ('w_cap', v_w_cap),
    ('studio_free', v_studio_free),
    ('studio_paid', v_studio_paid),
    ('studio_unpub', v_studio_unpub),
    ('comm_open', v_comm_open),
    ('comm_excl_showcased', v_comm_excl_showcased),
    ('comm_draft', v_comm_draft);
END $$;

-- -----------------------------------------------------------------------------
-- 3. Eligibility rejections & 10-Design cap
-- -----------------------------------------------------------------------------
SELECT pg_temp.set_actor((SELECT v FROM _s8_ids WHERE k = 'outsider'));
SELECT throws_ok(
  format(
    'SELECT * FROM public.create_remix_design(%L, %L)',
    (SELECT v FROM _s8_ids WHERE k = 'comm_open'),
    (SELECT v FROM _s8_ids WHERE k = 'w_b')
  ),
  '42501',
  NULL,
  'Non-member cannot remix into another user''s wedding'
);

SELECT pg_temp.set_actor((SELECT v FROM _s8_ids WHERE k = 'creator_b'));
SELECT throws_ok(
  format(
    'SELECT * FROM public.create_remix_design(%L, %L)',
    (SELECT v FROM _s8_ids WHERE k = 'comm_excl_showcased'),
    (SELECT v FROM _s8_ids WHERE k = 'w_b')
  ),
  '42501',
  NULL,
  'Exclusive community design cannot be remixed even when showcase_in_gallery = true'
);

SELECT throws_ok(
  format(
    'SELECT * FROM public.create_remix_design(%L, %L)',
    (SELECT v FROM _s8_ids WHERE k = 'comm_draft'),
    (SELECT v FROM _s8_ids WHERE k = 'w_b')
  ),
  '42501',
  NULL,
  'Unpublished draft community design cannot be remixed'
);

SELECT throws_ok(
  format(
    'SELECT * FROM public.create_remix_design(%L, %L)',
    (SELECT v FROM _s8_ids WHERE k = 'studio_unpub'),
    (SELECT v FROM _s8_ids WHERE k = 'w_b')
  ),
  '42501',
  NULL,
  'Unpublished studio design cannot be remixed'
);

SELECT throws_ok(
  format(
    'SELECT * FROM public.create_remix_design(%L, %L)',
    (SELECT v FROM _s8_ids WHERE k = 'comm_open'),
    (SELECT v FROM _s8_ids WHERE k = 'w_cap')
  ),
  '23514',
  NULL,
  'create_remix_design enforces the 10 designs per wedding cap'
);

-- -----------------------------------------------------------------------------
-- 4. Privacy-safe v1 cloning from published Open Community Design & 0 credits
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_res RECORD;
BEGIN
  SELECT * INTO v_res
  FROM public.create_remix_design(
    (SELECT v FROM _s8_ids WHERE k = 'comm_open'),
    (SELECT v FROM _s8_ids WHERE k = 'w_b'),
    '  B''s Botanical Remix  '
  );

  RESET ROLE;
  INSERT INTO _s8_ids (k, v) VALUES
    ('remix_b_design', v_res.design_id),
    ('remix_b_v1', v_res.design_version_id);

  IF v_res.studio_unlock_required IS DISTINCT FROM false
     OR v_res.studio_design_id IS NOT NULL
     OR v_res.studio_price_idr IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'Unexpected studio unlock metadata on community remix: %', v_res;
  END IF;
END $$;

SELECT is(
  (SELECT name FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_design')),
  'B''s Botanical Remix',
  'Remix trims provided design name'
);

SELECT is(
  (SELECT parent_design_id FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_design')),
  (SELECT v FROM _s8_ids WHERE k = 'comm_open'),
  'Remix records direct parent_design_id'
);

SELECT is(
  (SELECT root_design_id FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_design')),
  (SELECT v FROM _s8_ids WHERE k = 'comm_open'),
  'Remix records root_design_id'
);

SELECT is(
  (SELECT source FROM public.design_versions WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_v1')),
  'remix',
  'Cloned v1 uses source = remix'
);

SELECT is(
  (SELECT prompt_summary FROM public.design_versions WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_v1')),
  NULL::text,
  'Cloned v1 copies zero source prompt_summary'
);

SELECT is(
  (SELECT raw_css FROM public.design_versions WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_v1')),
  NULL::text,
  'Cloned v1 copies zero source raw_css'
);

SELECT is(
  (SELECT sanitized_css FROM public.design_versions WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_v1')),
  '.tw-hero{color:#4f6d5a}',
  'Cloned v1 copies the published version sanitized_css (not newer unpublished draft v2)'
);

SELECT is(
  (SELECT google_fonts_json FROM public.design_versions WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_v1')),
  '["Lora","DM Sans"]'::jsonb,
  'Cloned v1 copies published version google_fonts_json'
);

SELECT is(
  (SELECT starter_credits_remaining FROM public.weddings WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_b')),
  5,
  'Remixing costs 0 wedding starter credits'
);

SELECT is(
  (SELECT wallet_credits_balance FROM public.profiles WHERE id = (SELECT v FROM _s8_ids WHERE k = 'creator_a')),
  0,
  'Draft remix does NOT award credit before remixing wedding is paid and published'
);

SELECT is(
  (SELECT remix_count FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'comm_open')),
  0,
  'Draft remix does NOT increment remix_count before remixing wedding is paid and published'
);

-- -----------------------------------------------------------------------------
-- 5. One-time paid/published Remix reward + idempotency across unpublish/republish
-- -----------------------------------------------------------------------------
UPDATE public.weddings
SET is_paid = true,
    status = 'published',
    published_at = now(),
    published_design_version_id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_v1')
WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_b');

SELECT is(
  (SELECT wallet_credits_balance FROM public.profiles WHERE id = (SELECT v FROM _s8_ids WHERE k = 'creator_a')),
  1,
  'Direct parent creator receives +1 AI Credit when remix wedding reaches paid & published'
);

SELECT is(
  (SELECT remix_count FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'comm_open')),
  1,
  'Direct parent design remix_count increments by +1'
);

SELECT is(
  (SELECT count(*)::integer FROM public.ai_credit_transactions
   WHERE reason = 'remix_reward'
     AND source_design_id = (SELECT v FROM _s8_ids WHERE k = 'comm_open')
     AND remixing_wedding_id = (SELECT v FROM _s8_ids WHERE k = 'w_b')
     AND user_id = (SELECT v FROM _s8_ids WHERE k = 'creator_a')
     AND bucket = 'user_wallet'
     AND delta = 1),
  1,
  'Exactly one remix_reward ledger entry is recorded in ai_credit_transactions'
);

-- Unpublish & re-publish and publish a v2 of the same remixed design: must NOT double-award
UPDATE public.weddings
SET status = 'unpublished'
WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_b');

UPDATE public.weddings
SET status = 'published'
WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_b');

DO $$
DECLARE
  v_b_v2 uuid;
BEGIN
  INSERT INTO public.design_versions (
    design_id, version_number, parent_version_id, source, tokens_json, sanitized_css, sanitizer_version
  )
  VALUES (
    (SELECT v FROM _s8_ids WHERE k = 'remix_b_design'), 2,
    (SELECT v FROM _s8_ids WHERE k = 'remix_b_v1'), 'manual', '{}'::jsonb, '/* v2 */', '2'
  )
  RETURNING id INTO v_b_v2;

  UPDATE public.weddings
  SET published_design_version_id = v_b_v2
  WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_b');
END $$;

SELECT is(
  (SELECT wallet_credits_balance FROM public.profiles WHERE id = (SELECT v FROM _s8_ids WHERE k = 'creator_a')),
  1,
  'Unpublish/re-publish and version switch never double-award AI Credits'
);

SELECT is(
  (SELECT remix_count FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'comm_open')),
  1,
  'Unpublish/re-publish and version switch never double-increment remix_count'
);

-- -----------------------------------------------------------------------------
-- 6. Multi-hop chain (A -> B -> C): rewards direct parent B only, preserves root A
-- -----------------------------------------------------------------------------
SELECT pg_temp.set_actor((SELECT v FROM _s8_ids WHERE k = 'creator_c'));
DO $$
DECLARE
  v_res RECORD;
BEGIN
  SELECT * INTO v_res
  FROM public.create_remix_design(
    (SELECT v FROM _s8_ids WHERE k = 'remix_b_design'),
    (SELECT v FROM _s8_ids WHERE k = 'w_c')
  );
  RESET ROLE;
  INSERT INTO _s8_ids (k, v) VALUES
    ('remix_c_design', v_res.design_id),
    ('remix_c_v1', v_res.design_version_id);
END $$;

SELECT is(
  (SELECT parent_design_id FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_c_design')),
  (SELECT v FROM _s8_ids WHERE k = 'remix_b_design'),
  'Multi-hop remix records direct parent B'
);

SELECT is(
  (SELECT root_design_id FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_c_design')),
  (SELECT v FROM _s8_ids WHERE k = 'comm_open'),
  'Multi-hop remix preserves root_design_id = A'
);

UPDATE public.weddings
SET status = 'published',
    published_at = now(),
    published_design_version_id = (SELECT v FROM _s8_ids WHERE k = 'remix_c_v1')
WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_c');

SELECT is(
  (SELECT wallet_credits_balance FROM public.profiles WHERE id = (SELECT v FROM _s8_ids WHERE k = 'creator_b')),
  1,
  'Multi-hop remix awards +1 AI Credit to direct parent B'
);

SELECT is(
  (SELECT remix_count FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_b_design')),
  1,
  'Multi-hop remix increments direct parent B remix_count'
);

SELECT is(
  (SELECT wallet_credits_balance FROM public.profiles WHERE id = (SELECT v FROM _s8_ids WHERE k = 'creator_a')),
  1,
  'Multi-hop remix does NOT award additional credit to grandparent A'
);

SELECT is(
  (SELECT remix_count FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'comm_open')),
  1,
  'Multi-hop remix does NOT increment grandparent A remix_count'
);

-- -----------------------------------------------------------------------------
-- 7. Self-remix & collaborator self-remix award 0 credits & 0 remix_count
-- -----------------------------------------------------------------------------
SELECT pg_temp.set_actor((SELECT v FROM _s8_ids WHERE k = 'creator_a'));
DO $$
DECLARE
  v_res RECORD;
BEGIN
  SELECT * INTO v_res
  FROM public.create_remix_design(
    (SELECT v FROM _s8_ids WHERE k = 'comm_open'),
    (SELECT v FROM _s8_ids WHERE k = 'w_self')
  );
  RESET ROLE;
  UPDATE public.weddings
  SET status = 'published', published_at = now(), published_design_version_id = v_res.design_version_id
  WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_self');
END $$;

SELECT is(
  (SELECT wallet_credits_balance FROM public.profiles WHERE id = (SELECT v FROM _s8_ids WHERE k = 'creator_a')),
  1,
  'Self-remix by same creator awards 0 credits'
);

SELECT is(
  (SELECT remix_count FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'comm_open')),
  1,
  'Self-remix by same creator increments remix_count by 0'
);

SELECT pg_temp.set_actor((SELECT v FROM _s8_ids WHERE k = 'collab'));
DO $$
DECLARE
  v_res RECORD;
BEGIN
  SELECT * INTO v_res
  FROM public.create_remix_design(
    (SELECT v FROM _s8_ids WHERE k = 'comm_open'),
    (SELECT v FROM _s8_ids WHERE k = 'w_collab')
  );
  RESET ROLE;
  UPDATE public.weddings
  SET status = 'published', published_at = now(), published_design_version_id = v_res.design_version_id
  WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_collab');
END $$;

SELECT is(
  (SELECT wallet_credits_balance FROM public.profiles WHERE id = (SELECT v FROM _s8_ids WHERE k = 'creator_a')),
  1,
  'Collaborator self-remix (parent creator is editor on remixing wedding) awards 0 credits'
);

SELECT is(
  (SELECT remix_count FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'comm_open')),
  1,
  'Collaborator self-remix increments remix_count by 0'
);

-- -----------------------------------------------------------------------------
-- 8. Switching live published_design_version_id on already-paid published wedding
-- -----------------------------------------------------------------------------
SELECT pg_temp.set_actor((SELECT v FROM _s8_ids WHERE k = 'creator_c'));
DO $$
DECLARE
  v_res RECORD;
BEGIN
  SELECT * INTO v_res
  FROM public.create_remix_design(
    (SELECT v FROM _s8_ids WHERE k = 'comm_open'),
    (SELECT v FROM _s8_ids WHERE k = 'w_switch')
  );
  RESET ROLE;
  UPDATE public.weddings
  SET published_design_version_id = v_res.design_version_id
  WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_switch');
END $$;

SELECT is(
  (SELECT wallet_credits_balance FROM public.profiles WHERE id = (SELECT v FROM _s8_ids WHERE k = 'creator_a')),
  2,
  'Switching live published design on an already-paid wedding to a Remix awards +1 credit'
);

SELECT is(
  (SELECT remix_count FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'comm_open')),
  2,
  'Switching live published design on an already-paid wedding increments remix_count by +1'
);

-- -----------------------------------------------------------------------------
-- 9. Studio Design remixes: 0 reward, & paid Studio publish gate across hops
-- -----------------------------------------------------------------------------
SELECT pg_temp.set_actor((SELECT v FROM _s8_ids WHERE k = 'creator_b'));
DO $$
DECLARE
  v_res_free RECORD;
  v_res_paid RECORD;
BEGIN
  SELECT * INTO v_res_free
  FROM public.create_remix_design(
    (SELECT v FROM _s8_ids WHERE k = 'studio_free'),
    (SELECT v FROM _s8_ids WHERE k = 'w_b')
  );

  SELECT * INTO v_res_paid
  FROM public.create_remix_design(
    (SELECT v FROM _s8_ids WHERE k = 'studio_paid'),
    (SELECT v FROM _s8_ids WHERE k = 'w_b')
  );

  RESET ROLE;
  INSERT INTO _s8_ids (k, v) VALUES
    ('remix_studio_free_v1', v_res_free.design_version_id),
    ('remix_studio_paid_design', v_res_paid.design_id),
    ('remix_studio_paid_v1', v_res_paid.design_version_id);

  IF v_res_paid.studio_unlock_required IS DISTINCT FROM true
     OR v_res_paid.studio_design_id IS DISTINCT FROM (SELECT v FROM _s8_ids WHERE k = 'studio_paid')
     OR v_res_paid.studio_price_idr IS DISTINCT FROM 150000 THEN
    RAISE EXCEPTION 'Expected studio unlock metadata on paid studio remix, got: %', v_res_paid;
  END IF;
END $$;

-- Publish free studio remix -> 0 remix_count increment on studio design
UPDATE public.weddings
SET published_design_version_id = (SELECT v FROM _s8_ids WHERE k = 'remix_studio_free_v1')
WHERE id = (SELECT v FROM _s8_ids WHERE k = 'w_b');

SELECT is(
  (SELECT remix_count FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'studio_free')),
  0,
  'Studio design remixes award 0 credits and 0 remix_count increment via community reward hook'
);

-- Paid Studio Design remix is blocked by publish gate until unlocked
SELECT throws_ok(
  format(
    'SELECT * FROM public.publish_design_version(%L, %L, %L, %L)',
    (SELECT v FROM _s8_ids WHERE k = 'w_b'),
    (SELECT v FROM _s8_ids WHERE k = 'remix_studio_paid_design'),
    (SELECT v FROM _s8_ids WHERE k = 'remix_studio_paid_v1'),
    (SELECT v FROM _s8_ids WHERE k = 'creator_b')
  ),
  '42501',
  'Unlock Studio Design',
  'Single-hop paid Studio Design remix is blocked by publish gate until entitlement is paid'
);

-- Unlock paid Studio Design for w_b, publish it, then remix it again into w_c (multi-hop)
INSERT INTO public.wedding_design_entitlements (wedding_id, studio_design_id, billing_status, unlocked_at)
VALUES (
  (SELECT v FROM _s8_ids WHERE k = 'w_b'),
  (SELECT v FROM _s8_ids WHERE k = 'studio_paid'),
  'paid',
  now()
);

SELECT lives_ok(
  format(
    'SELECT * FROM public.publish_design_version(%L, %L, %L, %L)',
    (SELECT v FROM _s8_ids WHERE k = 'w_b'),
    (SELECT v FROM _s8_ids WHERE k = 'remix_studio_paid_design'),
    (SELECT v FROM _s8_ids WHERE k = 'remix_studio_paid_v1'),
    (SELECT v FROM _s8_ids WHERE k = 'creator_b')
  ),
  'Single-hop paid Studio Design remix publishes cleanly once entitlement is paid'
);

-- Multi-hop: Creator C remixes Creator B's paid-studio-derived Open Community Design
SELECT pg_temp.set_actor((SELECT v FROM _s8_ids WHERE k = 'creator_c'));
DO $$
DECLARE
  v_res RECORD;
BEGIN
  SELECT * INTO v_res
  FROM public.create_remix_design(
    (SELECT v FROM _s8_ids WHERE k = 'remix_studio_paid_design'),
    (SELECT v FROM _s8_ids WHERE k = 'w_c')
  );
  RESET ROLE;
  INSERT INTO _s8_ids (k, v) VALUES
    ('remix_hop2_studio_design', v_res.design_id),
    ('remix_hop2_studio_v1', v_res.design_version_id);

  IF v_res.studio_unlock_required IS DISTINCT FROM true
     OR v_res.studio_design_id IS DISTINCT FROM (SELECT v FROM _s8_ids WHERE k = 'studio_paid') THEN
    RAISE EXCEPTION 'Expected multi-hop paid studio unlock required, got: %', v_res;
  END IF;
END $$;

SELECT is(
  (SELECT root_design_id FROM public.designs WHERE id = (SELECT v FROM _s8_ids WHERE k = 'remix_hop2_studio_design')),
  (SELECT v FROM _s8_ids WHERE k = 'studio_paid'),
  'Multi-hop remix of a paid Studio Design preserves root_design_id pointing to paid Studio Design'
);

SELECT throws_ok(
  format(
    'SELECT * FROM public.publish_design_version(%L, %L, %L, %L)',
    (SELECT v FROM _s8_ids WHERE k = 'w_c'),
    (SELECT v FROM _s8_ids WHERE k = 'remix_hop2_studio_design'),
    (SELECT v FROM _s8_ids WHERE k = 'remix_hop2_studio_v1'),
    (SELECT v FROM _s8_ids WHERE k = 'creator_c')
  ),
  '42501',
  'Unlock Studio Design',
  'Multi-hop remix of a paid Studio Design remains blocked by publish gate until w_c unlocks it'
);

SELECT * FROM finish();
ROLLBACK;
