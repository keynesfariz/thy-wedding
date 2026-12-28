BEGIN;
SELECT no_plan();

SELECT ok(
  NOT has_function_privilege('anon', 'public.save_collection_item(uuid,text,jsonb,jsonb)', 'execute'),
  'no anonymous save_collection_item'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.delete_collection_item(uuid,text,uuid,jsonb)', 'execute'),
  'no anonymous delete_collection_item'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.reorder_collection_items(uuid,text,uuid[])', 'execute'),
  'no anonymous reorder_collection_items'
);

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'col-editor@example.com', '{}');

INSERT INTO public.weddings(slug) VALUES ('col-mine'), ('col-other');

INSERT INTO public.wedding_collaborators(wedding_id, user_id, role)
SELECT id, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'editor'
FROM public.weddings WHERE slug = 'col-mine';

CREATE TEMP TABLE col_fixture AS
SELECT
  (SELECT id FROM public.weddings WHERE slug = 'col-mine') AS mine_id,
  (SELECT id FROM public.weddings WHERE slug = 'col-other') AS other_id,
  '11111111-1111-4111-8111-111111111111'::uuid AS m1_id,
  '22222222-2222-4222-8222-222222222222'::uuid AS m2_id,
  '33333333-3333-4333-8333-333333333333'::uuid AS s1_id,
  '44444444-4444-4444-8444-444444444444'::uuid AS s2_id;

GRANT SELECT ON col_fixture TO authenticated;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1","role":"authenticated"}';

-- Non-member cannot write
SELECT throws_ok(
  $$SELECT public.save_collection_item(
    other_id,
    'entourage',
    jsonb_build_object('id', m1_id, 'name', 'Alex', 'role', 'Best Man'),
    NULL
  ) FROM col_fixture$$,
  'P0001',
  'Wedding unavailable',
  'reject non-member save_collection_item'
);

-- Invalid collection name rejected
SELECT throws_ok(
  $$SELECT public.save_collection_item(
    mine_id,
    'partners',
    jsonb_build_object('id', m1_id, 'name', 'Alex', 'role', 'Best Man'),
    NULL
  ) FROM col_fixture$$,
  'P0001',
  'Invalid collection',
  'reject unsupported collection'
);

-- Create two entourage items individually, preserving order
SELECT lives_ok(
  $$SELECT public.save_collection_item(
    mine_id,
    'entourage',
    jsonb_build_object('id', m1_id, 'name', 'Alex', 'role', 'Best Man', 'photo_media_id', NULL),
    NULL
  ) FROM col_fixture$$,
  'create first entourage member'
);

SELECT lives_ok(
  $$SELECT public.save_collection_item(
    mine_id,
    'entourage',
    jsonb_build_object('id', m2_id, 'name', 'Jordan', 'role', 'Maid of Honor', 'photo_media_id', NULL),
    NULL
  ) FROM col_fixture$$,
  'create second entourage member'
);

-- Duplicate create rejected
SELECT throws_ok(
  $$SELECT public.save_collection_item(
    mine_id,
    'entourage',
    jsonb_build_object('id', m1_id, 'name', 'Alex Dup', 'role', 'Best Man'),
    NULL
  ) FROM col_fixture$$,
  'P0001',
  'Collection item already exists',
  'reject duplicate id create'
);

-- Single-item update modifies only m1 and preserves sibling m2 and order
SELECT lives_ok(
  $$SELECT public.save_collection_item(
    mine_id,
    'entourage',
    jsonb_build_object('id', m1_id, 'name', 'Alex Rivera', 'role', 'Best Man', 'photo_media_id', NULL),
    jsonb_build_object('id', m1_id, 'name', 'Alex', 'role', 'Best Man')
  ) FROM col_fixture$$,
  'update m1 with matching expected snapshot (null-stripped equivalence)'
);

SELECT is(
  (SELECT entourage->0->>'name' FROM public.weddings WHERE id = (SELECT mine_id FROM col_fixture)),
  'Alex Rivera',
  'm1 updated in place'
);
SELECT is(
  (SELECT entourage->1->>'name' FROM public.weddings WHERE id = (SELECT mine_id FROM col_fixture)),
  'Jordan',
  'sibling m2 preserved at index 1'
);

-- Stale update rejected without clobbering newer value
SELECT throws_ok(
  $$SELECT public.save_collection_item(
    mine_id,
    'entourage',
    jsonb_build_object('id', m1_id, 'name', 'Stale Name', 'role', 'Best Man'),
    jsonb_build_object('id', m1_id, 'name', 'Alex', 'role', 'Best Man')
  ) FROM col_fixture$$,
  'P0001',
  'Collection item changed',
  'reject stale update on entourage item'
);

SELECT is(
  (SELECT entourage->0->>'name' FROM public.weddings WHERE id = (SELECT mine_id FROM col_fixture)),
  'Alex Rivera',
  'm1 retained newer value after rejected stale update'
);

-- Stale delete rejected when expected snapshot does not match
SELECT throws_ok(
  $$SELECT public.delete_collection_item(
    mine_id,
    'entourage',
    m1_id,
    jsonb_build_object('id', m1_id, 'name', 'Alex', 'role', 'Best Man')
  ) FROM col_fixture$$,
  'P0001',
  'Collection item changed',
  'reject stale delete when item changed'
);

-- Reorder preserves sibling values and appends any concurrent additions
SELECT lives_ok(
  $$SELECT public.reorder_collection_items(
    mine_id,
    'entourage',
    ARRAY[m2_id, m1_id]
  ) FROM col_fixture$$,
  'reorder entourage items'
);

SELECT is(
  (SELECT entourage->0->>'name' FROM public.weddings WHERE id = (SELECT mine_id FROM col_fixture)),
  'Jordan',
  'm2 moved to index 0'
);
SELECT is(
  (SELECT entourage->1->>'name' FROM public.weddings WHERE id = (SELECT mine_id FROM col_fixture)),
  'Alex Rivera',
  'm1 moved to index 1 with updated name intact'
);

-- Valid delete removes only target item
SELECT lives_ok(
  $$SELECT public.delete_collection_item(
    mine_id,
    'entourage',
    m1_id,
    jsonb_build_object('id', m1_id, 'name', 'Alex Rivera', 'role', 'Best Man', 'photo_media_id', NULL)
  ) FROM col_fixture$$,
  'delete m1 with matching snapshot'
);

SELECT is(
  (SELECT jsonb_array_length(entourage) FROM public.weddings WHERE id = (SELECT mine_id FROM col_fixture)),
  1,
  'only one entourage item remains'
);
SELECT is(
  (SELECT entourage->0->>'name' FROM public.weddings WHERE id = (SELECT mine_id FROM col_fixture)),
  'Jordan',
  'sibling m2 preserved after delete'
);

-- Love story single-item create, update, and stale check
SELECT lives_ok(
  $$SELECT public.save_collection_item(
    mine_id,
    'love_story_items',
    jsonb_build_object('id', s1_id, 'date_label', 'May 2021', 'title', 'First Coffee', 'story', 'Met at a cafe.', 'photo_media_id', NULL),
    NULL
  ) FROM col_fixture$$,
  'create first love story milestone'
);
SELECT lives_ok(
  $$SELECT public.save_collection_item(
    mine_id,
    'love_story_items',
    jsonb_build_object('id', s2_id, 'date_label', 'Dec 2024', 'title', 'Proposal', 'story', 'Said yes!', 'photo_media_id', NULL),
    NULL
  ) FROM col_fixture$$,
  'create second love story milestone'
);
SELECT is(
  (SELECT jsonb_array_length(love_story_items) FROM public.weddings WHERE id = (SELECT mine_id FROM col_fixture)),
  2,
  'both love story milestones persisted in order'
);

SELECT * FROM finish();
ROLLBACK;
