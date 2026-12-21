BEGIN;
SELECT no_plan();
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000052');
INSERT INTO public.weddings(id,slug) VALUES ('10000000-0000-0000-0000-000000000052','garden');
INSERT INTO public.wedding_collaborators(wedding_id,user_id,role)
VALUES ('10000000-0000-0000-0000-000000000052','00000000-0000-0000-0000-000000000052','editor');
INSERT INTO public.designs(id,name,kind,wedding_id)
VALUES ('20000000-0000-0000-0000-000000000052','Garden','community','10000000-0000-0000-0000-000000000052');
CREATE FUNCTION pg_temp.append_version(n integer) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.design_versions(design_id,version_number,source,tokens_json,sanitized_css,sanitizer_version)
  VALUES ('20000000-0000-0000-0000-000000000052',n,'manual','{}','body{}','test');
$$;
SELECT pg_temp.append_version(1);
SELECT throws_ok($$SELECT pg_temp.append_version(3)$$,'23514',NULL,'cannot skip a version');
SELECT throws_ok($$SELECT pg_temp.append_version(1)$$,'23514',NULL,'cannot repeat a version');
SELECT pg_temp.append_version(NULL) FROM generate_series(2,50);
SELECT is((SELECT max(version_number) FROM public.design_versions WHERE design_id='20000000-0000-0000-0000-000000000052'),50,'automatic numbering up to 50');
SELECT throws_ok($$SELECT pg_temp.append_version(NULL)$$,'23514','Design version limit of 50 reached','cannot append v51');
SELECT throws_ok($$UPDATE public.design_versions SET summary='Edited' WHERE design_id='20000000-0000-0000-0000-000000000052'$$,'42501',NULL,'immutable even for privileged writers');
SELECT throws_ok($$DELETE FROM public.design_versions WHERE design_id='20000000-0000-0000-0000-000000000052'$$,'42501',NULL,'cannot delete a version directly');

UPDATE public.weddings SET published_design_version_id=(
  SELECT id FROM public.design_versions WHERE design_id='20000000-0000-0000-0000-000000000052' AND version_number=2
) WHERE slug='garden';
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000052';
SET LOCAL ROLE authenticated;
SELECT throws_ok($$DELETE FROM public.designs WHERE id='20000000-0000-0000-0000-000000000052'$$,'23503',NULL,'a published version keeps its Design even when newer versions exist');
RESET ROLE;
CREATE FUNCTION pg_temp.start_design(actor uuid) RETURNS uuid LANGUAGE sql AS $$
  SELECT public.create_starter_design('10000000-0000-0000-0000-000000000052',actor,'{}','[]','.raw{}','.safe{}','test')
$$;
SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT pg_temp.start_design(auth.uid())$$,'42501',NULL,'cannot bypass server sanitizer');
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT pg_temp.start_design(NULL)$$,'42501',NULL,'anonymous cannot bypass server sanitizer');
SET LOCAL ROLE service_role;
SELECT throws_ok($$SELECT pg_temp.start_design('00000000-0000-0000-0000-000000000999')$$,'42501',NULL,'actor must be a Collaborator');
CREATE TEMP TABLE starter AS SELECT pg_temp.start_design(auth.uid()) AS id;
SELECT ok((SELECT v.source='starter' AND v.version_number=1 AND v.created_by=auth.uid()
    AND v.sanitized_css='.safe{}' AND v.raw_css='.raw{}' AND w.starter_credits_remaining=5
  FROM public.designs d JOIN starter USING(id) JOIN public.weddings w ON d.wedding_id=w.id
  JOIN public.design_versions v ON v.id=d.current_version_id AND v.design_id=d.id),'Collaborator creates free starter and working version');
SELECT pg_temp.start_design(auth.uid()) FROM generate_series(3,10);
SELECT throws_ok($$SELECT pg_temp.start_design(auth.uid())$$,'23514','Wedding design limit of 10 reached','cannot create an eleventh Design');
SELECT lives_ok($$INSERT INTO public.designs(name,kind) SELECT 'Studio','studio' FROM generate_series(1,11)$$,'Studio Designs exempt');
RESET ROLE;
UPDATE public.weddings SET published_design_version_id=NULL WHERE slug='garden';
DELETE FROM public.designs WHERE id='20000000-0000-0000-0000-000000000052';
SELECT is_empty($$SELECT 1 FROM public.design_versions WHERE design_id='20000000-0000-0000-0000-000000000052'$$,'draft deletion cascades');
SELECT * FROM finish();
ROLLBACK;
