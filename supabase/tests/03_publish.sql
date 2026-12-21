BEGIN;
SELECT no_plan();
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000054'),('00000000-0000-0000-0000-000000000055');
INSERT INTO public.weddings(id,slug) VALUES ('10000000-0000-0000-0000-000000000054','studio-test');
INSERT INTO public.wedding_collaborators(wedding_id,user_id,role) VALUES
 ('10000000-0000-0000-0000-000000000054','00000000-0000-0000-0000-000000000054','owner'),
 ('10000000-0000-0000-0000-000000000054','00000000-0000-0000-0000-000000000055','editor');
INSERT INTO public.designs(id,kind,name,studio_price_idr) VALUES ('20000000-0000-0000-0000-000000000055','studio','Seed',5000);
INSERT INTO public.designs(id,wedding_id,kind,name,root_design_id) VALUES
 ('20000000-0000-0000-0000-000000000054','10000000-0000-0000-0000-000000000054','community','Remix','20000000-0000-0000-0000-000000000055');
INSERT INTO public.design_versions(id,design_id,version_number,source,tokens_json,sanitized_css,sanitizer_version) VALUES
 ('30000000-0000-0000-0000-000000000054','20000000-0000-0000-0000-000000000054',1,'remix','{}','','test'),
 ('30000000-0000-0000-0000-000000000055','20000000-0000-0000-0000-000000000055',1,'studio_seed','{}','','test');
CREATE FUNCTION pg_temp.publish() RETURNS void LANGUAGE sql AS $$
 SELECT public.publish_design_version('10000000-0000-0000-0000-000000000054','20000000-0000-0000-0000-000000000054',
  '30000000-0000-0000-0000-000000000054',auth.uid())
$$;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000055';
SET LOCAL ROLE authenticated;
SELECT throws_ok($$UPDATE public.weddings SET published_design_version_id='30000000-0000-0000-0000-000000000054' WHERE slug='studio-test'$$,'42501',NULL,'Collaborator cannot bypass publish action');
SELECT throws_ok($$UPDATE public.designs SET root_design_id=NULL WHERE name='Remix'$$,'42501',NULL,'Collaborator cannot remove paid Studio ancestry');
SELECT throws_ok($$UPDATE public.designs SET current_version_id='30000000-0000-0000-0000-000000000055' WHERE name='Remix'$$,'42501',NULL,'No cross-Design switching');
SELECT throws_ok($$SELECT pg_temp.publish()$$,'42501',NULL,'JWT cannot call publish');
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT pg_temp.publish()$$,'42501',NULL,'anon cannot call publish');
SET LOCAL ROLE service_role;
SELECT throws_ok($$SELECT pg_temp.publish()$$,'42501','Owner only','verify the actor under service_role');
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000054';
SELECT throws_ok($$SELECT pg_temp.publish()$$,'42501','Pay to Publish','requires a paid Wedding');
UPDATE public.weddings SET is_paid=true WHERE slug='studio-test';
SELECT throws_ok($$SELECT pg_temp.publish()$$,'42501','Unlock Studio Design','requires an entitlement');
INSERT INTO public.wedding_design_entitlements(wedding_id,studio_design_id,billing_status)
VALUES ('10000000-0000-0000-0000-000000000054','20000000-0000-0000-0000-000000000055','pending_verification');
SELECT throws_ok($$SELECT pg_temp.publish()$$,'42501','Unlock Studio Design','pending is still locked');
UPDATE public.wedding_design_entitlements SET billing_status='paid' WHERE wedding_id='10000000-0000-0000-0000-000000000054';
SELECT lives_ok($$SELECT pg_temp.publish()$$,'Owner can publish after unlocking the Studio Design');
SELECT ok((SELECT status='published' AND published_at IS NOT NULL AND published_design_version_id='30000000-0000-0000-0000-000000000054' FROM public.weddings WHERE slug='studio-test'),'published pointer and first publication time');
SELECT * FROM finish();
ROLLBACK;
