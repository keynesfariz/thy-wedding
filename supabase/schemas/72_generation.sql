-- Never drop an unsettled debit through a cascading Design / Wedding deletion.
CREATE FUNCTION private.protect_running_generation() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.status = 'running' THEN
    RAISE EXCEPTION 'Generation in progress' USING ERRCODE = '23503';
  END IF;
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION private.protect_running_generation() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER protect_running_generation BEFORE DELETE ON public.generation_runs
FOR EACH ROW EXECUTE FUNCTION private.protect_running_generation();

CREATE FUNCTION public.refund_generation_credit(
  p_run_id uuid,
  p_error_code text,
  p_error_detail jsonb DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  r public.generation_runs;
BEGIN
  PERFORM 1 FROM public.weddings w JOIN public.generation_runs g ON g.wedding_id=w.id
    WHERE g.id=p_run_id FOR UPDATE OF w;
  SELECT * INTO STRICT r FROM public.generation_runs WHERE id=p_run_id FOR UPDATE;
  IF r.status='succeeded' THEN
    RAISE EXCEPTION 'Cannot refund a completed generation' USING ERRCODE='23514';
  END IF;
  IF r.credit_source <> 'admin_bypass' AND r.credit_refunded_at IS NULL THEN
    INSERT INTO public.ai_credit_transactions(bucket, wedding_id, user_id, delta, reason, generation_run_id, actor_user_id)
    VALUES (r.credit_source,
      CASE WHEN r.credit_source='wedding_starter' THEN r.wedding_id END,
      CASE WHEN r.credit_source='user_wallet' THEN r.actor_user_id END,
      1, 'generation_refund', r.id, r.actor_user_id)
    ON CONFLICT (generation_run_id) WHERE reason='generation_refund' DO NOTHING;
    IF FOUND THEN
      IF r.credit_source='wedding_starter' THEN
        UPDATE public.weddings SET starter_credits_remaining=starter_credits_remaining+1 WHERE id=r.wedding_id;
      ELSE
        UPDATE public.profiles SET wallet_credits_balance=wallet_credits_balance+1 WHERE id=r.actor_user_id;
      END IF;
      r.credit_refunded_at := now();
    END IF;
  END IF;
  UPDATE public.generation_runs
  SET status='failed', phase='failed', error_code=coalesce(error_code,p_error_code),
    error_detail=coalesce(error_detail,p_error_detail),
    completed_at=coalesce(completed_at,now()), credit_refunded_at=r.credit_refunded_at
  WHERE id=r.id;
END;
$$;
REVOKE ALL ON FUNCTION public.refund_generation_credit(uuid,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_generation_credit(uuid,text,jsonb) TO service_role;

CREATE FUNCTION public.reclaim_stale_generation_runs(p_design_id uuid DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  stale uuid[];
  run_id uuid;
  reclaimed integer := 0;
BEGIN
  SELECT array_agg(id) INTO stale FROM public.generation_runs
    WHERE status='running' AND started_at < now()-interval '3 minutes'
      AND (p_design_id IS NULL OR design_id=p_design_id);
  IF stale IS NULL THEN RETURN 0; END IF;
  -- Lock the affected Weddings before touching any balance or run.
  PERFORM 1 FROM public.weddings WHERE id IN
    (SELECT wedding_id FROM public.generation_runs WHERE id=ANY(stale)) ORDER BY id FOR UPDATE;
  FOR run_id IN SELECT id FROM public.generation_runs
    WHERE id=ANY(stale) AND status='running' AND started_at < now()-interval '3 minutes'
    ORDER BY actor_user_id,id FOR UPDATE
  LOOP
    PERFORM public.refund_generation_credit(run_id,'stale_timeout');
    reclaimed := reclaimed+1;
  END LOOP;
  RETURN reclaimed;
END;
$$;
REVOKE ALL ON FUNCTION public.reclaim_stale_generation_runs(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reclaim_stale_generation_runs(uuid) TO service_role;

CREATE FUNCTION public.reserve_generation_credit(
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
CREATE FUNCTION public.complete_generation(p_run_id uuid, p_result jsonb)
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
