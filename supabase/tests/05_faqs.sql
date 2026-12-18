BEGIN;
SELECT no_plan();
SELECT ok(NOT has_function_privilege('anon','public.save_faqs(uuid,jsonb,jsonb)','execute'),'no anonymous FAQ writes');
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','faq@example.com','{}');
INSERT INTO public.weddings(slug) VALUES ('faq-one'),('faq-two'),('faq-other');
INSERT INTO public.wedding_collaborators(wedding_id,user_id,role)
 SELECT id,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','editor'
 FROM public.weddings WHERE slug IN ('faq-one','faq-two');
INSERT INTO public.occasions(wedding_id,title,start_at,until_finish)
 SELECT id,'Dinner',now(),true FROM public.weddings WHERE slug='faq-two';
CREATE TEMP TABLE fixture AS
 SELECT (SELECT id FROM public.weddings WHERE slug='faq-one') AS first_id,
 (SELECT id FROM public.weddings WHERE slug='faq-other') AS other_id,
 (SELECT o.id FROM public.occasions o JOIN public.weddings w ON w.id=o.wedding_id WHERE w.slug='faq-two') AS dinner,
 jsonb_build_object('id',gen_random_uuid(),'question','When?','answer','Noon') AS row;
GRANT SELECT ON fixture TO authenticated;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1","role":"authenticated"}';
SELECT throws_ok($$SELECT public.save_faqs(other_id,'[]','[]') FROM fixture$$,
 'P0001','Wedding unavailable','reject non-member');
SELECT throws_ok($$SELECT public.save_faqs(first_id,'[]',jsonb_build_array(row,row || jsonb_build_object('id',gen_random_uuid(),'occasion_id',dinner))) FROM fixture$$,
 'P0001','Invalid FAQ or audience','reject cross-wedding occasion even for shared editor');
SELECT lives_ok($$SELECT public.save_faqs(first_id,'[]',jsonb_build_array(row)) FROM fixture$$,
 'failed batch left no partial changes');
SELECT throws_ok($$SELECT public.save_faqs(first_id,'[]','[]') FROM fixture$$,
 'P0001','FAQ changed','reject stale delete');
SELECT is((SELECT answer FROM public.faqs WHERE wedding_id=(SELECT first_id FROM fixture)),'Noon','answer remains');
SELECT * FROM finish();
ROLLBACK;
