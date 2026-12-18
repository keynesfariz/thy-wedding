BEGIN;
SELECT no_plan();
SELECT ok(NOT has_function_privilege('anon','public.wedding_media_usage(uuid)','execute')
  AND NOT has_function_privilege('authenticated','public.wedding_media_usage(uuid)','execute')
  AND has_function_privilege('service_role','public.wedding_media_usage(uuid)','execute'),
  'usage inspection is server-only');
INSERT INTO public.weddings(slug) VALUES ('library-test'),('library-other');
INSERT INTO public.media_assets(wedding_id,category,bucket_id,storage_path,mime_type,size_bytes,status)
SELECT id, category, bucket, slug||'/'||category, mime, 100, state
FROM public.weddings CROSS JOIN (VALUES
 ('gallery','wedding-media','image/png','ready'),
 ('logo','wedding-media','image/svg+xml','ready'),
 ('partner','wedding-media','image/jpeg','pending'),
 ('ai_reference','design-references','image/png','ready')
) t(category,bucket,mime,state) WHERE slug='library-test';
CREATE TEMP TABLE photo AS SELECT id, wedding_id AS w FROM public.media_assets WHERE storage_path='library-test/gallery';
UPDATE public.weddings SET hero_media_id=p.id,og_image_media_id=p.id,
 gallery_items=jsonb_build_array(jsonb_build_object('media_id',p.id)),
 partners=jsonb_build_array(jsonb_build_object('photo_media_id',p.id,'nickname','Sam')),
 logo_media_id=p.id,
 entourage=jsonb_build_array(jsonb_build_object('photo_media_id',p.id)),
 love_story_items=jsonb_build_array(jsonb_build_object('photo_media_id',p.id)),
 gifts_config=jsonb_build_object('qris_media_id',p.id,'wishlist_items',
   jsonb_build_array(jsonb_build_object('photo_media_id',p.id))),
 default_dress_code=jsonb_build_object('women',jsonb_build_object('photo_media_ids',jsonb_build_array(p.id)))
 FROM photo p WHERE weddings.id=p.w;
INSERT INTO public.wedding_features(wedding_id,feature_key,is_paid_feature,banner_media_id) SELECT w,'faq',false,id FROM photo;
INSERT INTO public.occasions(wedding_id,title,start_at,dress_code)
 SELECT w,'Dinner',now(),jsonb_build_object('men',jsonb_build_object('photo_media_ids',jsonb_build_array(id))) FROM photo;
SELECT is((SELECT private.media_usage(w) FROM photo),400::bigint,'twelve uses do not increase storage');
SELECT throws_ok($$UPDATE public.weddings SET hero_media_id=(SELECT id FROM photo) WHERE slug='library-other'$$,
 'P0001','Incompatible wedding media','cross-wedding reuse denied');
SELECT throws_ok($$UPDATE public.weddings SET hero_media_id=(SELECT id FROM public.media_assets WHERE storage_path='library-test/logo') WHERE slug='library-test'$$,
 'P0001','Incompatible wedding media','SVG only for logos');
SELECT throws_ok($$UPDATE public.weddings SET og_image_media_id=(SELECT id FROM public.media_assets WHERE storage_path='library-test/partner') WHERE slug='library-test'$$,
 'P0001','Incompatible wedding media','pending image denied');
SELECT throws_ok($$UPDATE public.weddings SET entourage=jsonb_build_array(jsonb_build_object('photo_media_id',(SELECT id FROM public.media_assets WHERE storage_path='library-test/ai_reference'))) WHERE slug='library-test'$$,
 'P0001','Incompatible wedding media','private reference denied');
SELECT is((SELECT jsonb_array_length(public.wedding_media_usage(w)->(id::text)) FROM photo),12,'all direct and nested uses visible');
SELECT throws_ok($$SELECT public.delete_media_asset(id) FROM photo$$,'P0001','Media usage changed','shared delete requires confirmation');
CREATE TEMP TABLE seen AS SELECT id, ARRAY(SELECT jsonb_array_elements_text(public.wedding_media_usage(w)->(id::text))) AS uses FROM photo;
UPDATE public.weddings SET gifts_config='{}' WHERE slug='library-test';
SELECT throws_ok($$SELECT public.delete_media_asset(id,uses) FROM seen$$,'P0001','Media usage changed','stale confirmation refused');
SELECT is((SELECT d.used_bytes FROM photo p,public.delete_media_asset(p.id,ARRAY(SELECT jsonb_array_elements_text(public.wedding_media_usage(w)->(p.id::text)))) d),300::bigint,'confirmed deletion releases one asset');
SELECT is((SELECT public.wedding_media_usage(w) FROM photo),'{}'::jsonb,'all references scrubbed');
SELECT is((SELECT partners->0->>'nickname' FROM public.weddings WHERE slug='library-test'),'Sam','preserve unrelated data');
SELECT * FROM finish();
ROLLBACK;
