import { visibleQuestions } from './questions';
import type { Page, WeddingInvitationViewModel as Wedding } from './model';
export const pageFeature = {
  home: 'hero',
  events: 'occasions',
  rsvp: 'smart_rsvp',
  gifts: 'cash_fund_registry',
  faq: 'faq',
} as const;
export function visiblePages({
  features,
  gifts_config,
  faqs,
  occasions,
}: Wedding): Page[] {
  const pages: Page[] = ['home'];
  if (features.occasions) pages.push('events');
  if (features.smart_rsvp) pages.push('rsvp');
  const { accounts, qris_media_id, shipping_address, wishlist_items } =
    gifts_config;
  if (
    features.cash_fund_registry &&
    (accounts.length ||
      qris_media_id ||
      shipping_address ||
      wishlist_items.length)
  )
    pages.push('gifts');
  if (features.faq && visibleQuestions({ faqs, occasions }).length)
    pages.push('faq');
  return pages;
}
