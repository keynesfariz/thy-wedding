-- Server-only read projections. Keep the publication and feature checks identical
-- for the HTTP gate and for the actual page.
create function public.invitation_availability(p_slug text)
returns table(id uuid, features text[]) language sql stable security invoker set search_path='' as $$
  select w.id, array(select f.feature_key from public.wedding_features f
    where f.wedding_id=w.id and f.enabled and (not f.is_paid_feature or f.billing_status='paid'))
  from public.weddings w where w.slug=p_slug and w.status='published'
    and w.published_design_version_id is not null
$$;

create function public.invitation_public(p_slug text)
returns jsonb language sql stable security invoker set search_path='' as $$
  select to_jsonb(projected) from (
    select w.id,w.slug,w.locale,w.default_timezone,w.hero_media_id,w.logo_media_id,w.og_image_media_id,
      w.opening_cover_enabled,w.logo_adapt_monochrome,w.default_dress_code,w.occasion_labels,
      w.rsvp_deadline,w.wishes_token_only,w.wishes_require_approval,w.published_design_version_id,
      w.partners,w.entourage,w.love_story_items,
      w.gallery_items,w.quote,w.video_embed,d.google_fonts_json,d.theme_config_json,
      case when 'cash_fund_registry'=any(a.features) then w.gifts_config end as gifts_config,
      (select coalesce(jsonb_agg(to_jsonb(metadata)),'[]') from (
        select f.feature_key,f.display_title,f.subtitle,f.nav_label,f.sort_order,f.show_banner,f.banner_media_id
        from public.wedding_features f where f.wedding_id=w.id and f.feature_key=any(a.features)
      ) metadata) as wedding_features
    from public.invitation_availability(p_slug) a join public.weddings w on w.id=a.id
      join public.design_versions d on d.id=w.published_design_version_id
  ) projected
$$;

-- With a token, only return additions to the public shell. An unknown token
-- yields no row, even when there are public occasions.
create function public.invitation_details(p_id uuid,p_token text default null)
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

-- A server-only membership hint, never an authorization decision.
create function public.invitation_fingerprints(p_id uuid,p_salt text)
returns text[] language sql stable security invoker set search_path='' as $$
  select array(select encode(sha256(convert_to(p_salt || g.rsvp_token,'UTF8')),'hex')
    from public.guests g join public.weddings w on g.wedding_id=w.id
    where w.id=p_id and w.status='published' and w.published_design_version_id is not null)
$$;

create function public.invitation_media(p_id uuid,p_assets uuid[])
returns table(id uuid,storage_path text) language sql stable security invoker set search_path='' as $$
  select m.id,m.storage_path from public.media_assets m join public.weddings w on w.id=m.wedding_id
  where w.id=p_id and w.status='published' and w.published_design_version_id is not null
    and m.id=any(p_assets) and m.bucket_id='wedding-media' and m.status='ready' and m.category<>'ai_reference'
$$;

create function public.invitation_wishes(
  p_id uuid,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 15
)
returns table(
  id uuid,
  author_name text,
  message text,
  couple_reply text,
  couple_replied_at timestamptz,
  created_at timestamptz,
  is_attending boolean
)
language sql stable security invoker set search_path='' as $$
  select
    s.id,
    s.author_name,
    s.message,
    s.couple_reply,
    s.couple_replied_at,
    s.created_at,
    exists(
      select 1
      from public.guest_occasion_rsvps r
      where r.wedding_id = s.wedding_id
        and r.guest_id = s.guest_id
        and r.status = 'attending'
    ) as is_attending
  from public.wishes s
  join public.weddings w on w.id = s.wedding_id
  where w.id = p_id
    and w.status = 'published'
    and w.published_design_version_id is not null
    and s.moderation_status = 'approved'
    and (
      p_before_created_at is null
      or p_before_id is null
      or (s.created_at, s.id) < (p_before_created_at, p_before_id)
    )
  order by s.created_at desc, s.id desc
  limit least(greatest(coalesce(p_limit, 15), 1), 16)
$$;

create function public.invitation_css(p_version uuid)
returns table(sanitized_css text,sanitizer_version text)
language sql stable security invoker set search_path='' as $$
  select d.sanitized_css,d.sanitizer_version from public.design_versions d
  where d.id=p_version and (
    exists(select from public.public_gallery_designs g where g.design_version_id=d.id)
    or exists(select from public.weddings w where w.published_design_version_id=d.id and w.status='published'))
$$;

revoke execute on function public.invitation_availability(text),public.invitation_public(text),
  public.invitation_details(uuid,text),public.invitation_fingerprints(uuid,text),
  public.invitation_media(uuid,uuid[]),public.invitation_wishes(uuid,timestamptz,uuid,integer),public.invitation_css(uuid)
from public,anon,authenticated;
grant execute on function public.invitation_availability(text),public.invitation_public(text),
  public.invitation_details(uuid,text),public.invitation_fingerprints(uuid,text),
  public.invitation_media(uuid,uuid[]),public.invitation_wishes(uuid,timestamptz,uuid,integer),public.invitation_css(uuid)
to service_role;
