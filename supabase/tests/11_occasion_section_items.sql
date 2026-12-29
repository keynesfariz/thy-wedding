BEGIN;
SELECT no_plan();

SELECT ok(
  NOT has_function_privilege('anon', 'public.save_occasion_section_item(uuid,uuid,text,jsonb,jsonb)', 'execute'),
  'no anonymous save_occasion_section_item'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.delete_occasion_section_item(uuid,uuid,text,uuid,jsonb)', 'execute'),
  'no anonymous delete_occasion_section_item'
);

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'occ-editor@example.com', '{}');

INSERT INTO public.weddings(slug) VALUES ('occ-mine'), ('occ-other');

INSERT INTO public.wedding_collaborators(wedding_id, user_id, role)
SELECT id, 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'editor'
FROM public.weddings WHERE slug = 'occ-mine';

INSERT INTO public.occasions(wedding_id, title, start_at, subtitle, sort_order)
SELECT id, 'Ceremony', '2030-05-01T10:00:00Z', 'Keep subtitle', 0
FROM public.weddings WHERE slug = 'occ-mine';

INSERT INTO public.occasions(wedding_id, title, start_at, subtitle, sort_order)
SELECT id, 'Reception', '2030-05-01T18:00:00Z', 'Other event', 1
FROM public.weddings WHERE slug = 'occ-mine';

INSERT INTO public.occasions(wedding_id, title, start_at, sort_order)
SELECT id, 'Foreign Event', '2030-05-01T10:00:00Z', 0
FROM public.weddings WHERE slug = 'occ-other';

CREATE TEMP TABLE occ_fixture AS
SELECT
  (SELECT id FROM public.weddings WHERE slug = 'occ-mine') AS mine_id,
  (SELECT id FROM public.weddings WHERE slug = 'occ-other') AS other_id,
  (SELECT id FROM public.occasions WHERE title = 'Ceremony' AND wedding_id = (SELECT id FROM public.weddings WHERE slug = 'occ-mine')) AS ceremony_id,
  (SELECT id FROM public.occasions WHERE title = 'Reception' AND wedding_id = (SELECT id FROM public.weddings WHERE slug = 'occ-mine')) AS reception_id,
  (SELECT id FROM public.occasions WHERE title = 'Foreign Event' AND wedding_id = (SELECT id FROM public.weddings WHERE slug = 'occ-other')) AS foreign_occ_id,
  '11111111-1111-4111-8111-111111111111'::uuid AS i1_id,
  '22222222-2222-4222-8222-222222222222'::uuid AS i2_id,
  '33333333-3333-4333-8333-333333333333'::uuid AS t1_id;

GRANT SELECT ON occ_fixture TO authenticated;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"cccccccc-cccc-4ccc-8ccc-ccccccccccc1","role":"authenticated"}';

-- Non-member cannot write
SELECT throws_ok(
  $$SELECT public.save_occasion_section_item(
    other_id,
    foreign_occ_id,
    'information_items',
    jsonb_build_object('id', i1_id, 'title', 'Access', 'body', 'North lift'),
    NULL
  ) FROM occ_fixture$$,
  'P0001',
  'Occasion unavailable',
  'reject non-member save_occasion_section_item'
);

-- Invalid section rejected
SELECT throws_ok(
  $$SELECT public.save_occasion_section_item(
    mine_id,
    ceremony_id,
    'dress_code',
    jsonb_build_object('id', i1_id, 'title', 'Access', 'body', 'North lift'),
    NULL
  ) FROM occ_fixture$$,
  'P0001',
  'Invalid occasion section',
  'reject unsupported section'
);

SELECT throws_ok(
  $$SELECT public.save_occasion_section_item(
    mine_id,
    ceremony_id,
    'rundown_items',
    jsonb_build_object('id', i1_id, 'title', 'Toast', 'start_time', '18:00'),
    NULL
  ) FROM occ_fixture$$,
  'P0001',
  'Invalid occasion section',
  'reject rundown_items on section item RPC'
);

SELECT throws_ok(
  $$SELECT public.delete_occasion_section_item(
    mine_id,
    ceremony_id,
    'rundown_items',
    i1_id,
    NULL
  ) FROM occ_fixture$$,
  'P0001',
  'Invalid occasion section',
  'reject rundown_items on delete section item RPC'
);

-- Create two Guest Information items individually on Ceremony
SELECT lives_ok(
  $$SELECT public.save_occasion_section_item(
    mine_id,
    ceremony_id,
    'information_items',
    jsonb_build_object('id', i1_id, 'title', 'Access', 'body', 'North lift', 'icon', 'Info'),
    NULL
  ) FROM occ_fixture$$,
  'create first information item'
);

SELECT lives_ok(
  $$SELECT public.save_occasion_section_item(
    mine_id,
    ceremony_id,
    'information_items',
    jsonb_build_object('id', i2_id, 'title', 'Children', 'body', 'Welcome'),
    NULL
  ) FROM occ_fixture$$,
  'create second information item'
);

-- Reception remains isolated
SELECT is(
  (SELECT jsonb_array_length(information_items) FROM public.occasions WHERE id = (SELECT reception_id FROM occ_fixture)),
  0,
  'sibling occasion information_items untouched'
);

-- Ceremony other columns untouched
SELECT is(
  (SELECT subtitle FROM public.occasions WHERE id = (SELECT ceremony_id FROM occ_fixture)),
  'Keep subtitle',
  'occasion subtitle preserved'
);

-- Single-item update modifies only i1 and preserves sibling i2
SELECT lives_ok(
  $$SELECT public.save_occasion_section_item(
    mine_id,
    ceremony_id,
    'information_items',
    jsonb_build_object('id', i1_id, 'title', 'Step-free access', 'body', 'North lift', 'icon', 'MapPin'),
    jsonb_build_object('id', i1_id, 'title', 'Access', 'body', 'North lift', 'icon', 'Info')
  ) FROM occ_fixture$$,
  'update i1 with matching expected snapshot'
);

SELECT is(
  (SELECT information_items->0->>'title' FROM public.occasions WHERE id = (SELECT ceremony_id FROM occ_fixture)),
  'Step-free access',
  'i1 updated in place'
);
SELECT is(
  (SELECT information_items->1->>'title' FROM public.occasions WHERE id = (SELECT ceremony_id FROM occ_fixture)),
  'Children',
  'sibling i2 preserved'
);

-- Stale update rejected without clobbering newer value
SELECT throws_ok(
  $$SELECT public.save_occasion_section_item(
    mine_id,
    ceremony_id,
    'information_items',
    jsonb_build_object('id', i1_id, 'title', 'Stale', 'body', 'Old'),
    jsonb_build_object('id', i1_id, 'title', 'Access', 'body', 'North lift', 'icon', 'Info')
  ) FROM occ_fixture$$,
  'P0001',
  'Occasion item changed',
  'reject stale update on information item'
);

-- Stale delete rejected
SELECT throws_ok(
  $$SELECT public.delete_occasion_section_item(
    mine_id,
    ceremony_id,
    'information_items',
    i1_id,
    jsonb_build_object('id', i1_id, 'title', 'Access', 'body', 'North lift', 'icon', 'Info')
  ) FROM occ_fixture$$,
  'P0001',
  'Occasion item changed',
  'reject stale delete on information item'
);

-- Valid delete removes only i1
SELECT lives_ok(
  $$SELECT public.delete_occasion_section_item(
    mine_id,
    ceremony_id,
    'information_items',
    i1_id,
    jsonb_build_object('id', i1_id, 'title', 'Step-free access', 'body', 'North lift', 'icon', 'MapPin')
  ) FROM occ_fixture$$,
  'delete i1 with matching snapshot'
);

SELECT is(
  (SELECT jsonb_array_length(information_items) FROM public.occasions WHERE id = (SELECT ceremony_id FROM occ_fixture)),
  1,
  'only one information item remains'
);

-- Travel block create & delete does not disturb information_items
SELECT lives_ok(
  $$SELECT public.save_occasion_section_item(
    mine_id,
    ceremony_id,
    'travel_blocks',
    jsonb_build_object('id', t1_id, 'category', 'Parking', 'title', 'Valet', 'description', 'Main gate', 'icon', 'Car'),
    NULL
  ) FROM occ_fixture$$,
  'create travel block'
);

SELECT is(
  (SELECT jsonb_array_length(information_items) FROM public.occasions WHERE id = (SELECT ceremony_id FROM occ_fixture)),
  1,
  'information_items preserved when saving travel_blocks'
);

SELECT is(
  (SELECT travel_blocks->0->>'icon' FROM public.occasions WHERE id = (SELECT ceremony_id FROM occ_fixture)),
  'Car',
  'travel block icon persisted'
);

SELECT * FROM finish();
ROLLBACK;
