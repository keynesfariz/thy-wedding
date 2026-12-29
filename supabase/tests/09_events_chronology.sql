BEGIN;
SELECT no_plan();

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'chrono-owner@example.com', '{}');

INSERT INTO public.weddings(slug, status, is_paid, published_design_version_id) VALUES
  ('chrono-wed', 'published', true, '019c0000-0000-7000-8000-000000000101');

INSERT INTO public.wedding_collaborators(wedding_id, user_id, role)
SELECT id, 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'owner'
FROM public.weddings WHERE slug = 'chrono-wed';

INSERT INTO public.wedding_features(wedding_id, feature_key, enabled, is_paid_feature, billing_status, sort_order)
SELECT id, f.key, true, f.paid, CASE WHEN f.paid THEN 'paid' ELSE 'free' END, f.ord
FROM public.weddings,
  (VALUES ('occasions', false, 1), ('faq', false, 2), ('smart_rsvp', true, 3)) AS f(key, paid, ord)
WHERE slug = 'chrono-wed';

CREATE TEMP TABLE chrono_fixture AS
SELECT
  (SELECT id FROM public.weddings WHERE slug = 'chrono-wed') AS wed_id,
  '10000000-0000-4000-8000-000000000001'::uuid AS occ_past_pub,
  '10000000-0000-4000-8000-000000000002'::uuid AS occ_tie_a,
  '10000000-0000-4000-8000-000000000003'::uuid AS occ_tie_b,
  '10000000-0000-4000-8000-000000000004'::uuid AS occ_priv_early,
  '10000000-0000-4000-8000-000000000005'::uuid AS occ_priv_uninvited,
  '20000000-0000-4000-8000-000000000001'::uuid AS meal_1,
  '20000000-0000-4000-8000-000000000002'::uuid AS meal_2,
  '30000000-0000-4000-8000-000000000001'::uuid AS guest_id;

-- Insert occasions with intentionally inverted sort_order vs start_at
INSERT INTO public.occasions(id, wedding_id, title, visibility, start_at, sort_order)
SELECT occ_tie_b, wed_id, 'Tie Later Order', 'public', '2030-05-01T10:00:00Z'::timestamptz, 5 FROM chrono_fixture
UNION ALL
SELECT occ_tie_a, wed_id, 'Tie Earlier Order', 'public', '2030-05-01T10:00:00Z'::timestamptz, 2 FROM chrono_fixture
UNION ALL
SELECT occ_past_pub, wed_id, 'Past Public', 'public', '2020-01-01T08:00:00Z'::timestamptz, 9 FROM chrono_fixture
UNION ALL
SELECT occ_priv_early, wed_id, 'Private Early', 'invite_only', '2029-05-01T08:00:00Z'::timestamptz, 10 FROM chrono_fixture
UNION ALL
SELECT occ_priv_uninvited, wed_id, 'Private Hidden', 'invite_only', '2021-01-01T08:00:00Z'::timestamptz, 0 FROM chrono_fixture;

INSERT INTO public.occasion_meal_options(id, wedding_id, occasion_id, label, sort_order, is_active)
SELECT meal_1, wed_id, occ_past_pub, 'Fish', 0, true FROM chrono_fixture
UNION ALL
SELECT meal_2, wed_id, occ_past_pub, 'Beef', 1, true FROM chrono_fixture;

INSERT INTO public.faqs(wedding_id, occasion_id, question, answer, sort_order)
SELECT wed_id, NULL::uuid, 'Second FAQ', 'A2', 2 FROM chrono_fixture
UNION ALL
SELECT wed_id, NULL::uuid, 'First FAQ', 'A1', 1 FROM chrono_fixture;

INSERT INTO public.guests(id, wedding_id, display_name, rsvp_token)
SELECT guest_id, wed_id, 'Chrono Guest', 'Ch12Ro34No56' FROM chrono_fixture;

INSERT INTO public.guest_occasion_rsvps(wedding_id, guest_id, occasion_id, max_pax)
SELECT wed_id, guest_id, occ_tie_b, 2 FROM chrono_fixture
UNION ALL
SELECT wed_id, guest_id, occ_priv_early, 2 FROM chrono_fixture;

-- 1. Public invitation_details returns only public occasions in chronological order (start_at, sort_order, id) and preserves FAQ order
SELECT is(
  (
    SELECT array_agg(elem ->> 'title')
    FROM jsonb_array_elements(
      public.invitation_details((SELECT wed_id FROM chrono_fixture), NULL) -> 'occasions'
    ) AS elem
  ),
  ARRAY['Past Public', 'Tie Earlier Order', 'Tie Later Order'],
  'public invitation_details orders public occasions chronologically and hides private ones'
);

SELECT is(
  (
    SELECT array_agg(elem ->> 'question')
    FROM jsonb_array_elements(
      public.invitation_details((SELECT wed_id FROM chrono_fixture), NULL) -> 'faqs'
    ) AS elem
  ),
  ARRAY['First FAQ', 'Second FAQ'],
  'invitation_details preserves FAQ sort_order'
);

-- 2. Scoped invitation_details returns authorized private occasions and rsvps ordered chronologically
SELECT is(
  (
    SELECT array_agg(elem ->> 'title')
    FROM jsonb_array_elements(
      public.invitation_details((SELECT wed_id FROM chrono_fixture), 'Ch12Ro34No56') -> 'occasions'
    ) AS elem
  ),
  ARRAY['Private Early'],
  'scoped invitation_details returns only authorized invite_only occasions'
);

SELECT is(
  (
    SELECT array_agg((elem ->> 'occasion_id')::uuid)
    FROM jsonb_array_elements(
      public.invitation_details((SELECT wed_id FROM chrono_fixture), 'Ch12Ro34No56') -> 'rsvps'
    ) AS elem
  ),
  ARRAY[(SELECT occ_priv_early FROM chrono_fixture), (SELECT occ_tie_b FROM chrono_fixture)],
  'scoped invitation_details orders rsvps chronologically by occasion start_at'
);

-- 3. submit_guest_rsvp returns responses in chronological order
SELECT is(
  (
    SELECT array_agg((elem ->> 'occasion_id')::uuid)
    FROM jsonb_array_elements(
      public.submit_guest_rsvp(
        (SELECT wed_id FROM chrono_fixture),
        'Ch12Ro34No56',
        jsonb_build_array(
          jsonb_build_object('occasion_id', (SELECT occ_tie_b FROM chrono_fixture), 'status', 'declined'),
          jsonb_build_object('occasion_id', (SELECT occ_priv_early FROM chrono_fixture), 'status', 'attending', 'attending_pax', 1)
        )
      )
    ) AS elem
  ),
  ARRAY[(SELECT occ_priv_early FROM chrono_fixture), (SELECT occ_tie_b FROM chrono_fixture)],
  'submit_guest_rsvp returns responses ordered chronologically'
);

-- 3b. Retained meal selections keep their label in invitation_details even after a meal becomes inactive
INSERT INTO public.occasion_meal_options(id, wedding_id, occasion_id, label, sort_order, is_active)
SELECT '20000000-0000-4000-8000-000000000003'::uuid, wed_id, occ_priv_early, 'Herb Chicken', 0, true FROM chrono_fixture
UNION ALL
SELECT '20000000-0000-4000-8000-000000000004'::uuid, wed_id, occ_priv_early, 'Vegan Curry', 1, true FROM chrono_fixture;

SELECT lives_ok(
  $$SELECT public.submit_guest_rsvp(
    (SELECT wed_id FROM chrono_fixture),
    'Ch12Ro34No56',
    jsonb_build_array(
      jsonb_build_object(
        'occasion_id', (SELECT occ_priv_early FROM chrono_fixture),
        'status', 'attending',
        'attending_pax', 1,
        'meal_selections', jsonb_build_array(
          jsonb_build_object('meal_option_id', '20000000-0000-4000-8000-000000000003', 'quantity', 1)
        )
      )
    )
  )$$,
  'guest can select an active meal option'
);

UPDATE public.occasion_meal_options
SET is_active = false
WHERE id = '20000000-0000-4000-8000-000000000003'::uuid;

SELECT is(
  (
    SELECT rsvp -> 'meal_selections' -> 0 ->> 'label'
    FROM jsonb_array_elements(
      public.invitation_details((SELECT wed_id FROM chrono_fixture), 'Ch12Ro34No56') -> 'rsvps'
    ) AS rsvp
    WHERE (rsvp ->> 'occasion_id')::uuid = (SELECT occ_priv_early FROM chrono_fixture)
  ),
  'Herb Chicken',
  'invitation_details preserves retained meal label after option becomes inactive'
);

SELECT is(
  (
    SELECT array_agg(opt ->> 'label')
    FROM jsonb_array_elements(
      (
        SELECT rsvp -> 'meal_options'
        FROM jsonb_array_elements(
          public.invitation_details((SELECT wed_id FROM chrono_fixture), 'Ch12Ro34No56') -> 'rsvps'
        ) AS rsvp
        WHERE (rsvp ->> 'occasion_id')::uuid = (SELECT occ_priv_early FROM chrono_fixture)
      )
    ) AS opt
  ),
  ARRAY['Vegan Curry'],
  'invitation_details excludes inactive meal from selectable meal_options'
);

-- 4. reorder_events rejects manual occasion ordering (p_occasion_id IS NULL) and keeps meal option ordering
GRANT SELECT ON chrono_fixture TO authenticated;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"cccccccc-cccc-4ccc-8ccc-ccccccccccc1","role":"authenticated"}';

SELECT throws_ok(
  $$SELECT public.reorder_events(wed_id, ARRAY[occ_tie_b, occ_tie_a, occ_past_pub, occ_priv_early, occ_priv_uninvited], NULL) FROM chrono_fixture$$,
  'P0001',
  'Occasions are ordered chronologically',
  'reorder_events rejects manual occasion reordering'
);

SELECT lives_ok(
  $$SELECT public.reorder_events(wed_id, ARRAY[meal_2, meal_1], occ_past_pub) FROM chrono_fixture$$,
  'reorder_events still reorders meal options within an occasion'
);

SELECT is(
  (SELECT array_agg(id ORDER BY sort_order) FROM public.occasion_meal_options WHERE occasion_id = (SELECT occ_past_pub FROM chrono_fixture)),
  ARRAY[(SELECT meal_2 FROM chrono_fixture), (SELECT meal_1 FROM chrono_fixture)],
  'meal options order updated by reorder_events'
);

SELECT * FROM finish();
ROLLBACK;
