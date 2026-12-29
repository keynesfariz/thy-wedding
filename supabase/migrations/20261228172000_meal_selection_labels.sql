-- Include meal option labels on retained meal_selections in invitation_details
-- so inactive previously selected meals still display cleanly in Guest RSVP views
-- while remaining excluded from active meal_options.

create or replace function public.invitation_details(p_id uuid,p_token text default null)
returns jsonb language sql stable security invoker set search_path='' as $$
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
              'quantity', s.quantity,
              'label', m.label
            )
            order by m.sort_order, m.id
          )
          from public.rsvp_meal_selections s
          join public.occasion_meal_options m on m.id = s.meal_option_id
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
