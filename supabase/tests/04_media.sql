BEGIN;
SELECT no_plan();
SELECT is(count(*)::int,4,'only server-mediated media mutations')
FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN
 ('expire_stale_pending_media','reserve_media_upload','confirm_media_upload','delete_media_asset')
 AND prosecdef AND proconfig @> ARRAY['search_path=""']
 AND NOT has_function_privilege('anon',oid,'execute')
 AND NOT has_function_privilege('authenticated',oid,'execute')
 AND has_function_privilege('service_role',oid,'execute');
SELECT ok(
  NOT has_function_privilege('anon','public.prune_expired_media(text[])','execute')
  AND NOT has_function_privilege('authenticated','public.prune_expired_media(text[])','execute')
  AND has_function_privilege('service_role','public.prune_expired_media(text[])','execute'),
  'only the service role can prune expired media');
INSERT INTO public.weddings(slug) VALUES ('media-test');
SET LOCAL ROLE service_role;
CREATE TEMP TABLE reservation AS SELECT r.* FROM public.weddings w,
 public.reserve_media_upload(w.id,'page_banner','image/png',10,w.id||'/page_banner/test.png') r
 WHERE slug='media-test';
SELECT is((SELECT used_bytes FROM reservation),10::bigint,'reserve page banner');
SELECT is((SELECT c.used_bytes FROM reservation r, public.confirm_media_upload(r.asset_id,15,'image/webp') c),15::bigint,'replace reserved bytes');
SELECT throws_ok($$SELECT public.confirm_media_upload(asset_id,15,'image/webp') FROM reservation$$,'P0001',NULL,'single use');
SELECT public.prune_expired_media(ARRAY(SELECT storage_path FROM public.media_assets WHERE id IN (SELECT asset_id FROM reservation)));
SELECT is((SELECT status FROM public.media_assets WHERE id IN (SELECT asset_id FROM reservation)),'ready','a reported removal cannot prune a ready asset');
SELECT is((SELECT d.used_bytes FROM reservation r, public.delete_media_asset(r.asset_id) d),0::bigint,'release quota');
SELECT public.prune_expired_media('{}');
SELECT is((SELECT status FROM public.media_assets WHERE id IN (SELECT asset_id FROM reservation)),'expired','keep recent missing uploads during the grace period');
CREATE TEMP TABLE logo_one AS SELECT r.* FROM public.weddings w,
 public.reserve_media_upload(w.id,'logo','image/svg+xml',20,w.id||'/logo/one.svg') r
 WHERE slug='media-test';
SELECT is((SELECT c.used_bytes FROM logo_one l, public.confirm_media_upload(l.asset_id,20,'image/svg+xml') c),20::bigint,'confirmed logo counts toward quota');
SELECT is((SELECT logo_media_id FROM public.weddings WHERE slug='media-test'),NULL::uuid,'confirm_media_upload does not assign logo_media_id');
UPDATE public.weddings SET logo_media_id=(SELECT asset_id FROM logo_one) WHERE slug='media-test';
CREATE TEMP TABLE logo_two AS SELECT r.* FROM public.weddings w,
 public.reserve_media_upload(w.id,'logo','image/png',30,w.id||'/logo/two.png') r
 WHERE slug='media-test';
SELECT is((SELECT c.used_bytes FROM logo_two l, public.confirm_media_upload(l.asset_id,30,'image/png') c),50::bigint,'second logo counts once immediately');
SELECT is((SELECT logo_media_id FROM public.weddings WHERE slug='media-test'),(SELECT asset_id FROM logo_one),'confirming a replacement logo keeps the existing active logo until editor save');
SELECT * FROM finish();
ROLLBACK;
