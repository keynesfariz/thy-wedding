export const PAID_FEATURE_KEYS = [
  'smart_rsvp',
  'love_story',
  'photo_gallery',
  'video_embed',
  'cash_fund_registry',
  'wishes',
] as const;

export const BASE_INCLUDED_CAPABILITIES = [
  'Opening Cover & Hero',
  'Couple Intro & Entourage',
  'Live Countdown & Occasions',
  'Venue Map & FAQ',
  'Footer & Shareable Link',
] as const;

export const MANUAL_PAYMENT_INSTRUCTIONS = {
  bankName: 'Bank Central Asia (BCA)',
  accountNumber: '8420-5193-02',
  accountHolder: 'PT ThyWedding Digital Nusantara',
  qrisLabel: 'QRIS Static Merchant — ThyWedding ID (NMID ID1026000048291)',
  whatsappNumber: '+62 812-3456-7890',
  whatsappHref: 'https://wa.me/6281234567890',
  verificationNote:
    'Transfer the exact integer-IDR total, then submit your transfer reference below. SaaS Admin verifies manual transfers within business hours.',
} as const;
