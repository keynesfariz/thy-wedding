BEGIN;
SELECT no_plan();
SELECT ok(NOT has_function_privilege('anon','public.save_faqs(uuid,jsonb,jsonb)','execute'),'no anonymous FAQ batch writes');
SELECT ok(NOT has_function_privilege('anon','public.upsert_faq_item(uuid,uuid,text,text,text,uuid,timestamptz)','execute'),'no anonymous FAQ item writes');
SELECT ok(NOT has_function_privilege('anon','public.delete_faq_item(uuid,uuid,timestamptz)','execute'),'no anonymous FAQ item deletes');
SELECT ok(NOT has_function_privilege('anon','public.reorder_faqs(uuid,uuid[])','execute'),'no anonymous FAQ reorders');
SET LOCAL ROLE anon;
SELECT is((SELECT count(*)::integer FROM public.faqs), 0, 'no anonymous direct table reads on faqs');
RESET ROLE;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','faq@example.com','{}');
INSERT INTO public.weddings(slug) VALUES ('faq-one'),('faq-two'),('faq-other');
INSERT INTO public.wedding_collaborators(wedding_id,user_id,role)
 SELECT id,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','editor'
 FROM public.weddings WHERE slug IN ('faq-one','faq-two');
INSERT INTO public.occasions(wedding_id,title,start_at,until_finish,visibility,sort_order)
 SELECT id,'Dinner',now() + interval '2 days',true,'invite_only',1 FROM public.weddings WHERE slug='faq-two';
INSERT INTO public.occasions(wedding_id,title,start_at,until_finish,visibility,sort_order)
 SELECT id,'Morning Ceremony',now() + interval '1 day',true,'public',0 FROM public.weddings WHERE slug='faq-one';
INSERT INTO public.occasions(wedding_id,title,start_at,until_finish,visibility,sort_order)
 SELECT id,'Evening Reception',now() + interval '1 day 6 hours',true,'invite_only',1 FROM public.weddings WHERE slug='faq-one';

CREATE TEMP TABLE fixture AS
 SELECT
  (SELECT id FROM public.weddings WHERE slug='faq-one') AS first_id,
  (SELECT id FROM public.weddings WHERE slug='faq-other') AS other_id,
  (SELECT o.id FROM public.occasions o JOIN public.weddings w ON w.id=o.wedding_id WHERE w.slug='faq-two') AS dinner,
  (SELECT o.id FROM public.occasions o JOIN public.weddings w ON w.id=o.wedding_id WHERE w.slug='faq-one' AND o.title='Morning Ceremony') AS ceremony,
  (SELECT o.id FROM public.occasions o JOIN public.weddings w ON w.id=o.wedding_id WHERE w.slug='faq-one' AND o.title='Evening Reception') AS reception,
  jsonb_build_object('id',gen_random_uuid(),'question','When?','answer','Noon') AS row;
GRANT SELECT ON fixture TO authenticated;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1","role":"authenticated"}';

-- Legacy batch save_faqs checks
SELECT throws_ok($$SELECT public.save_faqs(other_id,'[]','[]') FROM fixture$$,
 'P0001','Wedding unavailable','reject non-member on save_faqs');
SELECT throws_ok($$SELECT public.save_faqs(first_id,'[]',jsonb_build_array(row,row || jsonb_build_object('id',gen_random_uuid(),'occasion_id',dinner))) FROM fixture$$,
 'P0001','Invalid FAQ or audience','reject cross-wedding occasion even for shared editor');
SELECT lives_ok($$SELECT public.save_faqs(first_id,'[]',jsonb_build_array(row)) FROM fixture$$,
 'failed batch left no partial changes');
SELECT throws_ok($$SELECT public.save_faqs(first_id,'[]','[]') FROM fixture$$,
 'P0001','FAQ changed','reject stale delete on save_faqs');
SELECT is((SELECT answer FROM public.faqs WHERE wedding_id=(SELECT first_id FROM fixture)),'Noon','answer remains');

-- Direct table write cross-wedding occasion scope guard
SELECT throws_ok(
 $$INSERT INTO public.faqs(wedding_id,question,answer,occasion_id)
   SELECT first_id,'Direct?','Blocked',dinner FROM fixture$$,
 'P0001','Invalid occasion scope','reject cross-wedding occasion on direct table insert'
);

-- Single-item RPC authorization and scope checks
SELECT throws_ok(
 $$SELECT * FROM public.upsert_faq_item((SELECT other_id FROM fixture),NULL,'Q','A',NULL,NULL,NULL)$$,
 'P0001','Wedding unavailable','reject non-member on upsert_faq_item'
);
SELECT throws_ok(
 $$SELECT * FROM public.upsert_faq_item((SELECT first_id FROM fixture),NULL,'Q','A',NULL,(SELECT dinner FROM fixture),NULL)$$,
 'P0001','Invalid occasion scope','reject cross-wedding occasion on upsert_faq_item'
);
SELECT throws_ok(
 $$SELECT public.delete_faq_item((SELECT other_id FROM fixture),gen_random_uuid(),NULL)$$,
 'P0001','Wedding unavailable','reject non-member on delete_faq_item'
);
SELECT throws_ok(
 $$SELECT public.reorder_faqs((SELECT other_id FROM fixture),ARRAY[]::uuid[])$$,
 'P0001','Wedding unavailable','reject non-member on reorder_faqs'
);

-- Single-item create, concurrent sibling edits, stale conflict, reorder independent of Occasion chronology
CREATE TEMP TABLE faq_state (
  faq_a_id uuid,
  faq_a_ts timestamptz,
  faq_b_id uuid,
  faq_b_ts timestamptz
);
GRANT ALL ON faq_state TO authenticated;

WITH created_a AS (
  SELECT * FROM public.upsert_faq_item(
    (SELECT first_id FROM fixture),
    NULL,
    'Reception dress code?',
    'Formal attire',
    'Attire',
    (SELECT reception FROM fixture),
    NULL
  )
),
created_b AS (
  SELECT * FROM public.upsert_faq_item(
    (SELECT first_id FROM fixture),
    NULL,
    'Ceremony parking?',
    'Valet available',
    'Logistics',
    (SELECT ceremony FROM fixture),
    NULL
  )
)
INSERT INTO faq_state(faq_a_id, faq_a_ts, faq_b_id, faq_b_ts)
SELECT a.id, a.updated_at, b.id, b.updated_at
FROM created_a a, created_b b;

-- Duplicate create with existing id is rejected
SELECT throws_ok(
 $$SELECT * FROM public.upsert_faq_item((SELECT first_id FROM fixture),(SELECT faq_a_id FROM faq_state),'Dup','Dup',NULL,NULL,NULL)$$,
 'P0001','FAQ already exists','reject duplicate create for same FAQ id'
);

-- Concurrent sibling edit: updating FAQ A succeeds even after FAQ B is edited
SELECT lives_ok(
 $$SELECT * FROM public.upsert_faq_item(
     (SELECT first_id FROM fixture),
     (SELECT faq_b_id FROM faq_state),
     'Ceremony parking?',
     'Free valet at north gate',
     'Logistics',
     (SELECT ceremony FROM fixture),
     (SELECT faq_b_ts FROM faq_state)
   )$$,
 'update FAQ B succeeds'
);
SELECT lives_ok(
 $$SELECT * FROM public.upsert_faq_item(
     (SELECT first_id FROM fixture),
     (SELECT faq_a_id FROM faq_state),
     'Reception dress code?',
     'Black tie optional',
     'Attire',
     (SELECT reception FROM fixture),
     (SELECT faq_a_ts FROM faq_state)
   )$$,
 'sibling update on FAQ A succeeds with its own snapshot'
);

-- Stale edit on FAQ A using old timestamp is rejected and leaves newer answer intact
SELECT throws_ok(
 $$SELECT * FROM public.upsert_faq_item(
     (SELECT first_id FROM fixture),
     (SELECT faq_a_id FROM faq_state),
     'Stale question',
     'Stale answer',
     'Attire',
     (SELECT reception FROM fixture),
     (SELECT faq_a_ts FROM faq_state)
   )$$,
 'P0001','FAQ conflict','reject stale edit on same FAQ'
);
SELECT is(
 (SELECT answer FROM public.faqs WHERE id = (SELECT faq_a_id FROM faq_state)),
 'Black tie optional',
 'stale edit preserved newer answer'
);

-- Stale delete on FAQ A using old timestamp is rejected
SELECT throws_ok(
 $$SELECT public.delete_faq_item(
     (SELECT first_id FROM fixture),
     (SELECT faq_a_id FROM faq_state),
     (SELECT faq_a_ts FROM faq_state)
   )$$,
 'P0001','FAQ conflict','reject stale delete on same FAQ'
);

-- Reorder preserves FAQ order independently of Occasion chronology (Reception FAQ before Ceremony FAQ)
SELECT lives_ok(
 $$SELECT public.reorder_faqs(
     (SELECT first_id FROM fixture),
     ARRAY[
       (SELECT faq_a_id FROM faq_state),
       (SELECT id FROM public.faqs WHERE wedding_id = (SELECT first_id FROM fixture) AND question = 'When?'),
       (SELECT faq_b_id FROM faq_state)
     ]
   )$$,
 'reorder FAQs independently of occasion chronology'
);
SELECT is(
 (SELECT array_agg(question ORDER BY sort_order, id) FROM public.faqs WHERE wedding_id = (SELECT first_id FROM fixture)),
 ARRAY['Reception dress code?', 'When?', 'Ceremony parking?'],
 'FAQ order reflects manual reorder, not occasion chronology'
);
SELECT throws_ok(
 $$SELECT public.reorder_faqs((SELECT first_id FROM fixture), ARRAY[(SELECT faq_a_id FROM faq_state)])$$,
 'P0001','FAQ order changed','reject stale reorder list'
);

-- Delete single FAQ with current timestamp removes only that FAQ and compacts sort_order
SELECT lives_ok(
 $$SELECT public.delete_faq_item(
     (SELECT first_id FROM fixture),
     (SELECT faq_b_id FROM faq_state),
     (SELECT updated_at FROM public.faqs WHERE id = (SELECT faq_b_id FROM faq_state))
   )$$,
 'delete single FAQ succeeds with fresh timestamp'
);
SELECT is(
 (SELECT array_agg(question ORDER BY sort_order, id) FROM public.faqs WHERE wedding_id = (SELECT first_id FROM fixture)),
 ARRAY['Reception dress code?', 'When?'],
 'remaining FAQs preserved in order after delete'
);
SELECT is(
 (SELECT array_agg(sort_order ORDER BY sort_order, id) FROM public.faqs WHERE wedding_id = (SELECT first_id FROM fixture)),
 ARRAY[0::smallint, 1::smallint],
 'sort_order compacted cleanly after delete'
);

SELECT * FROM finish();
ROLLBACK;
