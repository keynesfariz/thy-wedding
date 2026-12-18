BEGIN;
SELECT no_plan();
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
INSERT INTO public.weddings(id,slug) VALUES ('00000000-0000-0000-0000-000000000036','team-test');
INSERT INTO public.wedding_collaborators(wedding_id,user_id,role)
SELECT id,'00000000-0000-0000-0000-000000000001','owner' FROM public.weddings WHERE slug='team-test';
INSERT INTO public.wedding_invites(wedding_id,email,token_hash)
SELECT id,'editor@example.com',encode(sha256(convert_to(token,'UTF8')),'hex')
FROM public.weddings CROSS JOIN unnest(array['valid','expired','revoked']) token WHERE slug='team-test';
UPDATE public.wedding_invites SET expires_at=now() WHERE token_hash=encode(sha256('expired'),'hex');
UPDATE public.wedding_invites SET revoked_at=now() WHERE token_hash=encode(sha256('revoked'),'hex');
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000002","email":"other@example.com"}';
SELECT throws_ok($$SELECT public.accept_wedding_invite('valid')$$,'P0001',NULL,'email mismatch');
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000002","email":"Editor@example.com"}';
SELECT throws_ok(format('SELECT public.accept_wedding_invite(%L)',token),'P0001',NULL,token)
FROM unnest(array['expired','revoked',encode(sha256('valid'),'hex')]) token;
SELECT is(public.accept_wedding_invite('valid'),'00000000-0000-0000-0000-000000000036'::uuid,'case insensitive acceptance');
SELECT throws_ok($$SELECT public.accept_wedding_invite('valid')$$,'P0001',NULL,'single use');
SELECT ok((SELECT onboarding_completed_at IS NOT NULL FROM public.profiles WHERE id=auth.uid()),'onboarded');
CREATE FUNCTION pg_temp.transfer(target uuid) RETURNS void LANGUAGE sql AS $$
 SELECT public.transfer_wedding_ownership('00000000-0000-0000-0000-000000000036',target);
$$;
SELECT throws_ok($$SELECT pg_temp.transfer(auth.uid())$$,'42501',NULL,'editor denied');
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000001"}';
SELECT throws_ok($$SELECT pg_temp.transfer(auth.uid())$$,'42501',NULL,'self denied');
SELECT throws_ok($$SELECT pg_temp.transfer(gen_random_uuid())$$,'42501',NULL,'outsider denied');
SELECT pg_temp.transfer('00000000-0000-0000-0000-000000000002');
SELECT is(array_agg(role ORDER BY user_id),array['editor','owner'],'roles swapped')
FROM public.wedding_collaborators WHERE wedding_id='00000000-0000-0000-0000-000000000036';
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT public.accept_wedding_invite('valid')$$,'42501',NULL,'anon cannot accept');
SELECT throws_ok($$SELECT public.transfer_wedding_ownership(NULL,NULL)$$,'42501',NULL,'anon cannot transfer');
SELECT * FROM finish();
ROLLBACK;
