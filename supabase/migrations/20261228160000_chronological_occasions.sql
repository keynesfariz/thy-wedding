-- Chronological ordering for occasions across invitation_details and submit_guest_rsvp,
-- and disable manual occasion reordering in reorder_events while keeping meal-option ordering.

CREATE OR REPLACE FUNCTION public.invitation_details(p_id uuid, p_token text default null)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  with visitor as (
    select w.id,w.primary_countdown_occasion_id,g.id as guest_id,g.display_name
    from public.weddings w left join public.guests g on g.wedding_id=w.id and g.rsvp_token=p_token
    where w.id=p_id and w.status='published' and w.published_design_version_id is not null
      and (p_token is null or g.id is not null)
  ), invitations as (
    select
      r.occasion_id,
      r.status,
      r.attending_pax,
      r.max_pax,
      r.dietary_notes,
      r.responded_at,
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'meal_option_id', s.meal_option_id,
              'quantity', s.quantity
            )
          )
          from public.rsvp_meal_selections s
          where s.guest_occasion_rsvp_id = r.id
        ),
        '[]'::jsonb
      ) as meal_selections,
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', m.id,
              'label', m.label,
              'description', m.description,
              'sort_order', m.sort_order
            )
            order by m.sort_order, m.id
          )
          from public.occasion_meal_options m
          where m.wedding_id = r.wedding_id
            and m.occasion_id = r.occasion_id
            and m.is_active
        ),
        '[]'::jsonb
      ) as meal_options
    from public.guest_occasion_rsvps r
      join visitor v on r.wedding_id=v.id and r.guest_id=v.guest_id
  ), events as (
    select o.* from public.occasions o join visitor v on v.id=o.wedding_id
    where (p_token is null and o.visibility='public')
      or (o.visibility='invite_only' and o.id in (select occasion_id from invitations))
  ), questions as (
    select q.id,q.question,q.answer,q.category,q.occasion_id,q.sort_order
    from public.faqs q join visitor v on v.id=q.wedding_id
      join public.wedding_features f on f.wedding_id=v.id and f.feature_key='faq'
        and f.enabled and (not f.is_paid_feature or f.billing_status='paid')
    where (p_token is null and q.occasion_id is null) or q.occasion_id in (select id from events)
  )
  select jsonb_build_object(
    'name',v.display_name,
    'rsvps',coalesce((select jsonb_agg(i order by o.start_at, o.sort_order, o.id) from invitations i join public.occasions o on o.id=i.occasion_id),'[]'),
    'primary_countdown_occasion_id',(select id from events where id=v.primary_countdown_occasion_id),
    'occasions',coalesce((select jsonb_agg(e order by e.start_at, e.sort_order, e.id) from events e),'[]'),
    'faqs',coalesce((select jsonb_agg(q order by q.sort_order, q.id) from questions q),'[]')
  ) from visitor v
$$;

CREATE OR REPLACE FUNCTION public.submit_guest_rsvp(
  p_wedding_id uuid,
  p_token text,
  p_responses jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_deadline timestamptz;
  v_guest_id uuid;
  v_item jsonb;
  v_occasion_raw text;
  v_occasion_id uuid;
  v_seen_occasions uuid[] := '{}';
  v_rsvp_id uuid;
  v_max_pax smallint;
  v_status text;
  v_pax integer;
  v_notes text;
  v_active_meal_count integer;
  v_meals jsonb;
  v_meal_item jsonb;
  v_meal_raw text;
  v_meal_option_id uuid;
  v_seen_meals uuid[];
  v_qty integer;
  v_meal_sum integer;
  v_result jsonb;
BEGIN
  IF p_wedding_id IS NULL
     OR p_token IS NULL
     OR p_token !~ '^[A-Za-z0-9]{12}$' THEN
    RAISE EXCEPTION 'invalid_invitation' USING ERRCODE = 'P0002';
  END IF;

  SELECT w.rsvp_deadline
  INTO v_deadline
  FROM public.weddings w
  JOIN public.wedding_features f
    ON f.wedding_id = w.id
   AND f.feature_key = 'smart_rsvp'
  WHERE w.id = p_wedding_id
    AND w.status = 'published'
    AND w.is_paid = true
    AND f.enabled = true
    AND f.billing_status = 'paid';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_invitation' USING ERRCODE = 'P0002';
  END IF;

  SELECT g.id
  INTO v_guest_id
  FROM public.guests g
  WHERE g.wedding_id = p_wedding_id
    AND g.rsvp_token = p_token
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_invitation' USING ERRCODE = 'P0002';
  END IF;

  IF v_deadline IS NOT NULL AND now() > v_deadline THEN
    RAISE EXCEPTION 'deadline_passed' USING ERRCODE = '22023';
  END IF;

  IF p_responses IS NULL
     OR jsonb_typeof(p_responses) <> 'array'
     OR jsonb_array_length(p_responses) = 0 THEN
    RAISE EXCEPTION 'invalid_responses' USING ERRCODE = '22023';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_responses) LOOP
    IF jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'invalid_responses' USING ERRCODE = '22023';
    END IF;

    v_occasion_raw := v_item ->> 'occasion_id';
    IF v_occasion_raw IS NULL
       OR v_occasion_raw !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
      RAISE EXCEPTION 'uninvited_occasion' USING ERRCODE = '22023';
    END IF;
    v_occasion_id := v_occasion_raw::uuid;

    IF v_occasion_id = ANY(v_seen_occasions) THEN
      RAISE EXCEPTION 'duplicate_occasion' USING ERRCODE = '22023';
    END IF;
    v_seen_occasions := array_append(v_seen_occasions, v_occasion_id);

    SELECT r.id, r.max_pax
    INTO v_rsvp_id, v_max_pax
    FROM public.guest_occasion_rsvps r
    WHERE r.wedding_id = p_wedding_id
      AND r.guest_id = v_guest_id
      AND r.occasion_id = v_occasion_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'uninvited_occasion' USING ERRCODE = '22023';
    END IF;

    v_status := v_item ->> 'status';
    IF v_status IS NULL OR v_status NOT IN ('attending', 'declined') THEN
      RAISE EXCEPTION 'invalid_status' USING ERRCODE = '22023';
    END IF;

    IF (v_item ? 'dietary_notes') AND jsonb_typeof(v_item -> 'dietary_notes') <> 'null' THEN
      IF jsonb_typeof(v_item -> 'dietary_notes') <> 'string' THEN
        RAISE EXCEPTION 'invalid_dietary_notes' USING ERRCODE = '22023';
      END IF;
      v_notes := nullif(btrim(v_item ->> 'dietary_notes'), '');
      IF v_notes IS NOT NULL AND char_length(v_notes) > 500 THEN
        RAISE EXCEPTION 'invalid_dietary_notes' USING ERRCODE = '22023';
      END IF;
    ELSE
      v_notes := NULL;
    END IF;

    IF v_status = 'declined' THEN
      UPDATE public.guest_occasion_rsvps
      SET status = 'declined',
          attending_pax = NULL,
          dietary_notes = v_notes,
          responded_at = now(),
          updated_at = now()
      WHERE id = v_rsvp_id;

      DELETE FROM public.rsvp_meal_selections
      WHERE guest_occasion_rsvp_id = v_rsvp_id;
    ELSE
      IF jsonb_typeof(v_item -> 'attending_pax') <> 'number'
         OR (v_item ->> 'attending_pax') !~ '^[0-9]+$' THEN
        RAISE EXCEPTION 'invalid_pax' USING ERRCODE = '22023';
      END IF;
      v_pax := (v_item ->> 'attending_pax')::integer;
      IF v_pax < 1 OR v_pax > v_max_pax THEN
        RAISE EXCEPTION 'invalid_pax' USING ERRCODE = '22023';
      END IF;

      SELECT count(*)::integer
      INTO v_active_meal_count
      FROM public.occasion_meal_options m
      WHERE m.wedding_id = p_wedding_id
        AND m.occasion_id = v_occasion_id
        AND m.is_active = true;

      v_meals := COALESCE(v_item -> 'meal_selections', '[]'::jsonb);
      IF jsonb_typeof(v_meals) = 'null' THEN
        v_meals := '[]'::jsonb;
      END IF;
      IF jsonb_typeof(v_meals) <> 'array' THEN
        RAISE EXCEPTION 'invalid_meal_option' USING ERRCODE = '22023';
      END IF;

      DELETE FROM public.rsvp_meal_selections
      WHERE guest_occasion_rsvp_id = v_rsvp_id;

      IF v_active_meal_count = 0 THEN
        IF jsonb_array_length(v_meals) > 0 THEN
          RAISE EXCEPTION 'invalid_meal_option' USING ERRCODE = '22023';
        END IF;
      ELSE
        v_meal_sum := 0;
        v_seen_meals := '{}';

        FOR v_meal_item IN SELECT value FROM jsonb_array_elements(v_meals) LOOP
          IF jsonb_typeof(v_meal_item) <> 'object' THEN
            RAISE EXCEPTION 'invalid_meal_option' USING ERRCODE = '22023';
          END IF;

          v_meal_raw := v_meal_item ->> 'meal_option_id';
          IF v_meal_raw IS NULL
             OR v_meal_raw !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
            RAISE EXCEPTION 'invalid_meal_option' USING ERRCODE = '22023';
          END IF;
          v_meal_option_id := v_meal_raw::uuid;

          IF v_meal_option_id = ANY(v_seen_meals) THEN
            RAISE EXCEPTION 'invalid_meal_option' USING ERRCODE = '22023';
          END IF;
          v_seen_meals := array_append(v_seen_meals, v_meal_option_id);

          IF jsonb_typeof(v_meal_item -> 'quantity') <> 'number'
             OR (v_meal_item ->> 'quantity') !~ '^[0-9]+$' THEN
            RAISE EXCEPTION 'invalid_meal_option' USING ERRCODE = '22023';
          END IF;
          v_qty := (v_meal_item ->> 'quantity')::integer;
          IF v_qty < 1 OR v_qty > v_pax THEN
            RAISE EXCEPTION 'invalid_meal_option' USING ERRCODE = '22023';
          END IF;

          IF NOT EXISTS (
            SELECT 1
            FROM public.occasion_meal_options m
            WHERE m.id = v_meal_option_id
              AND m.wedding_id = p_wedding_id
              AND m.occasion_id = v_occasion_id
              AND m.is_active = true
          ) THEN
            RAISE EXCEPTION 'invalid_meal_option' USING ERRCODE = '22023';
          END IF;

          INSERT INTO public.rsvp_meal_selections (
            wedding_id,
            guest_occasion_rsvp_id,
            meal_option_id,
            quantity
          )
          VALUES (
            p_wedding_id,
            v_rsvp_id,
            v_meal_option_id,
            v_qty
          );

          v_meal_sum := v_meal_sum + v_qty;
        END LOOP;

        IF v_meal_sum <> v_pax THEN
          RAISE EXCEPTION 'meal_sum_mismatch' USING ERRCODE = '22023';
        END IF;
      END IF;

      UPDATE public.guest_occasion_rsvps
      SET status = 'attending',
          attending_pax = v_pax,
          dietary_notes = v_notes,
          responded_at = now(),
          updated_at = now()
      WHERE id = v_rsvp_id;
    END IF;
  END LOOP;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'occasion_id', r.occasion_id,
        'status', r.status,
        'attending_pax', r.attending_pax,
        'max_pax', r.max_pax,
        'dietary_notes', r.dietary_notes,
        'responded_at', r.responded_at,
        'meal_selections', coalesce(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'meal_option_id', s.meal_option_id,
                'quantity', s.quantity
              )
            )
            FROM public.rsvp_meal_selections s
            WHERE s.guest_occasion_rsvp_id = r.id
          ),
          '[]'::jsonb
        )
      )
      ORDER BY o.start_at, o.sort_order, o.id
    ),
    '[]'::jsonb
  )
  INTO v_result
  FROM public.guest_occasion_rsvps r
  JOIN public.occasions o ON o.id = r.occasion_id
  WHERE r.wedding_id = p_wedding_id
    AND r.guest_id = v_guest_id;

  RETURN v_result;
END;
$$;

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
