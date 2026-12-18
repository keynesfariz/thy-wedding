BEGIN;
SELECT no_plan();
SELECT is(count(*)::int,4,'only server-mediated media mutations')
FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN
 ('expire_stale_pending_media','reserve_media_upload','confirm_media_upload','delete_media_asset')
 AND prosecdef AND proconfig @> ARRAY['search_path=""']
 AND NOT has_function_privilege('anon',oid,'execute')
 AND NOT has_function_privilege('authenticated',oid,'execute')
 AND has_function_privilege('service_role',oid,'execute');
INSERT INTO public.weddings(slug) VALUES ('media-test');
SET LOCAL ROLE service_role;
CREATE TEMP TABLE reservation AS SELECT r.* FROM public.weddings w,
 public.reserve_media_upload(w.id,'page_banner','image/png',10,w.id||'/page_banner/test.png') r
 WHERE slug='media-test';
SELECT is((SELECT used_bytes FROM reservation),10::bigint,'reserve page banner');
SELECT is((SELECT c.used_bytes FROM reservation r, public.confirm_media_upload(r.asset_id,15,'image/webp') c),15::bigint,'replace reserved bytes');
SELECT throws_ok($$SELECT public.confirm_media_upload(asset_id,15,'image/webp') FROM reservation$$,'P0001',NULL,'single use');
SELECT is((SELECT d.used_bytes FROM reservation r, public.delete_media_asset(r.asset_id) d),0::bigint,'release quota');
SELECT * FROM finish();
ROLLBACK;
