CREATE OR REPLACE FUNCTION public.reorder_events(p_wedding_id uuid, p_ids uuid[], p_occasion_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  changed integer;
BEGIN
  IF p_occasion_id IS NULL THEN
    RAISE EXCEPTION 'Occasions are ordered chronologically';
  END IF;
  UPDATE public.occasion_meal_options SET sort_order = array_position(p_ids, id) - 1
  WHERE wedding_id = p_wedding_id AND occasion_id = p_occasion_id
    AND EXISTS (SELECT 1 FROM public.occasions WHERE wedding_id = p_wedding_id AND id = p_occasion_id);
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed IS DISTINCT FROM cardinality(p_ids) THEN
    RAISE EXCEPTION 'List changed';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_events(uuid,uuid[],uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reorder_events(uuid,uuid[],uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pin_countdown_occasion(
  p_wedding_id uuid,
  p_occasion_id uuid DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_start_at timestamptz;
BEGIN
  IF p_occasion_id IS NOT NULL THEN
    SELECT o.start_at INTO v_start_at
    FROM public.occasions o
    WHERE o.wedding_id = p_wedding_id
      AND o.id = p_occasion_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Event not found';
    END IF;
    IF v_start_at <= now() THEN
      RAISE EXCEPTION 'Event already started';
    END IF;
  END IF;

  UPDATE public.weddings
  SET primary_countdown_occasion_id = p_occasion_id
  WHERE id = p_wedding_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.pin_countdown_occasion(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pin_countdown_occasion(uuid,uuid) TO authenticated;

-- Atomic single-item mutations and reordering for occasion rundown_items
-- with row locking and stale-write detection so sibling edits and other
-- occasion fields are never clobbered.

CREATE OR REPLACE FUNCTION public.save_occasion_rundown_item(
  p_wedding_id uuid,
  p_occasion_id uuid,
  p_item jsonb,
  p_expected jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  current_items jsonb;
  next_items jsonb;
  item_id uuid;
  existing_item jsonb;
  existing_pos integer;
BEGIN
  IF p_item IS NULL OR jsonb_typeof(p_item) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid rundown item';
  END IF;

  BEGIN
    item_id := (p_item->>'id')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'Invalid rundown item id';
  END;

  IF item_id IS NULL THEN
    RAISE EXCEPTION 'Invalid rundown item id';
  END IF;

  IF p_expected IS NOT NULL AND jsonb_typeof(p_expected) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid expected item';
  END IF;

  SELECT coalesce(rundown_items, '[]'::jsonb)
  INTO current_items
  FROM public.occasions
  WHERE wedding_id = p_wedding_id AND id = p_occasion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Occasion unavailable';
  END IF;

  SELECT elem, pos
  INTO existing_item, existing_pos
  FROM jsonb_array_elements(current_items) WITH ORDINALITY AS t(elem, pos)
  WHERE (elem->>'id')::uuid = item_id
  LIMIT 1;

  IF p_expected IS NULL THEN
    IF existing_item IS NOT NULL THEN
      RAISE EXCEPTION 'Rundown item already exists';
    END IF;
    next_items := current_items || jsonb_build_array(p_item);
  ELSE
    IF existing_item IS NULL THEN
      RAISE EXCEPTION 'Rundown item changed';
    END IF;
    IF jsonb_strip_nulls(existing_item) IS DISTINCT FROM jsonb_strip_nulls(p_expected) THEN
      RAISE EXCEPTION 'Rundown item changed';
    END IF;
    next_items := jsonb_set(current_items, ARRAY[(existing_pos - 1)::text], p_item, false);
  END IF;

  UPDATE public.occasions
  SET rundown_items = next_items, updated_at = now()
  WHERE wedding_id = p_wedding_id AND id = p_occasion_id;

  RETURN next_items;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_occasion_rundown_item(
  p_wedding_id uuid,
  p_occasion_id uuid,
  p_item_id uuid,
  p_expected jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  current_items jsonb;
  next_items jsonb;
  existing_item jsonb;
BEGIN
  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'Invalid rundown item id';
  END IF;

  IF p_expected IS NOT NULL AND jsonb_typeof(p_expected) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid expected item';
  END IF;

  SELECT coalesce(rundown_items, '[]'::jsonb)
  INTO current_items
  FROM public.occasions
  WHERE wedding_id = p_wedding_id AND id = p_occasion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Occasion unavailable';
  END IF;

  SELECT elem
  INTO existing_item
  FROM jsonb_array_elements(current_items) AS t(elem)
  WHERE (elem->>'id')::uuid = p_item_id
  LIMIT 1;

  IF existing_item IS NULL THEN
    RAISE EXCEPTION 'Rundown item changed';
  END IF;

  IF p_expected IS NOT NULL
    AND jsonb_strip_nulls(existing_item) IS DISTINCT FROM jsonb_strip_nulls(p_expected)
  THEN
    RAISE EXCEPTION 'Rundown item changed';
  END IF;

  SELECT coalesce(jsonb_agg(elem ORDER BY pos), '[]'::jsonb)
  INTO next_items
  FROM jsonb_array_elements(current_items) WITH ORDINALITY AS t(elem, pos)
  WHERE (elem->>'id')::uuid IS DISTINCT FROM p_item_id;

  UPDATE public.occasions
  SET rundown_items = next_items, updated_at = now()
  WHERE wedding_id = p_wedding_id AND id = p_occasion_id;

  RETURN next_items;
END;
$$;

CREATE OR REPLACE FUNCTION public.reorder_occasion_rundown_items(
  p_wedding_id uuid,
  p_occasion_id uuid,
  p_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  current_items jsonb;
  next_items jsonb;
  distinct_count integer;
BEGIN
  IF p_ids IS NULL THEN
    RAISE EXCEPTION 'Invalid rundown order';
  END IF;

  SELECT count(DISTINCT id) INTO distinct_count FROM unnest(p_ids) AS t(id);
  IF distinct_count <> cardinality(p_ids) THEN
    RAISE EXCEPTION 'Invalid rundown order';
  END IF;

  SELECT coalesce(rundown_items, '[]'::jsonb)
  INTO current_items
  FROM public.occasions
  WHERE wedding_id = p_wedding_id AND id = p_occasion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Occasion unavailable';
  END IF;

  SELECT coalesce(
    jsonb_agg(
      elem ORDER BY
        coalesce(array_position(p_ids, (elem->>'id')::uuid), 2147483647),
        pos
    ),
    '[]'::jsonb
  )
  INTO next_items
  FROM jsonb_array_elements(current_items) WITH ORDINALITY AS t(elem, pos);

  UPDATE public.occasions
  SET rundown_items = next_items, updated_at = now()
  WHERE wedding_id = p_wedding_id AND id = p_occasion_id;

  RETURN next_items;
END;
$$;

REVOKE ALL ON FUNCTION public.save_occasion_rundown_item(uuid, uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_occasion_rundown_item(uuid, uuid, jsonb, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_occasion_rundown_item(uuid, uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_occasion_rundown_item(uuid, uuid, uuid, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.reorder_occasion_rundown_items(uuid, uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_occasion_rundown_items(uuid, uuid, uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.save_occasion_section_item(
  p_wedding_id uuid,
  p_occasion_id uuid,
  p_section text,
  p_item jsonb,
  p_expected jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  current_items jsonb;
  next_items jsonb;
  item_id uuid;
  existing_item jsonb;
  existing_pos integer;
BEGIN
  IF p_section NOT IN ('rundown_items', 'information_items', 'travel_blocks') THEN
    RAISE EXCEPTION 'Invalid occasion section';
  END IF;

  IF p_item IS NULL OR jsonb_typeof(p_item) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid occasion item';
  END IF;

  BEGIN
    item_id := (p_item->>'id')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'Invalid occasion item id';
  END;

  IF item_id IS NULL THEN
    RAISE EXCEPTION 'Invalid occasion item id';
  END IF;

  IF p_expected IS NOT NULL AND jsonb_typeof(p_expected) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid expected item';
  END IF;

  SELECT CASE
    WHEN p_section = 'rundown_items' THEN coalesce(rundown_items, '[]'::jsonb)
    WHEN p_section = 'information_items' THEN coalesce(information_items, '[]'::jsonb)
    ELSE coalesce(travel_blocks, '[]'::jsonb)
  END
  INTO current_items
  FROM public.occasions
  WHERE wedding_id = p_wedding_id AND id = p_occasion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Occasion unavailable';
  END IF;

  SELECT elem, pos
  INTO existing_item, existing_pos
  FROM jsonb_array_elements(current_items) WITH ORDINALITY AS t(elem, pos)
  WHERE (elem->>'id')::uuid = item_id
  LIMIT 1;

  IF p_expected IS NULL THEN
    IF existing_item IS NOT NULL THEN
      RAISE EXCEPTION 'Occasion item already exists';
    END IF;
    next_items := current_items || jsonb_build_array(p_item);
  ELSE
    IF existing_item IS NULL THEN
      RAISE EXCEPTION 'Occasion item changed';
    END IF;
    IF jsonb_strip_nulls(existing_item) IS DISTINCT FROM jsonb_strip_nulls(p_expected) THEN
      RAISE EXCEPTION 'Occasion item changed';
    END IF;
    next_items := jsonb_set(current_items, ARRAY[(existing_pos - 1)::text], p_item, false);
  END IF;

  IF p_section = 'rundown_items' THEN
    UPDATE public.occasions
    SET rundown_items = next_items, updated_at = now()
    WHERE wedding_id = p_wedding_id AND id = p_occasion_id;
  ELSIF p_section = 'information_items' THEN
    UPDATE public.occasions
    SET information_items = next_items, updated_at = now()
    WHERE wedding_id = p_wedding_id AND id = p_occasion_id;
  ELSE
    UPDATE public.occasions
    SET travel_blocks = next_items, updated_at = now()
    WHERE wedding_id = p_wedding_id AND id = p_occasion_id;
  END IF;

  RETURN next_items;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_occasion_section_item(
  p_wedding_id uuid,
  p_occasion_id uuid,
  p_section text,
  p_item_id uuid,
  p_expected jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  current_items jsonb;
  next_items jsonb;
  existing_item jsonb;
BEGIN
  IF p_section NOT IN ('rundown_items', 'information_items', 'travel_blocks') THEN
    RAISE EXCEPTION 'Invalid occasion section';
  END IF;

  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'Invalid occasion item id';
  END IF;

  IF p_expected IS NOT NULL AND jsonb_typeof(p_expected) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid expected item';
  END IF;

  SELECT CASE
    WHEN p_section = 'rundown_items' THEN coalesce(rundown_items, '[]'::jsonb)
    WHEN p_section = 'information_items' THEN coalesce(information_items, '[]'::jsonb)
    ELSE coalesce(travel_blocks, '[]'::jsonb)
  END
  INTO current_items
  FROM public.occasions
  WHERE wedding_id = p_wedding_id AND id = p_occasion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Occasion unavailable';
  END IF;

  SELECT elem
  INTO existing_item
  FROM jsonb_array_elements(current_items) AS t(elem)
  WHERE (elem->>'id')::uuid = p_item_id
  LIMIT 1;

  IF existing_item IS NULL THEN
    RAISE EXCEPTION 'Occasion item changed';
  END IF;

  IF p_expected IS NOT NULL
    AND jsonb_strip_nulls(existing_item) IS DISTINCT FROM jsonb_strip_nulls(p_expected)
  THEN
    RAISE EXCEPTION 'Occasion item changed';
  END IF;

  SELECT coalesce(jsonb_agg(elem ORDER BY pos), '[]'::jsonb)
  INTO next_items
  FROM jsonb_array_elements(current_items) WITH ORDINALITY AS t(elem, pos)
  WHERE (elem->>'id')::uuid IS DISTINCT FROM p_item_id;

  IF p_section = 'rundown_items' THEN
    UPDATE public.occasions
    SET rundown_items = next_items, updated_at = now()
    WHERE wedding_id = p_wedding_id AND id = p_occasion_id;
  ELSIF p_section = 'information_items' THEN
    UPDATE public.occasions
    SET information_items = next_items, updated_at = now()
    WHERE wedding_id = p_wedding_id AND id = p_occasion_id;
  ELSE
    UPDATE public.occasions
    SET travel_blocks = next_items, updated_at = now()
    WHERE wedding_id = p_wedding_id AND id = p_occasion_id;
  END IF;

  RETURN next_items;
END;
$$;

REVOKE ALL ON FUNCTION public.save_occasion_section_item(uuid, uuid, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_occasion_section_item(uuid, uuid, text, jsonb, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_occasion_section_item(uuid, uuid, text, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_occasion_section_item(uuid, uuid, text, uuid, jsonb) TO authenticated;
