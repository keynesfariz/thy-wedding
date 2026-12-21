-- Only the server supplies CSS after running the shared sanitizer.
CREATE OR REPLACE FUNCTION public.create_starter_design(
  p_wedding_id uuid, p_actor_id uuid, p_tokens jsonb, p_fonts jsonb,
  p_raw_css text, p_sanitized_css text, p_sanitizer_version text
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  design uuid;
  version uuid;
BEGIN
  PERFORM 1 FROM public.wedding_collaborators
    WHERE wedding_id=p_wedding_id AND user_id=p_actor_id FOR KEY SHARE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  INSERT INTO public.designs(wedding_id,creator_id,kind,name)
    VALUES(p_wedding_id,p_actor_id,'community','Untitled Design') RETURNING id INTO design;
  INSERT INTO public.design_versions(design_id,version_number,source,created_by,
    tokens_json,google_fonts_json,raw_css,sanitized_css,sanitizer_version)
    VALUES(design,1,'starter',p_actor_id,p_tokens,p_fonts,p_raw_css,p_sanitized_css,p_sanitizer_version)
    RETURNING id INTO version;
  UPDATE public.designs SET current_version_id=version WHERE id=design;
  RETURN design;
END;
$$;

REVOKE ALL ON FUNCTION public.create_starter_design(uuid,uuid,jsonb,jsonb,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_starter_design(uuid,uuid,jsonb,jsonb,text,text,text) TO service_role;
