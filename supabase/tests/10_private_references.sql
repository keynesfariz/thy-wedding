BEGIN;
SELECT no_plan();

INSERT INTO auth.users(id) VALUES ('ed000000-0000-4000-8000-000000000001');
INSERT INTO public.weddings(slug) VALUES ('private-ref-one'), ('private-ref-two');
INSERT INTO public.wedding_collaborators(user_id, wedding_id, role)
 SELECT 'ed000000-0000-4000-8000-000000000001', id, 'editor'
 FROM public.weddings WHERE slug='private-ref-one';
INSERT INTO public.designs(kind, name) VALUES ('studio', 'Private reference test');
INSERT INTO public.media_assets(wedding_id, category, bucket_id, storage_path, mime_type, size_bytes, status)
 SELECT id, 'ai_reference', 'design-references', id::text||'/private-test.png', 'image/png', 20, 'ready'
 FROM public.weddings WHERE slug IN ('private-ref-one', 'private-ref-two');
INSERT INTO public.media_assets(category, bucket_id, storage_path, mime_type, size_bytes, status)
 SELECT 'ai_reference', 'design-references', 'studio/'||id::text||'/private-test.png', 'image/png', 20, 'ready'
 FROM public.designs WHERE name='Private reference test';

SET LOCAL ROLE anon;
SELECT is((SELECT count(*) FROM public.media_assets WHERE storage_path LIKE '%/private-test.png'), 0::bigint, 'anonymous readers cannot see references');
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims='{"sub":"ed000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT is((SELECT count(*) FROM public.media_assets WHERE storage_path LIKE '%/private-test.png'), 0::bigint, 'outsiders cannot see Studio or Wedding references');
SET LOCAL request.jwt.claims='{"sub":"ed000000-0000-4000-8000-000000000001","role":"authenticated"}';
SELECT is((SELECT count(*) FROM public.media_assets WHERE storage_path LIKE '%/private-test.png'), 1::bigint, 'members see only their Wedding reference');
SET LOCAL request.jwt.claims='{"sub":"ed000000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{"is_saas_admin":true}}';
SELECT is((SELECT count(*) FROM public.media_assets WHERE storage_path LIKE '%/private-test.png'), 1::bigint, 'admins outside the Wedding see only the Studio reference');
SELECT throws_ok($$INSERT INTO public.media_assets(category, bucket_id, storage_path, mime_type, size_bytes, status)
 VALUES ('ai_reference','design-references','studio/unverified','image/png',20,'ready')$$,
 '42501', NULL, 'even admins cannot forge a verified reference');
WITH moved AS (UPDATE public.media_assets SET storage_path='private-test-edited/'||id::text
 WHERE storage_path LIKE '%/private-test.png' RETURNING id)
SELECT is((SELECT count(*) FROM moved), 0::bigint, 'admins cannot move references across scopes');
WITH removed AS (DELETE FROM public.media_assets WHERE storage_path LIKE '%/private-test.png' RETURNING id)
SELECT is((SELECT count(*) FROM removed), 0::bigint, 'deleting private assets requires the server');
INSERT INTO public.designs(kind,name) VALUES ('studio','Other private reference test');
RESET ROLE;
INSERT INTO public.media_assets(category,bucket_id,storage_path,mime_type,size_bytes,status)
 SELECT 'ai_reference','design-references','studio/'||id::text||'/pending-test.png','image/png',20,'pending'
 FROM public.designs WHERE name IN ('Private reference test','Other private reference test');
SET LOCAL ROLE authenticated;
DELETE FROM public.designs WHERE name='Private reference test';
SELECT is((SELECT count(*) FROM public.media_assets WHERE status='expired'
 AND storage_path LIKE 'studio/%' AND storage_path LIKE '%-test.png'), 2::bigint,
 'deleting a Studio Design releases both pending and ready references to the storage sweep');
SELECT is((SELECT count(*) FROM public.media_assets WHERE status='pending'
 AND storage_path LIKE 'studio/%/pending-test.png'), 1::bigint, 'other Studio Designs stay intact');
RESET ROLE;
SELECT throws_ok($$INSERT INTO public.media_assets(category,bucket_id,storage_path,mime_type,size_bytes)
  SELECT 'ai_reference','design-references',replace(storage_path,'private-test','racing-upload'),'image/png',20
  FROM public.media_assets WHERE storage_path LIKE 'studio/%/private-test.png'$$,
  '23503', NULL, 'a late reservation cannot strand an upload after a concurrent deletion');
SELECT * FROM finish();
ROLLBACK;
