-- Atomic single-item mutations and reordering for JSONB wedding collections
-- (entourage, love_story_items) with row locking and stale-write detection.

CREATE OR REPLACE FUNCTION public.save_collection_item(
  p_wedding_id uuid,
  p_collection text,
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
  IF p_collection NOT IN ('entourage', 'love_story_items') THEN
    RAISE EXCEPTION 'Invalid collection';
  END IF;

  IF p_item IS NULL OR jsonb_typeof(p_item) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid collection item';
  END IF;

  BEGIN
    item_id := (p_item->>'id')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'Invalid collection item id';
  END;

  IF item_id IS NULL THEN
    RAISE EXCEPTION 'Invalid collection item id';
  END IF;

  IF p_expected IS NOT NULL AND jsonb_typeof(p_expected) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid expected item';
  END IF;

  SELECT CASE
    WHEN p_collection = 'entourage' THEN coalesce(entourage, '[]'::jsonb)
    ELSE coalesce(love_story_items, '[]'::jsonb)
  END
  INTO current_items
  FROM public.weddings
  WHERE id = p_wedding_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding unavailable';
  END IF;

  SELECT elem, pos
  INTO existing_item, existing_pos
  FROM jsonb_array_elements(current_items) WITH ORDINALITY AS t(elem, pos)
  WHERE (elem->>'id')::uuid = item_id
  LIMIT 1;

  IF p_expected IS NULL THEN
    IF existing_item IS NOT NULL THEN
      RAISE EXCEPTION 'Collection item already exists';
    END IF;
    next_items := current_items || jsonb_build_array(p_item);
  ELSE
    IF existing_item IS NULL THEN
      RAISE EXCEPTION 'Collection item changed';
    END IF;
    IF jsonb_strip_nulls(existing_item) IS DISTINCT FROM jsonb_strip_nulls(p_expected) THEN
      RAISE EXCEPTION 'Collection item changed';
    END IF;
    next_items := jsonb_set(current_items, ARRAY[(existing_pos - 1)::text], p_item, false);
  END IF;

  IF p_collection = 'entourage' THEN
    UPDATE public.weddings
    SET entourage = next_items, updated_at = now()
    WHERE id = p_wedding_id;
  ELSE
    UPDATE public.weddings
    SET love_story_items = next_items, updated_at = now()
    WHERE id = p_wedding_id;
  END IF;

  RETURN next_items;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_collection_item(
  p_wedding_id uuid,
  p_collection text,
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
  IF p_collection NOT IN ('entourage', 'love_story_items') THEN
    RAISE EXCEPTION 'Invalid collection';
  END IF;

  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'Invalid collection item id';
  END IF;

  IF p_expected IS NOT NULL AND jsonb_typeof(p_expected) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid expected item';
  END IF;

  SELECT CASE
    WHEN p_collection = 'entourage' THEN coalesce(entourage, '[]'::jsonb)
    ELSE coalesce(love_story_items, '[]'::jsonb)
  END
  INTO current_items
  FROM public.weddings
  WHERE id = p_wedding_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding unavailable';
  END IF;

  SELECT elem
  INTO existing_item
  FROM jsonb_array_elements(current_items) AS t(elem)
  WHERE (elem->>'id')::uuid = p_item_id
  LIMIT 1;

  IF existing_item IS NULL THEN
    RAISE EXCEPTION 'Collection item changed';
  END IF;

  IF p_expected IS NOT NULL
    AND jsonb_strip_nulls(existing_item) IS DISTINCT FROM jsonb_strip_nulls(p_expected)
  THEN
    RAISE EXCEPTION 'Collection item changed';
  END IF;

  SELECT coalesce(jsonb_agg(elem ORDER BY pos), '[]'::jsonb)
  INTO next_items
  FROM jsonb_array_elements(current_items) WITH ORDINALITY AS t(elem, pos)
  WHERE (elem->>'id')::uuid IS DISTINCT FROM p_item_id;

  IF p_collection = 'entourage' THEN
    UPDATE public.weddings
    SET entourage = next_items, updated_at = now()
    WHERE id = p_wedding_id;
  ELSE
    UPDATE public.weddings
    SET love_story_items = next_items, updated_at = now()
    WHERE id = p_wedding_id;
  END IF;

  RETURN next_items;
END;
$$;

CREATE OR REPLACE FUNCTION public.reorder_collection_items(
  p_wedding_id uuid,
  p_collection text,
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
  IF p_collection NOT IN ('entourage', 'love_story_items') THEN
    RAISE EXCEPTION 'Invalid collection';
  END IF;

  IF p_ids IS NULL THEN
    RAISE EXCEPTION 'Invalid collection order';
  END IF;

  SELECT count(DISTINCT id) INTO distinct_count FROM unnest(p_ids) AS t(id);
  IF distinct_count <> cardinality(p_ids) THEN
    RAISE EXCEPTION 'Invalid collection order';
  END IF;

  SELECT CASE
    WHEN p_collection = 'entourage' THEN coalesce(entourage, '[]'::jsonb)
    ELSE coalesce(love_story_items, '[]'::jsonb)
  END
  INTO current_items
  FROM public.weddings
  WHERE id = p_wedding_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding unavailable';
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

  IF p_collection = 'entourage' THEN
    UPDATE public.weddings
    SET entourage = next_items, updated_at = now()
    WHERE id = p_wedding_id;
  ELSE
    UPDATE public.weddings
    SET love_story_items = next_items, updated_at = now()
    WHERE id = p_wedding_id;
  END IF;

  RETURN next_items;
END;
$$;

REVOKE ALL ON FUNCTION public.save_collection_item(uuid, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_collection_item(uuid, text, jsonb, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_collection_item(uuid, text, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_collection_item(uuid, text, uuid, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.reorder_collection_items(uuid, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_collection_items(uuid, text, uuid[]) TO authenticated;
