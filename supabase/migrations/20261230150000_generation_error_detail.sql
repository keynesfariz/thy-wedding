-- Persist structured PII-free failure details alongside granular error_code on generation_runs.
ALTER TABLE public.generation_runs
  ADD COLUMN error_detail jsonb
  CONSTRAINT generation_runs_error_detail_object_check CHECK (
    error_detail IS NULL OR jsonb_typeof(error_detail) = 'object'
  );

DROP FUNCTION public.refund_generation_credit(uuid, text);

CREATE OR REPLACE FUNCTION public.refund_generation_credit(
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
