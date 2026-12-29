-- Atomic single-item mutations for JSONB occasion sections
-- (rundown_items, information_items, travel_blocks) with row locking and stale-write detection.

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
