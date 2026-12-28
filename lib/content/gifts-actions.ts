'use server';

import { z } from 'zod';
import { getWedding } from '@/lib/auth/session';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Json } from '@/lib/supabase/database.types';
import { verifyMedia } from './server';
import {
  extractFieldErrors,
  giftAccountSchema,
  normalizeGiftConfig,
  qrisMediaSchema,
  shippingAddressSchema,
  wishlistItemSchema,
  type GiftAccount,
  type GiftConfig,
  type ShippingAddress,
  type WishlistItem,
} from './gifts-schema';

export type GiftActionResult =
  | { ok: true; config: GiftConfig }
  | {
      ok: false;
      code: 'validation' | 'stale' | 'media' | 'error';
      error: string;
      fieldErrors?: Record<string, string>;
      latestConfig?: GiftConfig;
    };

type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function fetchLatestGiftsConfig(db: DB, weddingId: string) {
  const { data } = await db
    .from('weddings')
    .select('gifts_config')
    .eq('id', weddingId)
    .single();
  return data ? normalizeGiftConfig(data.gifts_config) : undefined;
}

function isStaleRpcError(message: string | undefined) {
  return (
    message?.includes('Gift item changed') ||
    message?.includes('Gift settings changed')
  );
}

async function finalizeMutation(
  db: DB,
  weddingId: string,
  slug: string,
  rpcResult: { data: Json | null; error: { message?: string } | null },
  staleMessage: string,
  fallbackMessage: string,
): Promise<GiftActionResult> {
  if (rpcResult.error) {
    if (isStaleRpcError(rpcResult.error.message)) {
      const latestConfig = await fetchLatestGiftsConfig(db, weddingId);
      return { ok: false, code: 'stale', error: staleMessage, latestConfig };
    }
    return { ok: false, code: 'error', error: fallbackMessage };
  }
  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(slug),
  ]);
  return { ok: true, config: normalizeGiftConfig(rpcResult.data) };
}

export async function saveGiftAccountAction(
  weddingId: string,
  input: { item: unknown; expected: GiftAccount | null },
): Promise<GiftActionResult> {
  const { wedding } = await getWedding(weddingId);
  const parsed = giftAccountSchema.safeParse(input.item);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'validation',
      error: 'Complete all required account fields.',
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }
  const db = await createSupabaseServerClient();
  const result = await db.rpc('save_gift_collection_item', {
    p_wedding_id: weddingId,
    p_collection: 'accounts',
    p_item_id: parsed.data.id,
    p_expected: (input.expected ?? null) as Json,
    p_item: parsed.data as unknown as Json,
  });
  return finalizeMutation(
    db,
    weddingId,
    wedding.slug,
    result,
    'This account was changed by someone else. Review the latest saved details or overwrite with your changes.',
    'Unable to save this account. Refresh and check your permissions.',
  );
}

export async function removeGiftAccountAction(
  weddingId: string,
  input: { itemId: string; expected: GiftAccount },
): Promise<GiftActionResult> {
  const { wedding } = await getWedding(weddingId);
  const idCheck = z.uuid().safeParse(input.itemId);
  if (!idCheck.success) {
    return { ok: false, code: 'validation', error: 'Invalid account ID.' };
  }
  const db = await createSupabaseServerClient();
  const result = await db.rpc('save_gift_collection_item', {
    p_wedding_id: weddingId,
    p_collection: 'accounts',
    p_item_id: idCheck.data,
    p_expected: input.expected as unknown as Json,
    p_item: null as unknown as Json,
  });
  return finalizeMutation(
    db,
    weddingId,
    wedding.slug,
    result,
    'This account was already updated by someone else. Refreshing the latest list.',
    'Unable to remove this account. Refresh and try again.',
  );
}

export async function saveWishlistItemAction(
  weddingId: string,
  input: { item: unknown; expected: WishlistItem | null },
): Promise<GiftActionResult> {
  const { wedding } = await getWedding(weddingId);
  const parsed = wishlistItemSchema.safeParse(input.item);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'validation',
      error: 'Complete all required gift fields and use an HTTPS link.',
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }
  const db = await createSupabaseServerClient();
  if (
    parsed.data.photo_media_id &&
    !(await verifyMedia(db, weddingId, 'wishlist', [
      parsed.data.photo_media_id,
    ]))
  ) {
    return {
      ok: false,
      code: 'media',
      error: 'The selected image is unavailable. Refresh and choose another.',
    };
  }
  const result = await db.rpc('save_gift_collection_item', {
    p_wedding_id: weddingId,
    p_collection: 'wishlist_items',
    p_item_id: parsed.data.id,
    p_expected: (input.expected ?? null) as Json,
    p_item: parsed.data as unknown as Json,
  });
  return finalizeMutation(
    db,
    weddingId,
    wedding.slug,
    result,
    'This gift item was changed by someone else. Review the latest saved details or overwrite with your changes.',
    'Unable to save this gift item. Refresh and check your permissions.',
  );
}

export async function removeWishlistItemAction(
  weddingId: string,
  input: { itemId: string; expected: WishlistItem },
): Promise<GiftActionResult> {
  const { wedding } = await getWedding(weddingId);
  const idCheck = z.uuid().safeParse(input.itemId);
  if (!idCheck.success) {
    return { ok: false, code: 'validation', error: 'Invalid gift item ID.' };
  }
  const db = await createSupabaseServerClient();
  const result = await db.rpc('save_gift_collection_item', {
    p_wedding_id: weddingId,
    p_collection: 'wishlist_items',
    p_item_id: idCheck.data,
    p_expected: input.expected as unknown as Json,
    p_item: null as unknown as Json,
  });
  return finalizeMutation(
    db,
    weddingId,
    wedding.slug,
    result,
    'This gift item was already updated by someone else. Refreshing the latest list.',
    'Unable to remove this gift item. Refresh and try again.',
  );
}

export async function saveShippingAddressAction(
  weddingId: string,
  input: { address: unknown; expected: ShippingAddress | null },
): Promise<GiftActionResult> {
  const { wedding } = await getWedding(weddingId);
  const parsed =
    input.address === null
      ? { success: true as const, data: null }
      : shippingAddressSchema.safeParse(input.address);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'validation',
      error: 'Complete all required shipping address fields.',
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }
  const db = await createSupabaseServerClient();
  const result = await db.rpc('save_gift_field', {
    p_wedding_id: weddingId,
    p_field: 'shipping_address',
    p_expected: (input.expected ?? null) as Json,
    p_value: (parsed.data ?? null) as Json,
  });
  return finalizeMutation(
    db,
    weddingId,
    wedding.slug,
    result,
    'The shipping address was changed by someone else. Review the latest details or overwrite with your changes.',
    'Unable to save shipping address. Refresh and try again.',
  );
}

export async function saveQrisMediaAction(
  weddingId: string,
  input: { qrisMediaId: unknown; expected: string | null },
): Promise<GiftActionResult> {
  const { wedding } = await getWedding(weddingId);
  const parsed = qrisMediaSchema.safeParse(input.qrisMediaId);
  if (!parsed.success) {
    return { ok: false, code: 'validation', error: 'Invalid QRIS image ID.' };
  }
  const db = await createSupabaseServerClient();
  if (
    parsed.data &&
    !(await verifyMedia(db, weddingId, 'qris', [parsed.data]))
  ) {
    return {
      ok: false,
      code: 'media',
      error: 'The selected QRIS image is unavailable. Refresh and try again.',
    };
  }
  const result = await db.rpc('save_gift_field', {
    p_wedding_id: weddingId,
    p_field: 'qris_media_id',
    p_expected: (input.expected ?? null) as Json,
    p_value: (parsed.data ?? null) as Json,
  });
  return finalizeMutation(
    db,
    weddingId,
    wedding.slug,
    result,
    'The QRIS image was changed by someone else. Review the latest image or overwrite with your selection.',
    'Unable to save QRIS image. Refresh and try again.',
  );
}
