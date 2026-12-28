import { z } from 'zod';
import { https } from '@/lib/https';
import { gifts } from './schema';

const nonEmpty = (message: string) => z.string().trim().min(1, message);
const optionalText = z.string().trim().nullish();

export const giftAccountSchema = z.strictObject({
  id: z.uuid(),
  provider: nonEmpty('Enter a bank or e-wallet name.'),
  account_holder: nonEmpty('Enter the account holder name.'),
  account_number: nonEmpty('Enter the account number.'),
});

export const wishlistItemSchema = z.strictObject({
  id: z.uuid(),
  category: nonEmpty('Enter a gift category.'),
  item_name: nonEmpty('Enter an item name.'),
  url: https.refine(() => true, 'Enter a valid HTTPS link.'),
  price_hint: optionalText,
  note: optionalText,
  photo_media_id: z.uuid().nullish(),
});

export const shippingAddressSchema = z.strictObject({
  recipient_name: nonEmpty('Enter the recipient name.'),
  phone: nonEmpty('Enter a phone number.'),
  address: nonEmpty('Enter the shipping address.'),
});

export const qrisMediaSchema = z.uuid().nullable();

export type GiftConfig = z.infer<typeof gifts>;
export type GiftAccount = GiftConfig['accounts'][number];
export type WishlistItem = GiftConfig['wishlist_items'][number];
export type ShippingAddress = NonNullable<GiftConfig['shipping_address']>;

export function extractFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '');
    if (!key || fieldErrors[key]) continue;
    fieldErrors[key] =
      key === 'url' ? 'Enter a valid HTTPS link.' : issue.message;
  }
  return fieldErrors;
}

export function normalizeGiftConfig(raw: unknown): GiftConfig {
  const parsed = gifts.safeParse(raw ?? {});
  if (parsed.success) return parsed.data;
  return {
    accounts: [],
    qris_media_id: null,
    shipping_address: null,
    wishlist_items: [],
  };
}
