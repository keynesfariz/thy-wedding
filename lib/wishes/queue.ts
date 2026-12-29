import { createSerializer, parseAsStringLiteral } from 'nuqs/server';
import type { WishModerationStatus } from './moderation';

export const wishQueueValues: readonly WishModerationStatus[] = [
  'approved',
  'pending',
  'hidden',
];

export const wishQueueParser =
  parseAsStringLiteral(wishQueueValues).withDefault('approved');

const serializeWishQueue = createSerializer({ queue: wishQueueParser });

export function wishesQueueHref(
  weddingId: string,
  queue: WishModerationStatus = 'approved',
): string {
  return `/dashboard/weddings/${weddingId}/wishes${serializeWishQueue({ queue })}`;
}
