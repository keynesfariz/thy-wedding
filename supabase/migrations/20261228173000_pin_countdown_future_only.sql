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
