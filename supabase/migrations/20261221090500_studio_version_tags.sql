-- Return the previous public pointer from the same row lock as the write.
DROP FUNCTION public.complete_generation(uuid,jsonb);
DROP FUNCTION public.save_manual_version(uuid,uuid,uuid,jsonb);

CREATE FUNCTION public.complete_generation(p_run_id uuid, p_result jsonb)
RETURNS TABLE(saved uuid,replaced uuid,listed boolean) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  r public.generation_runs;
  v_id uuid;
BEGIN
  SELECT d.current_version_id,d.kind='studio' AND d.studio_published INTO replaced,listed
    FROM public.designs d JOIN public.generation_runs g ON g.design_id=d.id
    WHERE g.id=p_run_id FOR UPDATE OF d;
  SELECT * INTO STRICT r FROM public.generation_runs WHERE id=p_run_id AND status='running' FOR UPDATE;
  INSERT INTO public.design_versions(design_id,parent_version_id,created_by,source,summary,prompt_summary,
    tokens_json,google_fonts_json,raw_css,sanitized_css,sanitizer_version)
  VALUES (r.design_id,r.parent_version_id,r.actor_user_id,'ai',p_result->>'summary',p_result->>'prompt_summary',
    p_result->'tokens_json',p_result->'google_fonts_json',p_result->>'raw_css',p_result->>'sanitized_css',
    p_result->>'sanitizer_version') RETURNING id INTO v_id;
  UPDATE public.designs SET current_version_id=v_id,updated_at=now() WHERE id=r.design_id;
  UPDATE public.generation_runs SET status='succeeded',phase='completed',result_version_id=v_id,completed_at=now()
    WHERE id=r.id;
  saved := v_id;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_generation(uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_generation(uuid,jsonb) TO service_role;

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
  IF NOT EXISTS (SELECT 1 FROM public.design_versions WHERE id=p_parent_id AND design_id=p_design_id) THEN
    RAISE EXCEPTION 'invalid_parent' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.design_versions(design_id,parent_version_id,created_by,source,
    tokens_json,google_fonts_json,raw_css,sanitized_css,sanitizer_version)
  VALUES (p_design_id,p_parent_id,p_actor_id,'manual',p_style->'tokens',p_style->'googleFonts',
    p_style->>'rawCss',p_style->>'sanitizedCss',p_style->>'sanitizerVersion')
  RETURNING id INTO version;
  UPDATE public.designs SET current_version_id=version,updated_at=now() WHERE id=p_design_id;
  RETURN QUERY SELECT version,design.current_version_id,design.kind='studio' AND design.studio_published;
END;
$$;
REVOKE ALL ON FUNCTION public.save_manual_version(uuid,uuid,uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_manual_version(uuid,uuid,uuid,jsonb) TO service_role;
