'use server';
import { refresh } from 'next/cache';
import { z } from 'zod';
import { getWedding } from '@/lib/auth/session';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import {
  informationItem,
  travelBlock,
  type InformationItem,
  type TravelBlock,
} from '@/lib/events/schema';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Json } from '@/lib/supabase/database.types';

export type OccasionSectionResult<T> =
  | { ok: true; items: T[] }
  | {
      ok: false;
      code: 'validation' | 'conflict' | 'error';
      message: string;
      items?: T[];
      latest?: T | null;
    };

type SectionKey = 'information_items' | 'travel_blocks';
type SectionSpec<T extends { id: string }> = {
  section: SectionKey;
  schema: z.ZodType<T>;
};

const INFORMATION_SPEC: SectionSpec<InformationItem> = {
  section: 'information_items',
  schema: informationItem,
};

const TRAVEL_SPEC: SectionSpec<TravelBlock> = {
  section: 'travel_blocks',
  schema: travelBlock,
};

type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;

function parseList<T>(schema: z.ZodType<T>, raw: unknown): T[] {
  const parsed = z.array(schema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

function isConflictMessage(message: string | undefined) {
  return Boolean(
    message &&
    (message.includes('Occasion item changed') ||
      message.includes('Occasion item already exists')),
  );
}

function formatZodIssue(error: z.ZodError) {
  const issue = error.issues[0];
  if (!issue) return 'Please complete all required fields.';
  return issue.message;
}

async function fetchLatest<T extends { id: string }>(
  db: DB,
  weddingId: string,
  occasionId: string,
  section: SectionKey,
  schema: z.ZodType<T>,
  itemId: string,
): Promise<{ items: T[]; latest: T | null }> {
  const { data } = await db
    .from('occasions')
    .select(section)
    .eq('wedding_id', weddingId)
    .eq('id', occasionId)
    .single();
  const raw = data ? (data as Record<string, unknown>)[section] : [];
  const items = parseList(schema, raw);
  const latest = items.find((entry) => entry.id === itemId) ?? null;
  return { items, latest };
}

function parseExpected<T>(
  schema: z.ZodType<T>,
  expected: unknown,
): { ok: true; value: T | undefined } | { ok: false } {
  if (expected === null || expected === undefined) {
    return { ok: true, value: undefined };
  }
  const parsed = schema.safeParse(expected);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false };
}

async function handleMutationError<T extends { id: string }>(
  db: DB,
  spec: SectionSpec<T>,
  weddingId: string,
  occasionId: string,
  itemId: string,
  errorMessage: string | undefined,
  messages: { conflict: string; fallback: string },
): Promise<OccasionSectionResult<T>> {
  if (!isConflictMessage(errorMessage)) {
    return { ok: false, code: 'error', message: messages.fallback };
  }
  const latestState = await fetchLatest(
    db,
    weddingId,
    occasionId,
    spec.section,
    spec.schema,
    itemId,
  );
  return {
    ok: false,
    code: 'conflict',
    message: messages.conflict,
    items: latestState.items,
    latest: latestState.latest,
  };
}

async function saveSectionItem<T extends { id: string }>(
  spec: SectionSpec<T>,
  weddingId: string,
  occasionId: string,
  item: unknown,
  expected: unknown,
): Promise<OccasionSectionResult<T>> {
  const { wedding } = await getWedding(weddingId);
  const parsedOccasionId = z.uuid().safeParse(occasionId);
  if (!parsedOccasionId.success) {
    return { ok: false, code: 'validation', message: 'Invalid event id.' };
  }
  const parsedItem = spec.schema.safeParse(item);
  if (!parsedItem.success) {
    return {
      ok: false,
      code: 'validation',
      message: formatZodIssue(parsedItem.error),
    };
  }
  const parsedExpected = parseExpected(spec.schema, expected);
  if (!parsedExpected.ok) {
    return {
      ok: false,
      code: 'validation',
      message: 'Invalid previous entry snapshot.',
    };
  }

  const db = await createSupabaseServerClient();
  const rpcResult = await db.rpc('save_occasion_section_item', {
    p_wedding_id: weddingId,
    p_occasion_id: parsedOccasionId.data,
    p_section: spec.section,
    p_item: parsedItem.data as unknown as Json,
    p_expected: parsedExpected.value as unknown as Json | undefined,
  });

  if (rpcResult.error) {
    return handleMutationError(
      db,
      spec,
      weddingId,
      parsedOccasionId.data,
      parsedItem.data.id,
      rpcResult.error.message,
      {
        conflict: 'This entry was updated elsewhere. Your draft is still here.',
        fallback:
          'Unable to save right now. Check your connection and try again.',
      },
    );
  }

  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(wedding.slug),
  ]);
  refresh();
  return { ok: true, items: parseList(spec.schema, rpcResult.data) };
}

async function deleteSectionItem<T extends { id: string }>(
  spec: SectionSpec<T>,
  weddingId: string,
  occasionId: string,
  itemId: string,
  expected: unknown,
): Promise<OccasionSectionResult<T>> {
  const { wedding } = await getWedding(weddingId);
  const parsedOccasionId = z.uuid().safeParse(occasionId);
  const parsedId = z.uuid().safeParse(itemId);
  const parsedExpected = parseExpected(spec.schema, expected);
  if (!parsedOccasionId.success || !parsedId.success || !parsedExpected.ok) {
    return { ok: false, code: 'validation', message: 'Invalid entry id.' };
  }

  const db = await createSupabaseServerClient();
  const rpcResult = await db.rpc('delete_occasion_section_item', {
    p_wedding_id: weddingId,
    p_occasion_id: parsedOccasionId.data,
    p_section: spec.section,
    p_item_id: parsedId.data,
    p_expected: parsedExpected.value as unknown as Json | undefined,
  });

  if (rpcResult.error) {
    return handleMutationError(
      db,
      spec,
      weddingId,
      parsedOccasionId.data,
      parsedId.data,
      rpcResult.error.message,
      {
        conflict:
          'This entry was updated elsewhere. Refresh to review before removing.',
        fallback: 'Unable to remove this entry right now. Try again.',
      },
    );
  }

  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(wedding.slug),
  ]);
  refresh();
  return { ok: true, items: parseList(spec.schema, rpcResult.data) };
}

export async function saveOccasionInformationItem(
  weddingId: string,
  occasionId: string,
  item: unknown,
  expected?: unknown,
) {
  return saveSectionItem(
    INFORMATION_SPEC,
    weddingId,
    occasionId,
    item,
    expected,
  );
}

export async function deleteOccasionInformationItem(
  weddingId: string,
  occasionId: string,
  itemId: string,
  expected?: unknown,
) {
  return deleteSectionItem(
    INFORMATION_SPEC,
    weddingId,
    occasionId,
    itemId,
    expected,
  );
}

export async function saveOccasionTravelBlock(
  weddingId: string,
  occasionId: string,
  item: unknown,
  expected?: unknown,
) {
  return saveSectionItem(TRAVEL_SPEC, weddingId, occasionId, item, expected);
}

export async function deleteOccasionTravelBlock(
  weddingId: string,
  occasionId: string,
  itemId: string,
  expected?: unknown,
) {
  return deleteSectionItem(
    TRAVEL_SPEC,
    weddingId,
    occasionId,
    itemId,
    expected,
  );
}
