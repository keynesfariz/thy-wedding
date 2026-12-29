'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { getWedding } from '@/lib/auth/session';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import { rundownItem, type RundownItem } from '@/lib/events/schema';
import type { Json } from '@/lib/supabase/database.types';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const idListSchema = z
  .array(z.uuid())
  .refine((ids) => new Set(ids).size === ids.length);

type RundownResult =
  | { ok: true; items: RundownItem[] }
  | {
      ok: false;
      code: 'validation' | 'conflict' | 'error';
      message: string;
      items?: RundownItem[];
      latest?: RundownItem | null;
    };

type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;

function parseList(raw: unknown): RundownItem[] {
  const parsed = z.array(rundownItem).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

function isConflictMessage(message: string | undefined) {
  return Boolean(
    message &&
    (message.includes('Rundown item changed') ||
      message.includes('Rundown item already exists')),
  );
}

async function fetchLatest(
  db: DB,
  weddingId: string,
  occasionId: string,
  itemId: string,
): Promise<{ items: RundownItem[]; latest: RundownItem | null }> {
  const { data } = await db
    .from('occasions')
    .select('rundown_items')
    .eq('wedding_id', weddingId)
    .eq('id', occasionId)
    .single();
  const items = parseList(data?.rundown_items);
  const latest = items.find((entry) => entry.id === itemId) ?? null;
  return { items, latest };
}

function parseExpected(
  expected: unknown,
): { ok: true; value: RundownItem | undefined } | { ok: false } {
  if (expected === null || expected === undefined) {
    return { ok: true, value: undefined };
  }
  const parsed = rundownItem.safeParse(expected);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false };
}

function finalizeWrite(
  weddingId: string,
  slug: string,
  data: unknown,
): RundownResult {
  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(slug),
  ]);
  refresh();
  return { ok: true, items: parseList(data) };
}

export async function saveRundownItem(
  weddingId: string,
  occasionId: string,
  item: unknown,
  expected?: unknown,
): Promise<RundownResult> {
  const { wedding } = await getWedding(weddingId);
  const parsedOccasion = z.uuid().safeParse(occasionId);
  const parsedItem = rundownItem.safeParse(item);
  const parsedExpected = parseExpected(expected);
  if (!parsedOccasion.success || !parsedItem.success || !parsedExpected.ok) {
    return {
      ok: false,
      code: 'validation',
      message: 'Please enter a title and valid start time.',
    };
  }

  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc('save_occasion_rundown_item', {
    p_wedding_id: weddingId,
    p_occasion_id: parsedOccasion.data,
    p_item: parsedItem.data as unknown as Json,
    p_expected: parsedExpected.value as unknown as Json | undefined,
  });

  if (error) {
    if (isConflictMessage(error.message)) {
      const { items, latest } = await fetchLatest(
        db,
        weddingId,
        parsedOccasion.data,
        parsedItem.data.id,
      );
      return {
        ok: false,
        code: 'conflict',
        message:
          'This activity was updated elsewhere. Your draft is still here.',
        items,
        latest,
      };
    }
    return {
      ok: false,
      code: 'error',
      message: 'Unable to save right now. Check your connection and try again.',
    };
  }

  return finalizeWrite(weddingId, wedding.slug, data);
}

export async function deleteRundownItem(
  weddingId: string,
  occasionId: string,
  itemId: string,
  expected?: unknown,
): Promise<RundownResult> {
  const { wedding } = await getWedding(weddingId);
  const parsedOccasion = z.uuid().safeParse(occasionId);
  const parsedId = z.uuid().safeParse(itemId);
  const parsedExpected = parseExpected(expected);
  if (!parsedOccasion.success || !parsedId.success || !parsedExpected.ok) {
    return { ok: false, code: 'validation', message: 'Invalid activity id.' };
  }

  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc('delete_occasion_rundown_item', {
    p_wedding_id: weddingId,
    p_occasion_id: parsedOccasion.data,
    p_item_id: parsedId.data,
    p_expected: parsedExpected.value as unknown as Json | undefined,
  });

  if (error) {
    if (isConflictMessage(error.message)) {
      const { items, latest } = await fetchLatest(
        db,
        weddingId,
        parsedOccasion.data,
        parsedId.data,
      );
      return {
        ok: false,
        code: 'conflict',
        message:
          'This activity was updated elsewhere. Refresh to review before removing.',
        items,
        latest,
      };
    }
    return {
      ok: false,
      code: 'error',
      message: 'Unable to remove this activity right now. Try again.',
    };
  }

  return finalizeWrite(weddingId, wedding.slug, data);
}

export async function reorderRundownItems(
  weddingId: string,
  occasionId: string,
  ids: string[],
): Promise<RundownResult> {
  const { wedding } = await getWedding(weddingId);
  const parsedOccasion = z.uuid().safeParse(occasionId);
  const parsedIds = idListSchema.safeParse(ids);
  if (!parsedOccasion.success || !parsedIds.success) {
    return {
      ok: false,
      code: 'validation',
      message: 'Invalid activity order.',
    };
  }

  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc('reorder_occasion_rundown_items', {
    p_wedding_id: weddingId,
    p_occasion_id: parsedOccasion.data,
    p_ids: parsedIds.data,
  });

  if (error) {
    return {
      ok: false,
      code: 'error',
      message:
        'Unable to save order right now. Your previous order was restored.',
    };
  }

  return finalizeWrite(weddingId, wedding.slug, data);
}
