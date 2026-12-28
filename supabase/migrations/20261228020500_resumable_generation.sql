-- Only server-side settlement can advance a run, including for Studio admins.
DROP POLICY "generation_runs_insert_authenticated" ON public.generation_runs;
DROP POLICY "generation_runs_update_authenticated" ON public.generation_runs;
DROP POLICY "generation_runs_delete_authenticated" ON public.generation_runs;

DROP FUNCTION public.reserve_generation_credit(uuid,uuid,uuid);
CREATE OR REPLACE FUNCTION public.reserve_generation_credit(
  p_design_id uuid, p_actor_user_id uuid, p_parent_version_id uuid DEFAULT NULL,
  p_run_id uuid DEFAULT NULL
) RETURNS TABLE(run_id uuid, credit_source text, starter_credits_remaining integer, wallet_credits_balance integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d public.designs;
  source text;
BEGIN
  PERFORM 1 FROM public.weddings w JOIN public.designs x ON x.wedding_id=w.id
    WHERE x.id=p_design_id FOR UPDATE OF w;
  SELECT * INTO STRICT d FROM public.designs WHERE id=p_design_id FOR UPDATE;
  -- When the previous actor differs, order both profile locks before reclaim.
  IF d.kind='community' THEN
    PERFORM 1 FROM public.profiles WHERE id=p_actor_user_id OR id IN (
      SELECT actor_user_id FROM public.generation_runs WHERE design_id=d.id AND status='running'
    ) ORDER BY id FOR NO KEY UPDATE;
  END IF;
  PERFORM public.reclaim_stale_generation_runs(d.id);
  IF d.kind='studio' THEN
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id=p_actor_user_id
      AND raw_app_meta_data->'is_saas_admin'='true'::jsonb) THEN
      RAISE EXCEPTION 'Admin required' USING ERRCODE='42501';
    END IF;
    source := 'admin_bypass';
  ELSE
    PERFORM 1 FROM public.wedding_collaborators WHERE wedding_id=d.wedding_id AND user_id=p_actor_user_id FOR KEY SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Collaborator required' USING ERRCODE='42501'; END IF;
    SELECT CASE WHEN weddings.starter_credits_remaining>0 THEN 'wedding_starter' ELSE 'user_wallet' END
      INTO source FROM public.weddings WHERE id=d.wedding_id;
  END IF;
  IF d.current_version_id IS NOT NULL AND p_parent_version_id IS NOT NULL
    AND p_parent_version_id <> d.current_version_id
    THEN RAISE EXCEPTION 'invalid_parent' USING ERRCODE='22023'; END IF;
  IF p_parent_version_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.design_versions WHERE id=p_parent_version_id AND design_id=d.id
  ) THEN RAISE EXCEPTION 'invalid_parent' USING ERRCODE='22023'; END IF;
  IF EXISTS (SELECT 1 FROM public.design_versions WHERE design_id=d.id AND version_number=50)
    THEN RAISE EXCEPTION 'version_limit_reached' USING ERRCODE='23514'; END IF;
  INSERT INTO public.generation_runs(id,design_id,wedding_id,actor_user_id,parent_version_id,credit_source)
    VALUES (coalesce(p_run_id,private.uuidv7()),d.id,d.wedding_id,p_actor_user_id,coalesce(p_parent_version_id,d.current_version_id),source) RETURNING id INTO run_id;
  IF source<>'admin_bypass' THEN
    IF source='wedding_starter' THEN
      UPDATE public.weddings SET starter_credits_remaining=weddings.starter_credits_remaining-1 WHERE id=d.wedding_id;
    ELSE
      UPDATE public.profiles SET wallet_credits_balance=profiles.wallet_credits_balance-1
        WHERE id=p_actor_user_id AND profiles.wallet_credits_balance>0;
      IF NOT FOUND THEN RAISE EXCEPTION 'insufficient_credits' USING ERRCODE='P0001'; END IF;
    END IF;
    INSERT INTO public.ai_credit_transactions(bucket,wedding_id,user_id,delta,reason,generation_run_id,actor_user_id)
    VALUES (source, CASE WHEN source='wedding_starter' THEN d.wedding_id END,
        CASE WHEN source='user_wallet' THEN p_actor_user_id END, -1,'generation_debit',run_id,p_actor_user_id);
  END IF;
  RETURN QUERY SELECT run_id, source, coalesce(w.starter_credits_remaining,0), p.wallet_credits_balance
    FROM public.profiles p LEFT JOIN public.weddings w ON w.id=d.wedding_id WHERE p.id=p_actor_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_generation_credit(uuid,uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_generation_credit(uuid,uuid,uuid,uuid) TO service_role;

-- The run, its immutable result and the working pointer commit together.
CREATE OR REPLACE FUNCTION public.complete_generation(p_run_id uuid, p_result jsonb)
RETURNS TABLE(saved uuid,replaced uuid,listed boolean) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  r public.generation_runs;
  v_id uuid;
BEGIN
  SELECT d.current_version_id,false INTO replaced,listed
    FROM public.designs d JOIN public.generation_runs g ON g.design_id=d.id
    WHERE g.id=p_run_id FOR UPDATE OF d;
  SELECT * INTO STRICT r FROM public.generation_runs WHERE id=p_run_id AND status='running' FOR UPDATE;
  IF r.wedding_id IS NULL THEN
    PERFORM 1 FROM auth.users WHERE id=r.actor_user_id AND raw_app_meta_data->'is_saas_admin'='true'::jsonb FOR SHARE;
  ELSE
    PERFORM 1 FROM public.wedding_collaborators
      WHERE wedding_id=r.wedding_id AND user_id=r.actor_user_id FOR KEY SHARE;
  END IF;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  INSERT INTO public.design_versions(design_id,parent_version_id,created_by,source,summary,prompt_summary,
    tokens_json,google_fonts_json,theme_config_json,raw_css,sanitized_css,sanitizer_version)
  VALUES (r.design_id,r.parent_version_id,r.actor_user_id,'ai',p_result->>'summary',p_result->>'prompt_summary',
    p_result->'tokens_json',p_result->'google_fonts_json',coalesce(p_result->'theme_config_json','{}'::jsonb),
    p_result->>'raw_css',p_result->>'sanitized_css',p_result->>'sanitizer_version') RETURNING id INTO v_id;
  UPDATE public.designs SET current_version_id=v_id,updated_at=now() WHERE id=r.design_id;
  UPDATE public.generation_runs SET status='succeeded',phase='completed',result_version_id=v_id,completed_at=now()
    WHERE id=r.id;
  saved := v_id;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_generation(uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_generation(uuid,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION private.guard_design_lineage()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF NEW.parent_design_id IS DISTINCT FROM OLD.parent_design_id
      OR NEW.root_design_id IS DISTINCT FROM OLD.root_design_id
      OR NEW.wedding_id IS DISTINCT FROM OLD.wedding_id
    THEN RAISE insufficient_privilege; END IF;
    IF NEW.current_version_id IS DISTINCT FROM OLD.current_version_id AND EXISTS (
      SELECT FROM public.generation_runs WHERE design_id=NEW.id AND status='running'
    ) THEN RAISE EXCEPTION 'generation_in_progress' USING ERRCODE='23505'; END IF;
    IF NEW.current_version_id IS DISTINCT FROM OLD.current_version_id AND NOT EXISTS (
      SELECT FROM public.design_versions WHERE id=NEW.current_version_id AND design_id=NEW.id
    ) THEN RAISE insufficient_privilege; END IF;
    IF NEW.studio_published_version_id IS NOT NULL
      AND NEW.studio_published_version_id IS DISTINCT FROM OLD.studio_published_version_id
      AND NOT EXISTS (
        SELECT FROM public.design_versions WHERE id=NEW.studio_published_version_id AND design_id=NEW.id
      ) THEN RAISE insufficient_privilege; END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_design_lineage FROM PUBLIC, anon, authenticated;

-- The server supplies validated styling. Recheck access under lock and commit the
-- immutable snapshot and working pointer together, even on concurrent saves.
CREATE OR REPLACE FUNCTION public.save_manual_version(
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
