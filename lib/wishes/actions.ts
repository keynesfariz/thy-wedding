'use server';

import { getWedding } from '@/lib/auth/session';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  WISH_REPLY_MAX_LENGTH,
  countCodePoints,
  sanitizeCoupleReply,
  wishDeleteSchema,
  wishModerationSchema,
  wishReplySchema,
  wishSettingsSchema,
} from './moderation';

type ActionResult = { ok: true } | { ok: false; error: string };
type ReplyActionResult =
  | { ok: true; coupleReply: string | null; coupleRepliedAt: string | null }
  | { ok: false; error: string };

export async function updateWishSettings(
  weddingId: string,
  input: unknown,
): Promise<ActionResult> {
  await getWedding(weddingId);
  const parsed = wishSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const db = await createSupabaseServerClient();
  if (parsed.data.wishes_token_only === true) {
    const { data: feature } = await db
      .from('wedding_features')
      .select('enabled')
      .eq('wedding_id', weddingId)
      .eq('feature_key', 'smart_rsvp')
      .maybeSingle();
    if (!feature?.enabled) {
      return {
        ok: false,
        error:
          'Enable Smart RSVP in Billing & Features to restrict Wishes to personal invitation links.',
      };
    }
  }

  const { error } = await db
    .from('weddings')
    .update(parsed.data)
    .eq('id', weddingId);
  if (error) {
    return {
      ok: false,
      error: 'Could not save Wishes settings. Try again.',
    };
  }

  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingWishes(weddingId),
  ]);
  return { ok: true };
}

export async function moderateWish(
  weddingId: string,
  input: unknown,
): Promise<ActionResult> {
  await getWedding(weddingId);
  const parsed = wishModerationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from('wishes')
    .update({ moderation_status: parsed.data.status })
    .eq('id', parsed.data.wishId)
    .eq('wedding_id', weddingId)
    .select('id,moderation_status')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: 'Wish not found or could not be updated.' };
  }

  invalidateImmediate(cacheTags.weddingWishes(weddingId));
  return { ok: true };
}

export async function deleteWish(
  weddingId: string,
  input: unknown,
): Promise<ActionResult> {
  await getWedding(weddingId);
  const parsed = wishDeleteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from('wishes')
    .delete()
    .eq('id', parsed.data.wishId)
    .eq('wedding_id', weddingId)
    .select('id')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: 'Wish not found or could not be deleted.' };
  }

  invalidateImmediate(cacheTags.weddingWishes(weddingId));
  return { ok: true };
}

export async function saveCoupleReply(
  weddingId: string,
  input: unknown,
): Promise<ReplyActionResult> {
  await getWedding(weddingId);
  const parsed = wishReplySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const cleaned = sanitizeCoupleReply(parsed.data.reply);
  if (cleaned !== null && countCodePoints(cleaned) > WISH_REPLY_MAX_LENGTH) {
    return {
      ok: false,
      error: `Couple reply must be at most ${WISH_REPLY_MAX_LENGTH} characters.`,
    };
  }

  const coupleRepliedAt = cleaned === null ? null : new Date().toISOString();
  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from('wishes')
    .update({
      couple_reply: cleaned,
      couple_replied_at: coupleRepliedAt,
    })
    .eq('id', parsed.data.wishId)
    .eq('wedding_id', weddingId)
    .select('id,couple_reply,couple_replied_at')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: 'Wish not found or reply could not be saved.' };
  }

  invalidateImmediate(cacheTags.weddingWishes(weddingId));
  return {
    ok: true,
    coupleReply: data.couple_reply,
    coupleRepliedAt: data.couple_replied_at,
  };
}
