SET local check_function_bodies = off;

DROP FUNCTION "public"."invitation_wishes"(uuid);

CREATE OR REPLACE FUNCTION public.invitation_public (
  p_slug text
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select to_jsonb(projected) from (
    select w.id,w.slug,w.locale,w.default_timezone,w.hero_media_id,w.logo_media_id,w.og_image_media_id,
      w.opening_cover_enabled,w.logo_adapt_monochrome,w.default_dress_code,w.occasion_labels,
      w.rsvp_deadline,w.wishes_token_only,w.wishes_require_approval,w.published_design_version_id,
      w.partners,w.entourage,w.love_story_items,
      w.gallery_items,w.quote,w.video_embed,d.google_fonts_json,
      case when 'cash_fund_registry'=any(a.features) then w.gifts_config end as gifts_config,
      (select coalesce(jsonb_agg(to_jsonb(metadata)),'[]') from (
        select f.feature_key,f.display_title,f.subtitle,f.nav_label,f.sort_order,f.show_banner,f.banner_media_id
        from public.wedding_features f where f.wedding_id=w.id and f.feature_key=any(a.features)
      ) metadata) as wedding_features
    from public.invitation_availability(p_slug) a join public.weddings w on w.id=a.id
      join public.design_versions d on d.id=w.published_design_version_id
  ) projected
$function$;

CREATE OR REPLACE FUNCTION public.invitation_wishes (
  p_id                uuid,
  p_before_created_at timestamp with time zone DEFAULT NULL::timestamp WITH time zone,
  p_before_id         uuid                     DEFAULT NULL::uuid,
  p_limit             integer                  DEFAULT 15
)
  RETURNS TABLE (
    id                uuid,
    author_name       text,
    message           text,
    couple_reply      text,
    couple_replied_at timestamp with time zone,
    created_at        timestamp with time zone,
    is_attending      boolean
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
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
$function$;

REVOKE ALL ON FUNCTION "public"."invitation_wishes"(uuid, timestamp WITH time zone, uuid, integer) FROM PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."invitation_wishes"(uuid, timestamp WITH time zone, uuid, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."invitation_wishes"(uuid, timestamp WITH time zone, uuid, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."invitation_wishes"(uuid, timestamp WITH time zone, uuid, integer) TO "service_role";
