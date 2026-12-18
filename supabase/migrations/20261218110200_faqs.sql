-- Serialize editor saves and reject stale drafts, including deleted questions.
CREATE OR REPLACE FUNCTION public.save_faqs(p_wedding_id uuid, p_before jsonb, p_rows jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  snapshot jsonb;
  changed integer;
BEGIN
  PERFORM id FROM public.weddings WHERE id = p_wedding_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding unavailable';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(f) ORDER BY f.sort_order, f.id), '[]') INTO snapshot
  FROM (
    SELECT id, question, answer, category, occasion_id, sort_order
    FROM public.faqs WHERE wedding_id = p_wedding_id FOR UPDATE
  ) f;
  IF snapshot IS DISTINCT FROM p_before OR jsonb_typeof(p_rows) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'FAQ changed';
  END IF;

  DELETE FROM public.faqs f WHERE f.wedding_id = p_wedding_id
    AND NOT EXISTS (SELECT FROM jsonb_array_elements(p_rows) r WHERE (r->>'id')::uuid = f.id);

  INSERT INTO public.faqs (id, wedding_id, question, answer, category, occasion_id, sort_order)
  SELECT (r->>'id')::uuid, p_wedding_id, r->>'question', r->>'answer', r->>'category',
    (r->>'occasion_id')::uuid, pos - 1
  FROM jsonb_array_elements(p_rows) WITH ORDINALITY AS rows(r, pos)
  WHERE r->>'occasion_id' IS NULL OR EXISTS (
    SELECT FROM public.occasions o WHERE o.wedding_id = p_wedding_id AND o.id = (r->>'occasion_id')::uuid
  )
  ON CONFLICT (id) DO UPDATE SET
    question = excluded.question, answer = excluded.answer, category = excluded.category,
    occasion_id = excluded.occasion_id, sort_order = excluded.sort_order, updated_at = now()
  WHERE public.faqs.wedding_id = p_wedding_id;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> jsonb_array_length(p_rows) THEN
    RAISE EXCEPTION 'Invalid FAQ or audience';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.save_faqs(uuid,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_faqs(uuid,jsonb,jsonb) TO authenticated;
