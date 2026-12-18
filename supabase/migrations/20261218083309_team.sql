SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.accept_wedding_invite (
  p_raw_token text
)
  RETURNS uuid
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  invitation public.wedding_invites;
BEGIN
  SELECT * INTO invitation FROM public.wedding_invites
    WHERE token_hash = encode(sha256(convert_to(p_raw_token,'UTF8')), 'hex')
    FOR UPDATE;
  IF NOT FOUND OR invitation.accepted_at IS NOT NULL OR invitation.revoked_at IS NOT NULL
     OR invitation.expires_at <= now() OR auth.uid() IS NULL
     OR invitation.email IS DISTINCT FROM lower(auth.jwt()->>'email') THEN
    RAISE EXCEPTION 'Invite unavailable';
  END IF;
  INSERT INTO public.wedding_collaborators(wedding_id,user_id,role)
    VALUES(invitation.wedding_id,auth.uid(),'editor')
    ON CONFLICT (wedding_id,user_id) DO NOTHING;
  UPDATE public.wedding_invites SET accepted_at=now() WHERE id=invitation.id;
  UPDATE public.profiles SET onboarding_completed_at=coalesce(onboarding_completed_at,now())
    WHERE id=auth.uid();
  RETURN invitation.wedding_id;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."accept_wedding_invite"(text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.transfer_wedding_ownership (
  p_wedding_id   uuid,
  p_new_owner_id uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  PERFORM id FROM public.wedding_collaborators
    WHERE wedding_id=p_wedding_id ORDER BY id FOR UPDATE;
  IF NOT private.is_wedding_owner(p_wedding_id) OR NOT EXISTS (
    SELECT FROM public.wedding_collaborators
    WHERE wedding_id=p_wedding_id AND user_id=p_new_owner_id AND role='editor'
  ) THEN
    RAISE EXCEPTION 'Owner and existing editor required' USING ERRCODE='42501';
  END IF;
  UPDATE public.wedding_collaborators SET role='editor'
    WHERE wedding_id=p_wedding_id AND user_id=auth.uid();
  UPDATE public.wedding_collaborators SET role='owner'
    WHERE wedding_id=p_wedding_id AND user_id=p_new_owner_id;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."transfer_wedding_ownership"(uuid, uuid) FROM PUBLIC, "anon", "service_role";

GRANT EXECUTE ON FUNCTION "public"."accept_wedding_invite"(text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."accept_wedding_invite"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."accept_wedding_invite"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."transfer_wedding_ownership"(uuid, uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."transfer_wedding_ownership"(uuid, uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."transfer_wedding_ownership"(uuid, uuid) TO "postgres";
