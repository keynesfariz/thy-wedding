BEGIN;
SELECT no_plan();
INSERT INTO auth.users(id,raw_app_meta_data) VALUES
('00000000-0000-0000-0000-000000000053','{}'),
('00000000-0000-0000-0000-000000000054','{}'),
('00000000-0000-0000-0000-000000000055','{"is_saas_admin":true}');
INSERT INTO public.weddings(id,slug,starter_credits_remaining)
VALUES ('10000000-0000-0000-0000-000000000053','credits',1);
UPDATE public.profiles SET wallet_credits_balance=1 WHERE id IN
('00000000-0000-0000-0000-000000000053','00000000-0000-0000-0000-000000000054');
INSERT INTO public.wedding_collaborators(wedding_id,user_id,role) VALUES
('10000000-0000-0000-0000-000000000053','00000000-0000-0000-0000-000000000053','owner'),
('10000000-0000-0000-0000-000000000053','00000000-0000-0000-0000-000000000054','editor');
INSERT INTO public.designs(id,name,kind,wedding_id) VALUES
('20000000-0000-0000-0000-000000000053','Draft','community','10000000-0000-0000-0000-000000000053'),
('20000000-0000-0000-0000-000000000054','Studio','studio',NULL);

CREATE FUNCTION pg_temp.reserve() RETURNS uuid LANGUAGE sql AS $$
  SELECT run_id FROM public.reserve_generation_credit('20000000-0000-0000-0000-000000000053','00000000-0000-0000-0000-000000000054')
$$;
SET LOCAL ROLE service_role;
CREATE TEMP TABLE starter AS SELECT pg_temp.reserve() id;
SELECT is((SELECT starter_credits_remaining FROM public.weddings WHERE slug='credits'),0,'starter debited first');
SELECT throws_ok('SELECT pg_temp.reserve()','23505',NULL,'Design locked');
SELECT throws_ok($$DELETE FROM public.weddings WHERE slug='credits'$$,'23503',NULL,'protect running debits on cascade');
SELECT public.refund_generation_credit(id,'invalid_contrast','{"stage":"stylist","violations":[{"selector":".tw-input"}]}'::jsonb) FROM starter;
SELECT public.refund_generation_credit(id,'other','{"stage":"director"}'::jsonb) FROM starter;
SELECT is((SELECT starter_credits_remaining FROM public.weddings WHERE slug='credits'),1,'starter refunded exactly once');
SELECT is((SELECT error_code FROM public.generation_runs JOIN starter USING(id)),'invalid_contrast','first failure preserved');
SELECT is((SELECT error_detail FROM public.generation_runs JOIN starter USING(id)),'{"stage":"stylist","violations":[{"selector":".tw-input"}]}'::jsonb,'first error_detail preserved');
CREATE TEMP TABLE paid AS SELECT pg_temp.reserve() id;
SELECT public.complete_generation(id,'{"summary":"Design","tokens_json":{},"google_fonts_json":[],"sanitized_css":"safe","raw_css":"raw","sanitizer_version":"test"}') FROM paid;
SELECT throws_ok($$SELECT public.refund_generation_credit(id,'late') FROM paid$$,'23514',NULL,'cannot refund successful generation');
SELECT throws_ok($$SELECT public.reserve_generation_credit('20000000-0000-0000-0000-000000000053','00000000-0000-0000-0000-000000000054',NULL,id) FROM paid$$,'23505',NULL,'a completed request ID cannot be spent again');
CREATE TEMP TABLE wallet AS SELECT pg_temp.reserve() id;
SELECT throws_ok($$SELECT public.save_manual_version(id,'00000000-0000-0000-0000-000000000054',current_version_id,'{"tokens":{},"googleFonts":[],"sanitizedCss":"test","sanitizerVersion":"test"}') FROM public.designs WHERE name='Draft'$$,'23505','generation_in_progress','blocks concurrent manual saves');
SELECT is((SELECT wallet_credits_balance FROM public.profiles WHERE id='00000000-0000-0000-0000-000000000054'),0,'Collaborator spends own wallet');
SELECT is((SELECT wallet_credits_balance FROM public.profiles WHERE id='00000000-0000-0000-0000-000000000053'),1,'Owner wallet untouched');
UPDATE public.generation_runs SET started_at=now()-interval '3 minutes' WHERE id IN (SELECT id FROM wallet);
SELECT is(public.reclaim_stale_generation_runs('20000000-0000-0000-0000-000000000053'),0,'exactly 3 minutes is not stale');
UPDATE public.generation_runs SET started_at=started_at-interval '1 second' WHERE id IN (SELECT id FROM wallet);
SELECT is(public.reclaim_stale_generation_runs('20000000-0000-0000-0000-000000000053'),1,'reclaimed stale run');
SELECT is((SELECT error_code FROM public.generation_runs JOIN wallet USING(id)),'stale_timeout','stale failure');
SELECT is((SELECT error_detail FROM public.generation_runs JOIN wallet USING(id)),NULL::jsonb,'two-arg stale refund leaves error_detail null');
SELECT is((SELECT wallet_credits_balance FROM public.profiles WHERE id='00000000-0000-0000-0000-000000000054'),1,'Collaborator wallet restored');
SELECT throws_ok($$SELECT public.complete_generation(id,'{}') FROM wallet$$,'P0002',NULL,'late success rejected');
SELECT throws_ok($$SELECT public.reserve_generation_credit('20000000-0000-0000-0000-000000000054','00000000-0000-0000-0000-000000000054')$$,'42501',NULL,'Studio requires Admin');
SELECT throws_ok($$SELECT public.reserve_generation_credit('20000000-0000-0000-0000-000000000053','00000000-0000-0000-0000-000000000055')$$,'42501',NULL,'Admin still needs membership');
SELECT throws_ok($$SELECT public.reserve_generation_credit('20000000-0000-0000-0000-000000000054','00000000-0000-0000-0000-000000000055',current_version_id) FROM public.designs WHERE name='Draft'$$,'22023',NULL,'foreign parent rejected');
CREATE TEMP TABLE studio AS SELECT run_id AS id FROM public.reserve_generation_credit('20000000-0000-0000-0000-000000000054','00000000-0000-0000-0000-000000000055');
SELECT is((SELECT credit_source FROM public.generation_runs JOIN studio USING(id)),'admin_bypass','Studio bypass');
SELECT public.refund_generation_credit(id,'test') FROM studio;
SELECT is((SELECT error_detail FROM public.generation_runs JOIN studio USING(id)),NULL::jsonb,'two-arg refund defaults error_detail to null');
SELECT throws_ok($$UPDATE public.generation_runs SET error_detail='[]'::jsonb WHERE id IN (SELECT id FROM studio)$$,'23514',NULL,'error_detail must be a json object');
SELECT is_empty($$SELECT 1 FROM public.ai_credit_transactions WHERE generation_run_id IN (SELECT id FROM studio)$$,'no debit or refund for Studio');
UPDATE public.profiles SET wallet_credits_balance=0 WHERE id='00000000-0000-0000-0000-000000000054';
SELECT throws_ok('SELECT pg_temp.reserve()','P0001','insufficient_credits','no borrowing');
SELECT is_empty($$SELECT 1 FROM public.generation_runs WHERE status='running' AND design_id='20000000-0000-0000-0000-000000000053'$$,'failed reservation rolled back');
INSERT INTO public.design_versions(design_id,source,tokens_json,sanitized_css,sanitizer_version)
SELECT '20000000-0000-0000-0000-000000000053','manual','{}','safe','test' FROM generate_series(2,50);
SELECT throws_ok('SELECT pg_temp.reserve()','23514','version_limit_reached','cap checked before debit');
RESET ROLE;
SELECT ok(has_function_privilege('service_role',f,'EXECUTE') AND NOT has_function_privilege('anon',f,'EXECUTE')
  AND NOT has_function_privilege('authenticated',f,'EXECUTE'),f || ' is service only')
FROM unnest(ARRAY['public.reserve_generation_credit(uuid,uuid,uuid,uuid)','public.refund_generation_credit(uuid,text,jsonb)',
'public.reclaim_stale_generation_runs(uuid)','public.complete_generation(uuid,jsonb)']) f;
SELECT * FROM finish();
ROLLBACK;
