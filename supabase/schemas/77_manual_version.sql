-- The server supplies validated styling. Recheck access under lock and commit the
-- immutable snapshot and working pointer together, even on concurrent saves.
CREATE FUNCTION public.save_manual_version(
  p_design_id uuid, p_actor_id uuid, p_parent_id uuid, p_style jsonb
) RETURNS TABLE(saved uuid,replaced uuid,listed boolean) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  design public.designs;
  version uuid;
BEGIN
  SELECT * INTO STRICT design FROM public.designs WHERE id=p_design_id FOR UPDATE;
  IF design.kind='studio' THEN
    PERFORM 1 FROM auth.users WHERE id=p_actor_id AND raw_app_meta_data->'is_saas_admin'='true'::jsonb FOR SHARE;
  ELSE
    PERFORM 1 FROM public.wedding_collaborators
      WHERE wedding_id=design.wedding_id AND user_id=p_actor_id FOR KEY SHARE;
  END IF;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  IF EXISTS (SELECT 1 FROM public.generation_runs WHERE design_id=p_design_id AND status='running') THEN
    RAISE EXCEPTION 'generation_in_progress' USING ERRCODE='23505';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.design_versions WHERE id=p_parent_id AND design_id=p_design_id) THEN
    RAISE EXCEPTION 'invalid_parent' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.design_versions(design_id,parent_version_id,created_by,source,
    tokens_json,google_fonts_json,theme_config_json,raw_css,sanitized_css,sanitizer_version)
  VALUES (p_design_id,p_parent_id,p_actor_id,'manual',p_style->'tokens',p_style->'googleFonts',
    coalesce(p_style->'themeConfig','{}'::jsonb),p_style->>'rawCss',p_style->>'sanitizedCss',p_style->>'sanitizerVersion')
  RETURNING id INTO version;
  UPDATE public.designs SET current_version_id=version,updated_at=now() WHERE id=p_design_id;
  RETURN QUERY SELECT version,design.current_version_id,false;
END;
$$;
REVOKE ALL ON FUNCTION public.save_manual_version(uuid,uuid,uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_manual_version(uuid,uuid,uuid,jsonb) TO service_role;
