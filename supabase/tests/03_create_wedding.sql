BEGIN;
SELECT no_plan();
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000034');
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000034';
SET LOCAL ROLE authenticated;
CREATE TEMP TABLE created AS SELECT * FROM public.create_wedding(
  'two-hearts','en','Asia/Jakarta',
  '[{"full_name":"Sam","nickname":"S","role_label":"Bride"},{"full_name":"Alex","nickname":"A","role_label":"Groom"}]',
  'Reception','2030-03-20 09:00','Garden','Sam',array['wishes']);
SELECT is((SELECT starter_credits_remaining FROM public.weddings JOIN created USING(slug)),5,'five starter credits');
SELECT ok((SELECT display_name='Sam' AND onboarding_completed_at IS NOT NULL FROM public.profiles WHERE id=auth.uid()),'profile complete');
SELECT is((SELECT role FROM public.wedding_collaborators JOIN created USING(wedding_id)), 'owner','caller owns wedding');
SELECT is((SELECT count(DISTINCT sort_order) FROM public.wedding_features JOIN created USING(wedding_id)),14::bigint,'ordered canonical features');
SELECT is((SELECT count(*) FROM public.wedding_features JOIN created USING(wedding_id) WHERE enabled AND billing_status='free'),8::bigint,'base enabled');
SELECT is((SELECT feature_key FROM public.wedding_features JOIN created USING(wedding_id) WHERE enabled AND billing_status='unpaid'),'wishes','only selected paid feature enabled');
SELECT ok((SELECT visibility='public' AND sort_order=0 AND start_at='2030-03-20 02:00Z' FROM public.occasions o JOIN public.weddings w ON w.primary_countdown_occasion_id=o.id WHERE w.slug='two-hearts'),'primary countdown in local timezone');
SELECT is((SELECT delta FROM public.ai_credit_transactions JOIN created USING(wedding_id) WHERE reason='wedding_starter_grant'),5,'starter grant');
SELECT is((SELECT source FROM public.design_versions v JOIN public.designs d ON d.current_version_id=v.id WHERE version_number=1),'starter','current starter v1');
CREATE FUNCTION pg_temp.create_again(s text, source_id uuid DEFAULT NULL) RETURNS void LANGUAGE sql AS $$
 SELECT public.create_wedding(s,'en','UTC',partners,'Reception','2030-01-01','Garden','Changed','{}',source_id)
 FROM public.weddings WHERE slug='two-hearts';
$$;
SELECT throws_ok($$SELECT pg_temp.create_again('two-hearts')$$,'23505',NULL,'duplicate rejected');
SELECT throws_ok($$SELECT pg_temp.create_again('Bad')$$,'23514',NULL,'invalid slug rejected');
SELECT is((SELECT display_name FROM public.profiles WHERE id=auth.uid()),'Sam','profile rolls back on failure');
RESET ROLE;
INSERT INTO public.designs(id,name,kind,studio_published) VALUES ('00000000-0000-0000-0000-000000000035','Garden','studio',true);
INSERT INTO public.design_versions(design_id,version_number,source,tokens_json,google_fonts_json,sanitized_css,raw_css,prompt_summary,sanitizer_version)
VALUES ('00000000-0000-0000-0000-000000000035',1,'studio_seed','{"ink":"red"}','["Lora","Unknown"]','body{}','private','private','1');
UPDATE public.designs d SET current_version_id=v.id, studio_published_version_id=v.id FROM public.design_versions v WHERE v.design_id=d.id AND d.kind='studio';
SET LOCAL ROLE authenticated;
SELECT pg_temp.create_again('remixed','00000000-0000-0000-0000-000000000035');
SELECT ok((SELECT v.raw_css IS NULL AND v.prompt_summary IS NULL AND v.tokens_json='{"ink":"red"}'
  AND v.sanitized_css='body{}' AND v.google_fonts_json='["Lora"]' AND d.parent_design_id=d.root_design_id
  AND v.version_number=1 AND w.starter_credits_remaining=5
  FROM public.design_versions v JOIN public.designs d ON d.current_version_id=v.id
  JOIN public.weddings w ON w.id=d.wedding_id WHERE v.source='remix'),'safe free remix');
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT public.create_wedding('anon','en','UTC','[]','Reception','2030-01-01','Garden')$$,'42501',NULL,'anonymous denied');
SELECT * FROM finish();
ROLLBACK;
