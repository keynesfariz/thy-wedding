'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { getWedding } from '@/lib/auth/session';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import {
  guestInputSchema,
  importBatchSchema,
  markSentSchema,
  whatsappTemplateSchema,
} from '@/lib/guests/schema';
import { generateRsvpToken } from '@/lib/guests/token';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type ParsedGuestInput = z.infer<typeof guestInputSchema>;

const MAX_TOKEN_ATTEMPTS = 5;

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  );
}

function formatActionError(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? 'Invalid input.';
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Could not save. Refresh and try again.';
}

async function verifyWeddingOccasions(
  db: DB,
  weddingId: string,
  occasionIds: string[],
): Promise<void> {
  const uniqueIds = Array.from(new Set(occasionIds));
  if (uniqueIds.length === 0) return;
  const { data } = await db
    .from('occasions')
    .select('id')
    .eq('wedding_id', weddingId)
    .in('id', uniqueIds)
    .throwOnError();
  if (data.length !== uniqueIds.length) {
    throw new Error('Selected Occasion does not belong to this wedding.');
  }
}

async function insertGuestWithUniqueToken(
  db: DB,
  weddingId: string,
  input: ParsedGuestInput,
): Promise<{ id: string; rsvp_token: string }> {
  for (let attempt = 0; attempt < MAX_TOKEN_ATTEMPTS; attempt += 1) {
    const token = generateRsvpToken();
    const { data, error } = await db
      .from('guests')
      .insert({
        wedding_id: weddingId,
        display_name: input.display_name,
        phone: input.phone,
        group_label: input.group_label,
        rsvp_token: token,
      })
      .select('id,rsvp_token')
      .single();
    if (!error && data) return data;
    if (!isUniqueViolation(error)) throw error;
  }
  throw new Error('Could not generate a unique RSVP Token. Try again.');
}

async function updateTokenWithRetry(
  db: DB,
  weddingId: string,
  guestId: string,
): Promise<string> {
  for (let attempt = 0; attempt < MAX_TOKEN_ATTEMPTS; attempt += 1) {
    const token = generateRsvpToken();
    const { data, error } = await db
      .from('guests')
      .update({ rsvp_token: token })
      .eq('wedding_id', weddingId)
      .eq('id', guestId)
      .select('rsvp_token')
      .single();
    if (!error && data) return data.rsvp_token;
    if (!isUniqueViolation(error)) throw error;
  }
  throw new Error('Could not generate a unique RSVP Token. Try again.');
}

async function syncGuestOccasions(
  db: DB,
  weddingId: string,
  guestId: string,
  desired: ParsedGuestInput['occasions'],
): Promise<void> {
  const { data: existing } = await db
    .from('guest_occasion_rsvps')
    .select('id,occasion_id,max_pax,attending_pax')
    .eq('wedding_id', weddingId)
    .eq('guest_id', guestId)
    .throwOnError();

  const existingByOccasion = new Map(existing.map((r) => [r.occasion_id, r]));
  const desiredIds = new Set(desired.map((d) => d.occasion_id));

  for (const item of desired) {
    const current = existingByOccasion.get(item.occasion_id);
    if (
      current &&
      current.attending_pax !== null &&
      item.max_pax < current.attending_pax
    ) {
      throw new Error(
        `Cannot lower max pax below confirmed attending pax (${current.attending_pax}).`,
      );
    }
  }

  const toDelete = existing
    .filter((r) => !desiredIds.has(r.occasion_id))
    .map((r) => r.id);
  if (toDelete.length > 0) {
    await db
      .from('guest_occasion_rsvps')
      .delete()
      .eq('wedding_id', weddingId)
      .in('id', toDelete)
      .throwOnError();
  }

  const toInsert = desired
    .filter((d) => !existingByOccasion.has(d.occasion_id))
    .map((d) => ({
      wedding_id: weddingId,
      guest_id: guestId,
      occasion_id: d.occasion_id,
      max_pax: d.max_pax,
    }));
  if (toInsert.length > 0) {
    await db.from('guest_occasion_rsvps').insert(toInsert).throwOnError();
  }

  const toUpdate = desired.filter((d) => {
    const current = existingByOccasion.get(d.occasion_id);
    return current && current.max_pax !== d.max_pax;
  });
  for (const item of toUpdate) {
    const current = existingByOccasion.get(item.occasion_id)!;
    await db
      .from('guest_occasion_rsvps')
      .update({ max_pax: item.max_pax })
      .eq('wedding_id', weddingId)
      .eq('id', current.id)
      .throwOnError();
  }
}

export async function createGuestAction(
  weddingId: string,
  input: unknown,
): Promise<{ id?: string; error?: string }> {
  await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  try {
    const parsed = guestInputSchema.parse(input);
    await verifyWeddingOccasions(
      db,
      weddingId,
      parsed.occasions.map((o) => o.occasion_id),
    );
    const created = await insertGuestWithUniqueToken(db, weddingId, parsed);
    if (parsed.occasions.length > 0) {
      await db
        .from('guest_occasion_rsvps')
        .insert(
          parsed.occasions.map((o) => ({
            wedding_id: weddingId,
            guest_id: created.id,
            occasion_id: o.occasion_id,
            max_pax: o.max_pax,
          })),
        )
        .throwOnError();
    }
    invalidateImmediate(cacheTags.wedding(weddingId));
    refresh();
    return { id: created.id };
  } catch (error) {
    return { error: formatActionError(error) };
  }
}

export async function updateGuestAction(
  weddingId: string,
  guestId: string,
  input: unknown,
): Promise<{ error?: string }> {
  await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  try {
    const id = z.uuid().parse(guestId);
    const parsed = guestInputSchema.parse(input);
    await verifyWeddingOccasions(
      db,
      weddingId,
      parsed.occasions.map((o) => o.occasion_id),
    );
    await db
      .from('guests')
      .update({
        display_name: parsed.display_name,
        phone: parsed.phone,
        group_label: parsed.group_label,
      })
      .eq('wedding_id', weddingId)
      .eq('id', id)
      .select('id')
      .single()
      .throwOnError();
    await syncGuestOccasions(db, weddingId, id, parsed.occasions);
    invalidateImmediate([
      cacheTags.wedding(weddingId),
      cacheTags.weddingWishes(weddingId),
    ]);
    refresh();
    return {};
  } catch (error) {
    return { error: formatActionError(error) };
  }
}

export async function deleteGuestAction(
  weddingId: string,
  guestId: string,
): Promise<{ error?: string }> {
  await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  try {
    const id = z.uuid().parse(guestId);
    await db
      .from('guests')
      .delete()
      .eq('wedding_id', weddingId)
      .eq('id', id)
      .select('id')
      .single()
      .throwOnError();
    invalidateImmediate([
      cacheTags.wedding(weddingId),
      cacheTags.weddingWishes(weddingId),
    ]);
    refresh();
    return {};
  } catch (error) {
    return { error: formatActionError(error) };
  }
}

export async function regenerateTokenAction(
  weddingId: string,
  guestId: string,
): Promise<{ token?: string; error?: string }> {
  await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  try {
    const id = z.uuid().parse(guestId);
    const token = await updateTokenWithRetry(db, weddingId, id);
    invalidateImmediate(cacheTags.wedding(weddingId));
    refresh();
    return { token };
  } catch (error) {
    return { error: formatActionError(error) };
  }
}

export async function toggleInvitationSentAction(
  weddingId: string,
  guestId: string,
  sent: boolean,
): Promise<{ error?: string }> {
  await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  try {
    const parsed = markSentSchema.parse({ guestId, sent });
    await db
      .from('guests')
      .update({
        invitation_sent_at: parsed.sent ? new Date().toISOString() : null,
      })
      .eq('wedding_id', weddingId)
      .eq('id', parsed.guestId)
      .select('id')
      .single()
      .throwOnError();
    refresh();
    return {};
  } catch (error) {
    return { error: formatActionError(error) };
  }
}

export async function saveWhatsappTemplateAction(
  weddingId: string,
  template: string,
): Promise<{ error?: string }> {
  await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  try {
    const parsed = whatsappTemplateSchema.parse(template);
    await db
      .from('weddings')
      .update({ whatsapp_template: parsed })
      .eq('id', weddingId)
      .select('id')
      .single()
      .throwOnError();
    refresh();
    return {};
  } catch (error) {
    return { error: formatActionError(error) };
  }
}

export async function importGuestsBatchAction(
  weddingId: string,
  rows: unknown,
): Promise<{ importedCount?: number; error?: string }> {
  await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  try {
    const parsed = importBatchSchema.parse(rows);
    const allOccasionIds = parsed.flatMap((row) =>
      row.occasions.map((o) => o.occasion_id),
    );
    await verifyWeddingOccasions(db, weddingId, allOccasionIds);

    const rsvpInserts: Array<{
      wedding_id: string;
      guest_id: string;
      occasion_id: string;
      max_pax: number;
    }> = [];

    for (const row of parsed) {
      const created = await insertGuestWithUniqueToken(db, weddingId, row);
      for (const occ of row.occasions) {
        rsvpInserts.push({
          wedding_id: weddingId,
          guest_id: created.id,
          occasion_id: occ.occasion_id,
          max_pax: occ.max_pax,
        });
      }
    }

    if (rsvpInserts.length > 0) {
      await db.from('guest_occasion_rsvps').insert(rsvpInserts).throwOnError();
    }

    invalidateImmediate(cacheTags.wedding(weddingId));
    refresh();
    return { importedCount: parsed.length };
  } catch (error) {
    return { error: formatActionError(error) };
  }
}
