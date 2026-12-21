import { z } from 'zod';

export const WISH_REPLY_MAX_LENGTH = 500;

export type WishModerationStatus = 'approved' | 'pending' | 'hidden';

export type DashboardWish = {
  id: string;
  author_name: string;
  message: string;
  moderation_status: WishModerationStatus;
  couple_reply: string | null;
  couple_replied_at: string | null;
  created_at: string;
  guest_id: string | null;
  guest_display_name: string | null;
};

export type WishModerationSettings = {
  wishes_require_approval: boolean;
  wishes_token_only: boolean;
};

export const wishSettingsSchema = z
  .object({
    wishes_require_approval: z.boolean().optional(),
    wishes_token_only: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.wishes_require_approval !== undefined ||
      value.wishes_token_only !== undefined,
    'Choose at least one setting to update.',
  );

export const wishModerationSchema = z
  .object({
    wishId: z.string().uuid('Invalid wish identifier.'),
    status: z.enum(['approved', 'hidden']),
  })
  .strict();

export const wishDeleteSchema = z
  .object({
    wishId: z.string().uuid('Invalid wish identifier.'),
  })
  .strict();

export const wishReplySchema = z
  .object({
    wishId: z.string().uuid('Invalid wish identifier.'),
    reply: z.string(),
  })
  .strict();

export function countCodePoints(value: string): number {
  return Array.from(value).length;
}

export function sanitizeCoupleReply(value: string): string | null {
  const cleaned = value
    .replace(/\r\n?/g, '\n')
    .replace(/(?!\n)[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function shouldShowBurstQuarantineBanner(
  settings: Pick<WishModerationSettings, 'wishes_require_approval'>,
  pendingCount: number,
): boolean {
  return !settings.wishes_require_approval && pendingCount > 0;
}

export function groupWishesByStatus<
  T extends { moderation_status: WishModerationStatus },
>(wishes: readonly T[]): Record<WishModerationStatus, T[]> {
  const grouped: Record<WishModerationStatus, T[]> = {
    approved: [],
    pending: [],
    hidden: [],
  };
  for (const wish of wishes) {
    grouped[wish.moderation_status].push(wish);
  }
  return grouped;
}
