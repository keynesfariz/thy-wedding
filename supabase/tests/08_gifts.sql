BEGIN;
SELECT no_plan();

SELECT ok(
  NOT has_function_privilege('anon', 'public.save_gift_collection_item(uuid,text,uuid,jsonb,jsonb)', 'execute'),
  'anon cannot execute save_gift_collection_item'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.save_gift_field(uuid,text,jsonb,jsonb)', 'execute'),
  'anon cannot execute save_gift_field'
);

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'gifts-editor@example.com', '{}');
INSERT INTO public.weddings(slug) VALUES ('gifts-one'), ('gifts-other');
INSERT INTO public.wedding_collaborators(wedding_id, user_id, role)
  SELECT id, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'editor'
  FROM public.weddings WHERE slug = 'gifts-one';

INSERT INTO public.media_assets(wedding_id, bucket_id, category, storage_path, mime_type, size_bytes, status)
  SELECT id, 'wedding-media', 'qris', id::text || '/qris.png', 'image/png', 1024, 'ready'
  FROM public.weddings WHERE slug = 'gifts-one';
INSERT INTO public.media_assets(wedding_id, bucket_id, category, storage_path, mime_type, size_bytes, status)
  SELECT id, 'wedding-media', 'wishlist', id::text || '/other.png', 'image/png', 1024, 'ready'
  FROM public.weddings WHERE slug = 'gifts-other';

CREATE TEMP TABLE gift_fixture AS
  SELECT
    (SELECT id FROM public.weddings WHERE slug = 'gifts-one') AS first_id,
    (SELECT id FROM public.weddings WHERE slug = 'gifts-other') AS other_id,
    (SELECT id FROM public.media_assets WHERE storage_path LIKE '%/qris.png') AS qris_id,
    (SELECT id FROM public.media_assets WHERE storage_path LIKE '%/other.png') AS other_media_id,
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'::uuid AS acct1_id,
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc2'::uuid AS acct2_id,
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd1'::uuid AS item1_id;
GRANT SELECT ON gift_fixture TO authenticated;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1","role":"authenticated"}';

SELECT throws_ok(
  $$SELECT public.save_gift_collection_item(other_id, 'accounts', acct1_id, NULL, jsonb_build_object('id', acct1_id, 'provider', 'BCA', 'account_holder', 'A', 'account_number', '1')) FROM gift_fixture$$,
  'P0001',
  'Wedding unavailable',
  'reject non-member account write'
);

SELECT throws_ok(
  $$SELECT public.save_gift_field(other_id, 'shipping_address', NULL, '{"recipient_name":"A","phone":"1","address":"B"}'::jsonb) FROM gift_fixture$$,
  'P0001',
  'Wedding unavailable',
  'reject non-member shipping write'
);

SELECT lives_ok(
  $$SELECT public.save_gift_collection_item(first_id, 'accounts', acct1_id, NULL, jsonb_build_object('id', acct1_id, 'provider', 'BCA', 'account_holder', 'Rina', 'account_number', '111')) FROM gift_fixture$$,
  'create first account'
);

SELECT lives_ok(
  $$SELECT public.save_gift_collection_item(first_id, 'accounts', acct2_id, NULL, jsonb_build_object('id', acct2_id, 'provider', 'Mandiri', 'account_holder', 'Dimas', 'account_number', '222')) FROM gift_fixture$$,
  'create second sibling account'
);

SELECT lives_ok(
  $$SELECT public.save_gift_field(first_id, 'shipping_address', NULL, '{"recipient_name":"Rina","phone":"0812","address":"Jl. Mawar"}'::jsonb) FROM gift_fixture$$,
  'save shipping address independently'
);

SELECT lives_ok(
  $$SELECT public.save_gift_field(first_id, 'qris_media_id', NULL, to_jsonb(qris_id::text)) FROM gift_fixture$$,
  'save QRIS media independently'
);

SELECT throws_ok(
  $$SELECT public.save_gift_collection_item(first_id, 'wishlist_items', item1_id, NULL, jsonb_build_object('id', item1_id, 'category', 'Kitchen', 'item_name', 'Pot', 'url', 'https://shop.test/pot', 'photo_media_id', other_media_id)) FROM gift_fixture$$,
  'P0001',
  'Incompatible wedding media',
  'reject cross-wedding wishlist photo'
);

SELECT lives_ok(
  $$SELECT public.save_gift_collection_item(first_id, 'wishlist_items', item1_id, NULL, jsonb_build_object('id', item1_id, 'category', 'Kitchen', 'item_name', 'Pot', 'url', 'https://shop.test/pot')) FROM gift_fixture$$,
  'create wishlist item without touching accounts, shipping or QRIS'
);

-- Update account 1 and confirm sibling account 2, shipping, QRIS and wishlist remain intact
SELECT lives_ok(
  $$SELECT public.save_gift_collection_item(first_id, 'accounts', acct1_id, jsonb_build_object('id', acct1_id, 'provider', 'BCA', 'account_holder', 'Rina', 'account_number', '111'), jsonb_build_object('id', acct1_id, 'provider', 'BCA', 'account_holder', 'Rina S', 'account_number', '111-9')) FROM gift_fixture$$,
  'update single account'
);

-- Stale update on account 1 using old snapshot must fail
SELECT throws_ok(
  $$SELECT public.save_gift_collection_item(first_id, 'accounts', acct1_id, jsonb_build_object('id', acct1_id, 'provider', 'BCA', 'account_holder', 'Rina', 'account_number', '111'), jsonb_build_object('id', acct1_id, 'provider', 'BCA', 'account_holder', 'Stale', 'account_number', '000')) FROM gift_fixture$$,
  'P0001',
  'Gift item changed',
  'reject stale update on account 1'
);

-- Stale shipping update must fail
SELECT throws_ok(
  $$SELECT public.save_gift_field(first_id, 'shipping_address', NULL, '{"recipient_name":"Stale","phone":"0","address":"X"}'::jsonb) FROM gift_fixture$$,
  'P0001',
  'Gift settings changed',
  'reject stale shipping address update'
);

-- Delete account 2 with matching expected snapshot
SELECT lives_ok(
  $$SELECT public.save_gift_collection_item(first_id, 'accounts', acct2_id, jsonb_build_object('id', acct2_id, 'provider', 'Mandiri', 'account_holder', 'Dimas', 'account_number', '222'), NULL) FROM gift_fixture$$,
  'remove single account'
);

SELECT is(
  (SELECT jsonb_array_length(gifts_config->'accounts') FROM public.weddings WHERE id = (SELECT first_id FROM gift_fixture)),
  1,
  'exactly one account remains after single-item removal'
);
SELECT is(
  (SELECT gifts_config#>>'{accounts,0,account_holder}' FROM public.weddings WHERE id = (SELECT first_id FROM gift_fixture)),
  'Rina S',
  'updated account 1 preserved'
);
SELECT is(
  (SELECT gifts_config#>>'{shipping_address,recipient_name}' FROM public.weddings WHERE id = (SELECT first_id FROM gift_fixture)),
  'Rina',
  'shipping address preserved across account and wishlist writes'
);
SELECT is(
  (SELECT gifts_config->>'qris_media_id' FROM public.weddings WHERE id = (SELECT first_id FROM gift_fixture)),
  (SELECT qris_id::text FROM gift_fixture),
  'QRIS media preserved across account and wishlist writes'
);
SELECT is(
  (SELECT gifts_config#>>'{wishlist_items,0,item_name}' FROM public.weddings WHERE id = (SELECT first_id FROM gift_fixture)),
  'Pot',
  'wishlist item preserved across account writes'
);

SELECT * FROM finish();
ROLLBACK;
