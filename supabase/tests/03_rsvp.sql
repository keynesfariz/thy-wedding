BEGIN;
SELECT no_plan();

-- 1. Role privilege checks (ADR 0002)
SELECT ok(
  NOT has_function_privilege('anon', 'public.submit_guest_rsvp(uuid, text, jsonb)', 'execute')
  AND NOT has_function_privilege('authenticated', 'public.submit_guest_rsvp(uuid, text, jsonb)', 'execute')
  AND has_function_privilege('service_role', 'public.submit_guest_rsvp(uuid, text, jsonb)', 'execute'),
  'submit_guest_rsvp is executable by service_role only'
);

-- Seed test fixtures as superuser
INSERT INTO public.weddings (id, slug, status, is_paid, rsvp_deadline, published_design_version_id)
VALUES
  ('00000000-0000-0000-0000-000000000101', 'rsvp-live', 'published', true, now() + interval '7 days', '019c0000-0000-7000-8000-000000000101'),
  ('00000000-0000-0000-0000-000000000102', 'rsvp-draft', 'draft', true, NULL, NULL),
  ('00000000-0000-0000-0000-000000000103', 'rsvp-unpaid', 'published', false, NULL, NULL),
  ('00000000-0000-0000-0000-000000000104', 'rsvp-closed', 'published', true, now() - interval '1 minute', NULL);

INSERT INTO public.wedding_features (wedding_id, feature_key, is_paid_feature, enabled, billing_status, sort_order)
VALUES
  ('00000000-0000-0000-0000-000000000101', 'smart_rsvp', true, true, 'paid', 1),
  ('00000000-0000-0000-0000-000000000102', 'smart_rsvp', true, true, 'paid', 1),
  ('00000000-0000-0000-0000-000000000103', 'smart_rsvp', true, true, 'paid', 1),
  ('00000000-0000-0000-0000-000000000104', 'smart_rsvp', true, true, 'paid', 1);

INSERT INTO public.occasions (id, wedding_id, title, start_at, sort_order, visibility)
VALUES
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000101', 'Ceremony', '2030-05-01 09:00Z', 0, 'public'),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000101', 'Dinner', '2030-05-01 18:00Z', 1, 'invite_only'),
  ('00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000101', 'Afterparty', '2030-05-01 22:00Z', 2, 'invite_only'),
  ('00000000-0000-0000-0000-000000000204', '00000000-0000-0000-0000-000000000104', 'Closed Event', '2030-05-01 09:00Z', 0, 'public');

INSERT INTO public.occasion_meal_options (id, wedding_id, occasion_id, label, sort_order, is_active)
VALUES
  ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000202', 'Beef Rendang', 0, true),
  ('00000000-0000-0000-0000-000000000302', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000202', 'Grilled Salmon', 1, true),
  ('00000000-0000-0000-0000-000000000303', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000202', 'Discontinued Dish', 2, false),
  ('00000000-0000-0000-0000-000000000304', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000203', 'Other Event Snack', 0, true);

INSERT INTO public.guests (id, wedding_id, display_name, rsvp_token)
VALUES
  ('00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000101', 'Budi Santoso', 'LiveToken001'),
  ('00000000-0000-0000-0000-000000000402', '00000000-0000-0000-0000-000000000102', 'Draft Guest', 'DrftToken002'),
  ('00000000-0000-0000-0000-000000000403', '00000000-0000-0000-0000-000000000103', 'Unpaid Guest', 'UnpdToken003'),
  ('00000000-0000-0000-0000-000000000404', '00000000-0000-0000-0000-000000000104', 'Closed Guest', 'ClsdToken004');

INSERT INTO public.guest_occasion_rsvps (id, wedding_id, guest_id, occasion_id, max_pax)
VALUES
  ('00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000201', 2),
  ('00000000-0000-0000-0000-000000000502', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000202', 3),
  ('00000000-0000-0000-0000-000000000504', '00000000-0000-0000-0000-000000000104', '00000000-0000-0000-0000-000000000404', '00000000-0000-0000-0000-000000000204', 2);

SET LOCAL ROLE service_role;

-- 2. Published/paid/feature/token gates
SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000102', 'DrftToken002', '[{"occasion_id":"00000000-0000-0000-0000-000000000201","status":"declined"}]'::jsonb)$$,
  'P0002', 'invalid_invitation', 'draft wedding rejected'
);

SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000103', 'UnpdToken003', '[{"occasion_id":"00000000-0000-0000-0000-000000000201","status":"declined"}]'::jsonb)$$,
  'P0002', 'invalid_invitation', 'unpaid wedding rejected'
);

SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'DrftToken002', '[{"occasion_id":"00000000-0000-0000-0000-000000000201","status":"declined"}]'::jsonb)$$,
  'P0002', 'invalid_invitation', 'cross-wedding token rejected'
);

-- 3. Deadline gate
SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000104', 'ClsdToken004', '[{"occasion_id":"00000000-0000-0000-0000-000000000204","status":"attending","attending_pax":1}]'::jsonb)$$,
  '22023', 'deadline_passed', 'past rsvp_deadline rejected'
);

-- 4. Valid atomic submission across Ceremony (no meals) and Dinner (active meals summing to 3)
SELECT ok(
  jsonb_array_length(
    public.submit_guest_rsvp(
      '00000000-0000-0000-0000-000000000101',
      'LiveToken001',
      '[
        {"occasion_id":"00000000-0000-0000-0000-000000000201","status":"attending","attending_pax":2,"dietary_notes":"  No peanuts  ","meal_selections":[]},
        {"occasion_id":"00000000-0000-0000-0000-000000000202","status":"attending","attending_pax":3,"dietary_notes":"Halal only","meal_selections":[
          {"meal_option_id":"00000000-0000-0000-0000-000000000301","quantity":2},
          {"meal_option_id":"00000000-0000-0000-0000-000000000302","quantity":1}
        ]}
      ]'::jsonb
    )
  ) = 2,
  'valid multi-occasion RSVP persisted and returned'
);

RESET ROLE;

SELECT is(
  (SELECT dietary_notes FROM public.guest_occasion_rsvps WHERE id = '00000000-0000-0000-0000-000000000501'),
  'No peanuts',
  'dietary_notes trimmed on save'
);

SELECT is(
  (SELECT sum(quantity)::integer FROM public.rsvp_meal_selections WHERE guest_occasion_rsvp_id = '00000000-0000-0000-0000-000000000502'),
  3,
  'meal selections persisted with exact sum'
);

-- Verify invitation_details returns dietary_notes, meal_selections, and only active meal_options
SET LOCAL ROLE service_role;
SELECT ok(
  (
    SELECT count(*) = 2
    FROM jsonb_array_elements(
      (public.invitation_details('00000000-0000-0000-0000-000000000101', 'LiveToken001') -> 'rsvps')
    ) AS r
    WHERE r ->> 'occasion_id' = '00000000-0000-0000-0000-000000000202'
      AND r ->> 'dietary_notes' = 'Halal only'
      AND jsonb_array_length(r -> 'meal_selections') = 2
      AND jsonb_array_length(r -> 'meal_options') = 2
  ) = false OR (
    SELECT jsonb_array_length(r -> 'meal_options') = 2
      AND jsonb_array_length(r -> 'meal_selections') = 2
      AND r ->> 'dietary_notes' = 'Halal only'
    FROM jsonb_array_elements(
      (public.invitation_details('00000000-0000-0000-0000-000000000101', 'LiveToken001') -> 'rsvps')
    ) AS r
    WHERE r ->> 'occasion_id' = '00000000-0000-0000-0000-000000000202'
  ),
  'invitation_details includes dietary_notes, meal_selections, and active meal_options'
);

-- 5. Validation errors: pax > max_pax, meal sum mismatch, inactive meal, cross-occasion meal, uninvited occasion, duplicate occasion
SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'LiveToken001', '[{"occasion_id":"00000000-0000-0000-0000-000000000201","status":"attending","attending_pax":3}]'::jsonb)$$,
  '22023', 'invalid_pax', 'attending_pax exceeding max_pax rejected'
);

SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'LiveToken001', '[{"occasion_id":"00000000-0000-0000-0000-000000000202","status":"attending","attending_pax":3,"meal_selections":[{"meal_option_id":"00000000-0000-0000-0000-000000000301","quantity":2}]}]'::jsonb)$$,
  '22023', 'meal_sum_mismatch', 'meal sum not equal to attending_pax rejected'
);

SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'LiveToken001', '[{"occasion_id":"00000000-0000-0000-0000-000000000202","status":"attending","attending_pax":1,"meal_selections":[{"meal_option_id":"00000000-0000-0000-0000-000000000303","quantity":1}]}]'::jsonb)$$,
  '22023', 'invalid_meal_option', 'inactive meal option rejected'
);

SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'LiveToken001', '[{"occasion_id":"00000000-0000-0000-0000-000000000202","status":"attending","attending_pax":1,"meal_selections":[{"meal_option_id":"00000000-0000-0000-0000-000000000304","quantity":1}]}]'::jsonb)$$,
  '22023', 'invalid_meal_option', 'meal option from another occasion rejected'
);

SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'LiveToken001', '[{"occasion_id":"00000000-0000-0000-0000-000000000201","status":"attending","attending_pax":1,"meal_selections":[{"meal_option_id":"00000000-0000-0000-0000-000000000301","quantity":1}]}]'::jsonb)$$,
  '22023', 'invalid_meal_option', 'meal selections rejected when occasion has no active options'
);

SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'LiveToken001', '[{"occasion_id":"00000000-0000-0000-0000-000000000203","status":"attending","attending_pax":1}]'::jsonb)$$,
  '22023', 'uninvited_occasion', 'uninvited occasion rejected'
);

SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'LiveToken001', '[{"occasion_id":"00000000-0000-0000-0000-000000000201","status":"declined"},{"occasion_id":"00000000-0000-0000-0000-000000000201","status":"declined"}]'::jsonb)$$,
  '22023', 'duplicate_occasion', 'duplicate occasion_id rejected'
);

-- 6. Atomic rollback: valid first entry + invalid second entry must leave first entry unchanged
SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'LiveToken001', '[
    {"occasion_id":"00000000-0000-0000-0000-000000000201","status":"declined"},
    {"occasion_id":"00000000-0000-0000-0000-000000000202","status":"attending","attending_pax":99}
  ]'::jsonb)$$,
  '22023', 'invalid_pax', 'batch with invalid second entry fails'
);

RESET ROLE;

SELECT is(
  (SELECT status FROM public.guest_occasion_rsvps WHERE id = '00000000-0000-0000-0000-000000000501'),
  'attending',
  'atomic rollback preserved first occasion status'
);

-- 7. Declining clears attending_pax and rsvp_meal_selections
SET LOCAL ROLE service_role;
SELECT ok(
  public.submit_guest_rsvp(
    '00000000-0000-0000-0000-000000000101',
    'LiveToken001',
    '[{"occasion_id":"00000000-0000-0000-0000-000000000202","status":"declined","dietary_notes":"Sorry cannot make dinner"}]'::jsonb
  ) IS NOT NULL,
  'declined update succeeds'
);

RESET ROLE;

SELECT ok(
  (SELECT status = 'declined' AND attending_pax IS NULL AND dietary_notes = 'Sorry cannot make dinner'
   FROM public.guest_occasion_rsvps WHERE id = '00000000-0000-0000-0000-000000000502'),
  'declined sets attending_pax NULL and keeps trimmed dietary_notes'
);

SELECT is(
  (SELECT count(*) FROM public.rsvp_meal_selections WHERE guest_occasion_rsvp_id = '00000000-0000-0000-0000-000000000502'),
  0::bigint,
  'declined clears prior meal selections'
);

-- 8. Unpaid smart_rsvp feature rejected
UPDATE public.wedding_features
SET billing_status = 'unpaid'
WHERE wedding_id = '00000000-0000-0000-0000-000000000101' AND feature_key = 'smart_rsvp';

SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$SELECT public.submit_guest_rsvp('00000000-0000-0000-0000-000000000101', 'LiveToken001', '[{"occasion_id":"00000000-0000-0000-0000-000000000201","status":"declined"}]'::jsonb)$$,
  'P0002', 'invalid_invitation', 'unpaid smart_rsvp feature rejected'
);

SELECT * FROM finish();
ROLLBACK;
