BEGIN;
SELECT no_plan();

SELECT ok(
  NOT has_function_privilege('anon', 'public.save_occasion_rundown_item(uuid,uuid,jsonb,jsonb)', 'execute'),
  'no anonymous save_occasion_rundown_item'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.delete_occasion_rundown_item(uuid,uuid,uuid,jsonb)', 'execute'),
  'no anonymous delete_occasion_rundown_item'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.reorder_occasion_rundown_items(uuid,uuid,uuid[])', 'execute'),
  'no anonymous reorder_occasion_rundown_items'
);

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'rundown-editor@example.com', '{}');

INSERT INTO public.weddings(slug) VALUES ('rd-mine'), ('rd-other');

INSERT INTO public.wedding_collaborators(wedding_id, user_id, role)
SELECT id, 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'editor'
FROM public.weddings WHERE slug = 'rd-mine';

INSERT INTO public.occasions(wedding_id, title, subtitle, start_at)
SELECT id, 'Reception', 'Keep this subtitle', '2030-06-01T10:00:00Z'
FROM public.weddings WHERE slug = 'rd-mine';

INSERT INTO public.occasions(wedding_id, title, start_at)
SELECT id, 'Other Event', '2030-06-01T10:00:00Z'
FROM public.weddings WHERE slug = 'rd-other';

CREATE TEMP TABLE rd_fixture AS
SELECT
  (SELECT id FROM public.weddings WHERE slug = 'rd-mine') AS mine_id,
  (SELECT id FROM public.weddings WHERE slug = 'rd-other') AS other_id,
  (SELECT o.id FROM public.occasions o JOIN public.weddings w ON w.id = o.wedding_id WHERE w.slug = 'rd-mine' LIMIT 1) AS mine_occ,
  (SELECT o.id FROM public.occasions o JOIN public.weddings w ON w.id = o.wedding_id WHERE w.slug = 'rd-other' LIMIT 1) AS other_occ,
  '11111111-1111-4111-8111-111111111111'::uuid AS r1_id,
  '22222222-2222-4222-8222-222222222222'::uuid AS r2_id,
  '33333333-3333-4333-8333-333333333333'::uuid AS r3_id;

GRANT SELECT ON rd_fixture TO authenticated;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"dddddddd-dddd-4ddd-8ddd-ddddddddddd1","role":"authenticated"}';

-- Non-member cannot write
SELECT throws_ok(
  $$SELECT public.save_occasion_rundown_item(
    other_id,
    other_occ,
    jsonb_build_object('id', r1_id, 'title', 'Doors', 'start_time', '17:00'),
    NULL
  ) FROM rd_fixture$$,
  'P0001',
  'Occasion unavailable',
  'reject non-member save_occasion_rundown_item'
);

-- Create two rundown items individually
SELECT lives_ok(
  $$SELECT public.save_occasion_rundown_item(
    mine_id,
    mine_occ,
    jsonb_build_object('id', r1_id, 'title', 'Doors Open', 'start_time', '17:00', 'end_time', '17:30'),
    NULL
  ) FROM rd_fixture$$,
  'create first rundown item'
);

SELECT lives_ok(
  $$SELECT public.save_occasion_rundown_item(
    mine_id,
    mine_occ,
    jsonb_build_object('id', r2_id, 'title', 'Dinner', 'start_time', '18:00', 'description', 'Three courses'),
    NULL
  ) FROM rd_fixture$$,
  'create second rundown item'
);

-- Duplicate create rejected
SELECT throws_ok(
  $$SELECT public.save_occasion_rundown_item(
    mine_id,
    mine_occ,
    jsonb_build_object('id', r1_id, 'title', 'Duplicate', 'start_time', '17:00'),
    NULL
  ) FROM rd_fixture$$,
  'P0001',
  'Rundown item already exists',
  'reject duplicate rundown item create'
);

-- Single-item update modifies only r1 and preserves sibling r2 and occasion subtitle
SELECT lives_ok(
  $$SELECT public.save_occasion_rundown_item(
    mine_id,
    mine_occ,
    jsonb_build_object('id', r1_id, 'title', 'Guest Arrival', 'start_time', '17:00', 'end_time', '17:45'),
    jsonb_build_object('id', r1_id, 'title', 'Doors Open', 'start_time', '17:00', 'end_time', '17:30')
  ) FROM rd_fixture$$,
  'update r1 with matching expected snapshot'
);

SELECT is(
  (SELECT rundown_items->0->>'title' FROM public.occasions WHERE id = (SELECT mine_occ FROM rd_fixture)),
  'Guest Arrival',
  'r1 updated in place'
);
SELECT is(
  (SELECT rundown_items->1->>'title' FROM public.occasions WHERE id = (SELECT mine_occ FROM rd_fixture)),
  'Dinner',
  'sibling r2 preserved'
);
SELECT is(
  (SELECT subtitle FROM public.occasions WHERE id = (SELECT mine_occ FROM rd_fixture)),
  'Keep this subtitle',
  'occasion subtitle untouched by rundown update'
);

-- Stale update rejected without clobbering newer value
SELECT throws_ok(
  $$SELECT public.save_occasion_rundown_item(
    mine_id,
    mine_occ,
    jsonb_build_object('id', r1_id, 'title', 'Stale Edit', 'start_time', '17:00'),
    jsonb_build_object('id', r1_id, 'title', 'Doors Open', 'start_time', '17:00', 'end_time', '17:30')
  ) FROM rd_fixture$$,
  'P0001',
  'Rundown item changed',
  'reject stale update on rundown item'
);

-- Reorder preserves sibling edits and appends any concurrently added items
SELECT lives_ok(
  $$SELECT public.save_occasion_rundown_item(
    mine_id,
    mine_occ,
    jsonb_build_object('id', r3_id, 'title', 'Cake Cutting', 'start_time', '20:00'),
    NULL
  ) FROM rd_fixture$$,
  'create third rundown item'
);

SELECT lives_ok(
  $$SELECT public.reorder_occasion_rundown_items(
    mine_id,
    mine_occ,
    ARRAY[r2_id, r1_id]
  ) FROM rd_fixture$$,
  'reorder subset preserves concurrently added r3 at end'
);

SELECT is(
  (SELECT ARRAY[rundown_items->0->>'title', rundown_items->1->>'title', rundown_items->2->>'title']
   FROM public.occasions WHERE id = (SELECT mine_occ FROM rd_fixture)),
  ARRAY['Dinner', 'Guest Arrival', 'Cake Cutting'],
  'reordered items preserve r3 at end'
);

-- Duplicate id in reorder rejected
SELECT throws_ok(
  $$SELECT public.reorder_occasion_rundown_items(
    mine_id,
    mine_occ,
    ARRAY[r1_id, r1_id]
  ) FROM rd_fixture$$,
  'P0001',
  'Invalid rundown order',
  'reject duplicate ids in reorder'
);

-- Stale delete rejected
SELECT throws_ok(
  $$SELECT public.delete_occasion_rundown_item(
    mine_id,
    mine_occ,
    r1_id,
    jsonb_build_object('id', r1_id, 'title', 'Doors Open', 'start_time', '17:00')
  ) FROM rd_fixture$$,
  'P0001',
  'Rundown item changed',
  'reject stale delete'
);

-- Valid delete removes only target item
SELECT lives_ok(
  $$SELECT public.delete_occasion_rundown_item(
    mine_id,
    mine_occ,
    r1_id,
    jsonb_build_object('id', r1_id, 'title', 'Guest Arrival', 'start_time', '17:00', 'end_time', '17:45')
  ) FROM rd_fixture$$,
  'delete r1 with matching snapshot'
);

SELECT is(
  (SELECT jsonb_array_length(rundown_items) FROM public.occasions WHERE id = (SELECT mine_occ FROM rd_fixture)),
  2,
  'two rundown items remain after deleting r1'
);

SELECT * FROM finish();
ROLLBACK;
