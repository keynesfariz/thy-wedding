CREATE OR REPLACE FUNCTION public.reorder_events(p_wedding_id uuid, p_ids uuid[], p_occasion_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  changed integer;
BEGIN
  IF p_occasion_id IS NULL THEN
    UPDATE public.occasions SET sort_order = array_position(p_ids, id) - 1
    WHERE wedding_id = p_wedding_id;
  ELSE
    UPDATE public.occasion_meal_options SET sort_order = array_position(p_ids, id) - 1
    WHERE wedding_id = p_wedding_id AND occasion_id = p_occasion_id
      AND EXISTS (SELECT 1 FROM public.occasions WHERE wedding_id = p_wedding_id AND id = p_occasion_id);
  END IF;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed IS DISTINCT FROM cardinality(p_ids) THEN
    RAISE EXCEPTION 'List changed';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_events(uuid,uuid[],uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reorder_events(uuid,uuid[],uuid) TO authenticated;
