'use server';
import { z } from 'zod';
import { getWedding } from '@/lib/auth/session';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Json } from '@/lib/supabase/database.types';
import { verifyMedia } from './server';

const required = z.string().trim().min(1);
const photo_media_id = z
  .uuid()
  .nullish()
  .transform((v) => v ?? null);

const entourageItemSchema = z.strictObject({
  id: z.uuid(),
  name: required,
  role: required,
  photo_media_id,
});

const loveStoryItemSchema = z.strictObject({
  id: z.uuid(),
  date_label: required,
  title: required,
  story: required,
  photo_media_id,
});

const idListSchema = z
  .array(z.uuid())
  .refine((ids) => new Set(ids).size === ids.length);

export type EntourageItem = z.infer<typeof entourageItemSchema>;
export type LoveStoryItem = z.infer<typeof loveStoryItemSchema>;

export type CollectionResult<T> =
  | { ok: true; items: T[] }
  | {
      ok: false;
      code: 'validation' | 'media' | 'conflict' | 'error';
      message: string;
      items?: T[];
      latest?: T | null;
    };

type CollectionKey = 'entourage' | 'love_story_items';
type CollectionSpec<T extends { id: string; photo_media_id: string | null }> = {
  collection: CollectionKey;
  mediaCategory: 'entourage' | 'love_story';
  schema: z.ZodType<T>;
};

const ENTOURAGE_SPEC: CollectionSpec<EntourageItem> = {
  collection: 'entourage',
  mediaCategory: 'entourage',
  schema: entourageItemSchema,
};

const LOVE_STORY_SPEC: CollectionSpec<LoveStoryItem> = {
  collection: 'love_story_items',
  mediaCategory: 'love_story',
  schema: loveStoryItemSchema,
};

type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;

function parseList<T>(schema: z.ZodType<T>, raw: unknown): T[] {
  const parsed = z.array(schema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

function isConflictMessage(message: string | undefined) {
  return Boolean(
    message &&
    (message.includes('Collection item changed') ||
      message.includes('Collection item already exists')),
  );
}

async function fetchLatest<T extends { id: string }>(
  db: DB,
  weddingId: string,
  collection: CollectionKey,
  schema: z.ZodType<T>,
  itemId: string,
): Promise<{ items: T[]; latest: T | null }> {
  const { data } = await db
    .from('weddings')
    .select(collection)
    .eq('id', weddingId)
    .single();
  const raw = data ? (data as Record<string, unknown>)[collection] : [];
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

async function saveItem<
  T extends { id: string; photo_media_id: string | null },
>(
  spec: CollectionSpec<T>,
  weddingId: string,
  item: unknown,
  expected: unknown,
): Promise<CollectionResult<T>> {
  const { wedding } = await getWedding(weddingId);
  const parsedItem = spec.schema.safeParse(item);
  if (!parsedItem.success) {
    return {
      ok: false,
      code: 'validation',
      message: 'Please complete all required fields.',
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
  const photoId = parsedItem.data.photo_media_id;
  if (
    photoId &&
    !(await verifyMedia(db, weddingId, spec.mediaCategory, [photoId]))
  ) {
    return {
      ok: false,
      code: 'media',
      message: 'Selected photo is unavailable. Choose another photo.',
    };
  }

  const { data, error } = await db.rpc('save_collection_item', {
    p_wedding_id: weddingId,
    p_collection: spec.collection,
    p_item: parsedItem.data as unknown as Json,
    p_expected: parsedExpected.value as unknown as Json | undefined,
  });

  if (error) {
    if (isConflictMessage(error.message)) {
      const { items, latest } = await fetchLatest(
        db,
        weddingId,
        spec.collection,
        spec.schema,
        parsedItem.data.id,
      );
      return {
        ok: false,
        code: 'conflict',
        message: 'This entry was updated elsewhere. Your draft is still here.',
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

  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(wedding.slug),
  ]);
  return { ok: true, items: parseList(spec.schema, data) };
}

async function deleteItem<
  T extends { id: string; photo_media_id: string | null },
>(
  spec: CollectionSpec<T>,
  weddingId: string,
  itemId: string,
  expected: unknown,
): Promise<CollectionResult<T>> {
  const { wedding } = await getWedding(weddingId);
  const parsedId = z.uuid().safeParse(itemId);
  const parsedExpected = parseExpected(spec.schema, expected);
  if (!parsedId.success || !parsedExpected.ok) {
    return { ok: false, code: 'validation', message: 'Invalid entry id.' };
  }

  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc('delete_collection_item', {
    p_wedding_id: weddingId,
    p_collection: spec.collection,
    p_item_id: parsedId.data,
    p_expected: parsedExpected.value as unknown as Json | undefined,
  });

  if (error) {
    if (isConflictMessage(error.message)) {
      const { items, latest } = await fetchLatest(
        db,
        weddingId,
        spec.collection,
        spec.schema,
        parsedId.data,
      );
      return {
        ok: false,
        code: 'conflict',
        message:
          'This entry was updated elsewhere. Refresh to review before removing.',
        items,
        latest,
      };
    }
    return {
      ok: false,
      code: 'error',
      message: 'Unable to remove this entry right now. Try again.',
    };
  }

  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(wedding.slug),
  ]);
  return { ok: true, items: parseList(spec.schema, data) };
}

async function reorderItems<
  T extends { id: string; photo_media_id: string | null },
>(
  spec: CollectionSpec<T>,
  weddingId: string,
  ids: unknown,
): Promise<CollectionResult<T>> {
  const { wedding } = await getWedding(weddingId);
  const parsedIds = idListSchema.safeParse(ids);
  if (!parsedIds.success) {
    return { ok: false, code: 'validation', message: 'Invalid item order.' };
  }

  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc('reorder_collection_items', {
    p_wedding_id: weddingId,
    p_collection: spec.collection,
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

  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(wedding.slug),
  ]);
  return { ok: true, items: parseList(spec.schema, data) };
}

export async function saveEntourageItem(
  weddingId: string,
  item: unknown,
  expected?: unknown,
) {
  return saveItem(ENTOURAGE_SPEC, weddingId, item, expected);
}

export async function deleteEntourageItem(
  weddingId: string,
  itemId: string,
  expected?: unknown,
) {
  return deleteItem(ENTOURAGE_SPEC, weddingId, itemId, expected);
}

export async function reorderEntourageItems(weddingId: string, ids: string[]) {
  return reorderItems(ENTOURAGE_SPEC, weddingId, ids);
}

export async function saveLoveStoryItem(
  weddingId: string,
  item: unknown,
  expected?: unknown,
) {
  return saveItem(LOVE_STORY_SPEC, weddingId, item, expected);
}

export async function deleteLoveStoryItem(
  weddingId: string,
  itemId: string,
  expected?: unknown,
) {
  return deleteItem(LOVE_STORY_SPEC, weddingId, itemId, expected);
}

export async function reorderLoveStoryItems(weddingId: string, ids: string[]) {
  return reorderItems(LOVE_STORY_SPEC, weddingId, ids);
}
