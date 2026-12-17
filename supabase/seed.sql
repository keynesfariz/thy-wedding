-- Baseline active integer-IDR pricing catalog (idempotent).
-- Customizable later via /admin/pricing.

INSERT INTO public.pricing_catalog (
  code,
  item_type,
  label,
  description,
  price_idr,
  credits_granted,
  is_active
)
VALUES
  (
    'base_wedding',
    'base_wedding',
    'Base Wedding Invitation',
    'Published wedding invitation with core sections, custom slug, and 5 starter AI credits.',
    99000,
    0,
    true
  ),
  (
    'feature_smart_rsvp',
    'feature',
    'Smart RSVP & Guest Management',
    'Personalized guest RSVP links, per-occasion attendance tracking, pax limits, and meal selections.',
    79000,
    0,
    true
  ),
  (
    'feature_love_story',
    'feature',
    'Love Story Timeline',
    'Illustrated relationship milestones displayed on your wedding invitation.',
    29000,
    0,
    true
  ),
  (
    'feature_photo_gallery',
    'feature',
    'Photo Gallery & Lightbox',
    'Curated editorial photo gallery with full-screen lightbox viewing.',
    39000,
    0,
    true
  ),
  (
    'feature_video_embed',
    'feature',
    'Video Cover & Embed',
    'Embedded pre-wedding film or teaser video section.',
    29000,
    0,
    true
  ),
  (
    'feature_cash_fund_registry',
    'feature',
    'Cash Fund & Gift Registry',
    'Bank transfer accounts, QRIS, and curated gift wishlist links.',
    49000,
    0,
    true
  ),
  (
    'feature_wishes',
    'feature',
    'Wedding Wishes Guestbook',
    'Guestbook wishes with couple replies and optional moderation.',
    29000,
    0,
    true
  ),
  (
    'exclusive_design_upgrade',
    'exclusive_upgrade',
    'Exclusive Design Upgrade',
    'Keep a custom AI design exclusive to your wedding and prevent remixing by others.',
    149000,
    0,
    true
  ),
  (
    'credit_pack_10',
    'credit_pack',
    '10 AI Credits Pack',
    'Add 10 AI Design Canvas generation credits to your personal wallet.',
    49000,
    10,
    true
  ),
  (
    'credit_pack_25',
    'credit_pack',
    '25 AI Credits Pack',
    'Add 25 AI Design Canvas generation credits to your personal wallet.',
    99000,
    25,
    true
  )
ON CONFLICT (code) DO NOTHING;
