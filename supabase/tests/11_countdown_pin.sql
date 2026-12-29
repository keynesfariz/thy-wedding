BEGIN;
SELECT no_plan();

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'countdown-owner@example.com', '{}'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd2', 'countdown-stranger@example.com', '{}');

INSERT INTO public.weddings(slug, status, is_paid, published_design_version_id) VALUES
  ('countdown-wed', 'published', true, '019c0000-0000-7000-8000-000000000101'),
  ('countdown-other', 'draft', false, NULL);

INSERT INTO public.wedding_collaborators(wedding_id, user_id, role)
SELECT id, 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'owner'
FROM public.weddings WHERE slug = 'countdown-wed';

INSERT INTO public.wedding_collaborators(wedding_id, user_id, role)
SELECT id, 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2', 'owner'
FROM public.weddings WHERE slug = 'countdown-other';

CREATE TEMP TABLE countdown_fixture AS
SELECT
  (SELECT id FROM public.weddings WHERE slug = 'countdown-wed') AS wed_id,
  (SELECT id FROM public.weddings WHERE slug = 'countdown-other') AS other_wed_id,
  '40000000-0000-4000-8000-000000000001'::uuid AS occ_future,
  '40000000-0000-4000-8000-000000000002'::uuid AS occ_ongoing,
  '40000000-0000-4000-8000-000000000003'::uuid AS occ_exact_now,
  '40000000-0000-4000-8000-000000000004'::uuid AS occ_other_future;

INSERT INTO public.occasions(id, wedding_id, title, visibility, start_at, end_at, sort_order)
SELECT occ_future, wed_id, 'Future Reception', 'public', now() + interval '2 hours', now() + interval '4 hours', 0 FROM countdown_fixture
UNION ALL
SELECT occ_ongoing, wed_id, 'Ongoing Ceremony', 'public', now() - interval '30 minutes', now() + interval '2 hours', 1 FROM countdown_fixture
UNION ALL
SELECT occ_exact_now, wed_id, 'Exact Start', 'public', now(), now() + interval '1 hour', 2 FROM countdown_fixture
UNION ALL
SELECT occ_other_future, other_wed_id, 'Other Wedding Event', 'public', now() + interval '3 hours', NULL, 0 FROM countdown_fixture;

GRANT SELECT ON countdown_fixture TO authenticated;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"dddddddd-dddd-4ddd-8ddd-ddddddddddd1","role":"authenticated"}';

-- 1. Allows pinning a strictly future occasion
SELECT lives_ok(
  $$SELECT public.pin_countdown_occasion(wed_id, occ_future) FROM countdown_fixture$$,
  'pin_countdown_occasion pins a strictly future occasion'
);

SELECT is(
  (SELECT primary_countdown_occasion_id FROM public.weddings WHERE id = (SELECT wed_id FROM countdown_fixture)),
  (SELECT occ_future FROM countdown_fixture),
  'weddings.primary_countdown_occasion_id updated to pinned future occasion'
);

-- 2. Rejects ongoing occasion (started in past, ends in future)
SELECT throws_ok(
  $$SELECT public.pin_countdown_occasion(wed_id, occ_ongoing) FROM countdown_fixture$$,
  'P0001',
  'Event already started',
  'pin_countdown_occasion rejects an ongoing event whose start_at <= now()'
);

-- 3. Rejects event at exact start instant (start_at = now())
SELECT throws_ok(
  $$SELECT public.pin_countdown_occasion(wed_id, occ_exact_now) FROM countdown_fixture$$,
  'P0001',
  'Event already started',
  'pin_countdown_occasion rejects an event at its exact start instant'
);

-- 4. Rejects cross-wedding occasion
SELECT throws_ok(
  $$SELECT public.pin_countdown_occasion(wed_id, occ_other_future) FROM countdown_fixture$$,
  'P0001',
  'Event not found',
  'pin_countdown_occasion rejects an occasion from another wedding'
);

-- 5. Allows clearing pin with NULL
SELECT lives_ok(
  $$SELECT public.pin_countdown_occasion(wed_id, NULL) FROM countdown_fixture$$,
  'pin_countdown_occasion clears pin with NULL'
);

SELECT is(
  (SELECT primary_countdown_occasion_id FROM public.weddings WHERE id = (SELECT wed_id FROM countdown_fixture)),
  NULL,
  'weddings.primary_countdown_occasion_id cleared to NULL'
);

-- 6. Rejects unauthorized non-member caller
SET LOCAL request.jwt.claims = '{"sub":"dddddddd-dddd-4ddd-8ddd-ddddddddddd2","role":"authenticated"}';

SELECT throws_ok(
  $$SELECT public.pin_countdown_occasion(wed_id, occ_future) FROM countdown_fixture$$,
  'P0001',
  'Event not found',
  'pin_countdown_occasion enforces RLS for non-member pinning'
);

SELECT throws_ok(
  $$SELECT public.pin_countdown_occasion(wed_id, NULL) FROM countdown_fixture$$,
  'P0001',
  'Wedding not found',
  'pin_countdown_occasion enforces RLS for non-member clearing'
);

SELECT * FROM finish();
ROLLBACK;
