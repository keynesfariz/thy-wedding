import { cache } from 'react';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { home, referenced } from '@/lib/invitation/public';
import { mediaUrls } from '@/lib/invitation/details';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';

export const draftWedding = cache(async (id: string): Promise<Wedding> => {
  await requireUser();
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createSupabaseServerClient();
  const { data: row } = await db
    .from('weddings')
    .select(
      `
 id,slug,locale,default_timezone,hero_media_id,logo_media_id,og_image_media_id,
 opening_cover_enabled,logo_adapt_monochrome,default_dress_code,occasion_labels,
 rsvp_deadline,wishes_token_only,wishes_require_approval,primary_countdown_occasion_id,
 partners,entourage,love_story_items,gallery_items,quote,video_embed,gifts_config`,
    )
    .eq('id', id)
    .maybeSingle()
    .throwOnError();
  if (!row) notFound();
  const [settings, events, questions] = await Promise.all([
    db
      .from('wedding_features')
      .select(
        'feature_key,display_title,subtitle,nav_label,sort_order,show_banner,banner_media_id',
      )
      .eq('wedding_id', id)
      .eq('enabled', true)
      .throwOnError(),
    db
      .from('occasions')
      .select('*')
      .eq('wedding_id', id)
      .order('start_at')
      .order('sort_order')
      .order('id')
      .throwOnError(),
    db
      .from('faqs')
      .select('id,occasion_id,question,answer,category,sort_order')
      .eq('wedding_id', id)
      .order('sort_order')
      .order('id')
      .throwOnError(),
  ]);
  const features = Object.fromEntries(
    settings.data.map((f) => [f.feature_key, f]),
  );
  const wedding: Omit<Wedding, 'media'> = {
    ...row,
    ...home(row, features),
    features,
    locale: row.locale === 'en' ? 'en' : 'id',
    occasions: events.data,
    faqs: questions.data,
    fonts: [],
  };
  return { ...wedding, media: await mediaUrls(id, referenced(wedding), db) };
});
