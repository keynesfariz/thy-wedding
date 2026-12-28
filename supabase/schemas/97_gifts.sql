-- Atomic single-item Cash Fund account and Gift Registry item mutations with
-- optimistic concurrency checks, preserving sibling items and unrelated fields.
CREATE OR REPLACE FUNCTION public.save_gift_collection_item(
  p_wedding_id uuid,
  p_collection text,
  p_item_id uuid,
  p_expected jsonb,
  p_item jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  current_config jsonb;
  items jsonb;
  current_item jsonb;
  expected_item jsonb := CASE
    WHEN p_expected IS NULL OR p_expected = 'null'::jsonb THEN NULL
    ELSE p_expected
  END;
  next_item jsonb := CASE
    WHEN p_item IS NULL OR p_item = 'null'::jsonb THEN NULL
    ELSE p_item
  END;
  next_items jsonb;
  next_config jsonb;
BEGIN
  IF p_collection NOT IN ('accounts', 'wishlist_items') THEN
    RAISE EXCEPTION 'Invalid gift collection';
  END IF;

  IF p_item_id IS NULL OR (expected_item IS NULL AND next_item IS NULL) THEN
    RAISE EXCEPTION 'Invalid gift item';
  END IF;

  IF next_item IS NOT NULL AND (
    jsonb_typeof(next_item) IS DISTINCT FROM 'object'
    OR next_item->>'id' IS DISTINCT FROM p_item_id::text
  ) THEN
    RAISE EXCEPTION 'Invalid gift item';
  END IF;

  SELECT coalesce(gifts_config, '{}'::jsonb)
  INTO current_config
  FROM public.weddings
  WHERE id = p_wedding_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding unavailable';
  END IF;

  items := coalesce(current_config -> p_collection, '[]'::jsonb);
  IF jsonb_typeof(items) IS DISTINCT FROM 'array' THEN
    items := '[]'::jsonb;
  END IF;

  SELECT elem
  INTO current_item
  FROM jsonb_array_elements(items) AS elem
  WHERE elem->>'id' = p_item_id::text
  LIMIT 1;

  IF expected_item IS NULL THEN
    IF current_item IS NOT NULL THEN
      RAISE EXCEPTION 'Gift item changed';
    END IF;
    next_items := items || jsonb_build_array(next_item);
  ELSIF next_item IS NOT NULL THEN
    IF current_item IS NULL OR current_item IS DISTINCT FROM expected_item THEN
      RAISE EXCEPTION 'Gift item changed';
    END IF;
    SELECT coalesce(
      jsonb_agg(
        CASE WHEN elem->>'id' = p_item_id::text THEN next_item ELSE elem END
        ORDER BY pos
      ),
      '[]'::jsonb
    )
    INTO next_items
    FROM jsonb_array_elements(items) WITH ORDINALITY AS rows(elem, pos);
  ELSE
    IF current_item IS NULL OR current_item IS DISTINCT FROM expected_item THEN
      RAISE EXCEPTION 'Gift item changed';
    END IF;
    SELECT coalesce(jsonb_agg(elem ORDER BY pos), '[]'::jsonb)
    INTO next_items
    FROM jsonb_array_elements(items) WITH ORDINALITY AS rows(elem, pos)
    WHERE elem->>'id' IS DISTINCT FROM p_item_id::text;
  END IF;

  UPDATE public.weddings
  SET gifts_config = jsonb_set(current_config, ARRAY[p_collection], next_items, true)
  WHERE id = p_wedding_id
  RETURNING gifts_config INTO next_config;

  RETURN next_config;
END;
$$;

REVOKE ALL ON FUNCTION public.save_gift_collection_item(uuid, text, uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_gift_collection_item(uuid, text, uuid, jsonb, jsonb) TO authenticated;

-- Atomic independent saves for shipping_address and qris_media_id without
-- overwriting Cash Fund accounts or Gift Registry items.
CREATE OR REPLACE FUNCTION public.save_gift_field(
  p_wedding_id uuid,
  p_field text,
  p_expected jsonb,
  p_value jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  current_config jsonb;
  current_val jsonb;
  expected_val jsonb := coalesce(p_expected, 'null'::jsonb);
  next_val jsonb := coalesce(p_value, 'null'::jsonb);
  next_config jsonb;
BEGIN
  IF p_field NOT IN ('shipping_address', 'qris_media_id') THEN
    RAISE EXCEPTION 'Invalid gift field';
  END IF;

  IF p_field = 'shipping_address'
    AND next_val <> 'null'::jsonb
    AND jsonb_typeof(next_val) IS DISTINCT FROM 'object'
  THEN
    RAISE EXCEPTION 'Invalid gift field';
  END IF;

  IF p_field = 'qris_media_id'
    AND next_val <> 'null'::jsonb
    AND jsonb_typeof(next_val) IS DISTINCT FROM 'string'
  THEN
    RAISE EXCEPTION 'Invalid gift field';
  END IF;

  SELECT coalesce(gifts_config, '{}'::jsonb)
  INTO current_config
  FROM public.weddings
  WHERE id = p_wedding_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wedding unavailable';
  END IF;

  current_val := coalesce(current_config -> p_field, 'null'::jsonb);
  IF current_val IS DISTINCT FROM expected_val THEN
    RAISE EXCEPTION 'Gift settings changed';
  END IF;

  UPDATE public.weddings
  SET gifts_config = jsonb_set(current_config, ARRAY[p_field], next_val, true)
  WHERE id = p_wedding_id
  RETURNING gifts_config INTO next_config;

  RETURN next_config;
END;
$$;

REVOKE ALL ON FUNCTION public.save_gift_field(uuid, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_gift_field(uuid, text, jsonb, jsonb) TO authenticated;
