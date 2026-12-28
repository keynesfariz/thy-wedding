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

-- Enforce occasion_id belongs to the same wedding on direct table writes too.
CREATE OR REPLACE FUNCTION private.guard_faq_occasion_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.occasion_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.occasions o
    WHERE o.id = NEW.occasion_id AND o.wedding_id = NEW.wedding_id
  ) THEN
    RAISE EXCEPTION 'Invalid occasion scope';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_faq_occasion_scope() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS trg_guard_faq_occasion_scope ON public.faqs;
CREATE TRIGGER trg_guard_faq_occasion_scope
  BEFORE INSERT OR UPDATE OF wedding_id, occasion_id ON public.faqs
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_faq_occasion_scope();

-- Single-item FAQ create/update with per-row optimistic concurrency.
CREATE OR REPLACE FUNCTION public.upsert_faq_item(
  p_wedding_id uuid,
  p_id uuid,
  p_question text,
  p_answer text,
  p_category text,
  p_occasion_id uuid,
  p_expected_updated_at timestamptz DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  question text,
  answer text,
  category text,
  occasion_id uuid,
  sort_order smallint,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_existing_updated_at timestamptz;
  v_next_order smallint;
  v_next_updated_at timestamptz;
  v_target_id uuid;
BEGIN
  PERFORM w.id FROM public.weddings w WHERE w.id = p_wedding_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding unavailable';
  END IF;

  IF p_occasion_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.occasions o
    WHERE o.id = p_occasion_id AND o.wedding_id = p_wedding_id
  ) THEN
    RAISE EXCEPTION 'Invalid occasion scope';
  END IF;

  IF p_expected_updated_at IS NULL THEN
    v_target_id := COALESCE(p_id, private.uuidv7());
    IF EXISTS (
      SELECT 1 FROM public.faqs f
      WHERE f.id = v_target_id AND f.wedding_id = p_wedding_id
    ) THEN
      RAISE EXCEPTION 'FAQ already exists';
    END IF;

    SELECT COALESCE(MAX(f.sort_order) + 1, 0)::smallint
      INTO v_next_order
    FROM public.faqs f
    WHERE f.wedding_id = p_wedding_id;

    v_next_updated_at := clock_timestamp();

    RETURN QUERY
    INSERT INTO public.faqs (
      id, wedding_id, question, answer, category, occasion_id, sort_order, updated_at
    )
    VALUES (
      v_target_id, p_wedding_id, p_question, p_answer, p_category, p_occasion_id, v_next_order, v_next_updated_at
    )
    RETURNING
      public.faqs.id,
      public.faqs.question,
      public.faqs.answer,
      public.faqs.category,
      public.faqs.occasion_id,
      public.faqs.sort_order,
      public.faqs.updated_at;
    RETURN;
  END IF;

  IF p_id IS NULL THEN
    RAISE EXCEPTION 'FAQ conflict';
  END IF;

  SELECT f.updated_at
    INTO v_existing_updated_at
  FROM public.faqs f
  WHERE f.id = p_id AND f.wedding_id = p_wedding_id
  FOR UPDATE;

  IF NOT FOUND OR v_existing_updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'FAQ conflict';
  END IF;

  v_next_updated_at := GREATEST(
    clock_timestamp(),
    v_existing_updated_at + interval '1 microsecond'
  );

  RETURN QUERY
  UPDATE public.faqs f
  SET
    question = p_question,
    answer = p_answer,
    category = p_category,
    occasion_id = p_occasion_id,
    updated_at = v_next_updated_at
  WHERE f.id = p_id AND f.wedding_id = p_wedding_id
  RETURNING
    f.id,
    f.question,
    f.answer,
    f.category,
    f.occasion_id,
    f.sort_order,
    f.updated_at;
END;
$$;
REVOKE ALL ON FUNCTION public.upsert_faq_item(uuid,uuid,text,text,text,uuid,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_faq_item(uuid,uuid,text,text,text,uuid,timestamptz) TO authenticated;

-- Single-item FAQ delete with optimistic concurrency and sibling order compaction.
CREATE OR REPLACE FUNCTION public.delete_faq_item(
  p_wedding_id uuid,
  p_id uuid,
  p_expected_updated_at timestamptz DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_existing_updated_at timestamptz;
BEGIN
  PERFORM w.id FROM public.weddings w WHERE w.id = p_wedding_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding unavailable';
  END IF;

  SELECT f.updated_at
    INTO v_existing_updated_at
  FROM public.faqs f
  WHERE f.id = p_id AND f.wedding_id = p_wedding_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FAQ conflict';
  END IF;

  IF p_expected_updated_at IS NOT NULL
     AND v_existing_updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'FAQ conflict';
  END IF;

  DELETE FROM public.faqs f
  WHERE f.id = p_id AND f.wedding_id = p_wedding_id;

  WITH ordered AS (
    SELECT f.id, (ROW_NUMBER() OVER (ORDER BY f.sort_order, f.id) - 1)::smallint AS next_order
    FROM public.faqs f
    WHERE f.wedding_id = p_wedding_id
  )
  UPDATE public.faqs f
  SET sort_order = ordered.next_order
  FROM ordered
  WHERE f.id = ordered.id
    AND f.wedding_id = p_wedding_id
    AND f.sort_order IS DISTINCT FROM ordered.next_order;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_faq_item(uuid,uuid,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_faq_item(uuid,uuid,timestamptz) TO authenticated;

-- Reorder FAQs independently of Occasion chronology without bumping item updated_at.
CREATE OR REPLACE FUNCTION public.reorder_faqs(
  p_wedding_id uuid,
  p_ids uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_expected_count integer;
  v_distinct_count integer;
  v_updated_count integer;
BEGIN
  PERFORM w.id FROM public.weddings w WHERE w.id = p_wedding_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding unavailable';
  END IF;

  SELECT count(*)::integer
    INTO v_expected_count
  FROM (
    SELECT f.id FROM public.faqs f WHERE f.wedding_id = p_wedding_id FOR UPDATE
  ) locked;

  SELECT count(DISTINCT item_id)::integer
    INTO v_distinct_count
  FROM unnest(COALESCE(p_ids, ARRAY[]::uuid[])) AS item_id;

  IF v_distinct_count <> COALESCE(cardinality(p_ids), 0)
     OR v_distinct_count <> v_expected_count THEN
    RAISE EXCEPTION 'FAQ order changed';
  END IF;

  IF v_expected_count = 0 THEN
    RETURN;
  END IF;

  WITH positions AS (
    SELECT item_id, (pos - 1)::smallint AS next_order
    FROM unnest(p_ids) WITH ORDINALITY AS u(item_id, pos)
  )
  UPDATE public.faqs f
  SET sort_order = positions.next_order
  FROM positions
  WHERE f.id = positions.item_id
    AND f.wedding_id = p_wedding_id;

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;
  IF v_updated_count <> v_expected_count THEN
    RAISE EXCEPTION 'FAQ order changed';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.reorder_faqs(uuid,uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_faqs(uuid,uuid[]) TO authenticated;
