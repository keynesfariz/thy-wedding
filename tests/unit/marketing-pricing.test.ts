import { describe, expect, it } from 'vitest';
import { destination } from '@/lib/auth/redirect';
import {
  buildPricingHandoffHref,
  calculateMarketingTotal,
  mapPricingCatalogRows,
  normalizeSelectedFeatures,
} from '@/lib/marketing/pricing';

const sampleRows = [
  {
    code: 'feature_wishes',
    item_type: 'feature',
    label: 'Wedding Wishes Guestbook',
    description: 'Guestbook wishes with couple replies.',
    price_idr: 29000,
  },
  {
    code: 'base_wedding',
    item_type: 'base_wedding',
    label: 'Base Wedding Invitation',
    description: 'Core sections, custom slug, and 5 starter AI credits.',
    price_idr: 99000,
  },
  {
    code: 'feature_smart_rsvp',
    item_type: 'feature',
    label: 'Smart RSVP & Guest Management',
    description: 'Personalized guest RSVP links and attendance tracking.',
    price_idr: 79000,
  },
  {
    code: 'feature_love_story',
    item_type: 'feature',
    label: 'Love Story Timeline',
    description: 'Illustrated relationship milestones.',
    price_idr: 29000,
  },
  {
    code: 'feature_photo_gallery',
    item_type: 'feature',
    label: 'Photo Gallery & Lightbox',
    description: 'Editorial photo gallery with lightbox.',
    price_idr: 39000,
  },
  {
    code: 'feature_video_embed',
    item_type: 'feature',
    label: 'Video Cover & Embed',
    description: 'Embedded pre-wedding film section.',
    price_idr: 29000,
  },
  {
    code: 'feature_cash_fund_registry',
    item_type: 'feature',
    label: 'Cash Fund & Gift Registry',
    description: 'Bank transfer accounts, QRIS, and gift wishlist.',
    price_idr: 49000,
  },
  {
    code: 'feature_unknown_addon',
    item_type: 'feature',
    label: 'Unknown Addon',
    description: 'Should be ignored.',
    price_idr: 15000,
  },
  {
    code: 'exclusive_design_upgrade',
    item_type: 'exclusive_upgrade',
    label: 'Exclusive Design Upgrade',
    description: 'Not part of modular feature toggles.',
    price_idr: 149000,
  },
];

describe('mapPricingCatalogRows', () => {
  it('extracts base_wedding and orders the 6 canonical paid features', () => {
    const catalog = mapPricingCatalogRows(sampleRows);

    expect(catalog.baseWedding).toEqual({
      code: 'base_wedding',
      itemType: 'base_wedding',
      label: 'Base Wedding Invitation',
      description: 'Core sections, custom slug, and 5 starter AI credits.',
      priceIdr: 99000,
    });
    expect(catalog.features.map((f) => f.key)).toEqual([
      'smart_rsvp',
      'love_story',
      'photo_gallery',
      'video_embed',
      'cash_fund_registry',
      'wishes',
    ]);
    expect(catalog.features).toHaveLength(6);
  });

  it('returns null baseWedding and empty features for empty rows', () => {
    expect(mapPricingCatalogRows([])).toEqual({
      baseWedding: null,
      features: [],
    });
  });
});

describe('normalizeSelectedFeatures', () => {
  it('filters unknown keys, deduplicates, and preserves canonical order', () => {
    expect(
      normalizeSelectedFeatures([
        'wishes',
        'SMART_RSVP',
        'invalid_key',
        'smart_rsvp',
        ' photo_gallery ',
      ]),
    ).toEqual(['smart_rsvp', 'photo_gallery', 'wishes']);
  });
});

describe('calculateMarketingTotal', () => {
  const catalog = mapPricingCatalogRows(sampleRows);

  it('returns base price alone when no paid features are selected', () => {
    expect(calculateMarketingTotal(catalog, [])).toEqual({
      basePriceIdr: 99000,
      featuresPriceIdr: 0,
      totalPriceIdr: 99000,
      selectedFeatures: [],
    });
  });

  it('sums integer-IDR totals accurately for selected features and all 6 features', () => {
    expect(
      calculateMarketingTotal(catalog, ['smart_rsvp', 'cash_fund_registry']),
    ).toEqual({
      basePriceIdr: 99000,
      featuresPriceIdr: 128000,
      totalPriceIdr: 227000,
      selectedFeatures: ['smart_rsvp', 'cash_fund_registry'],
    });

    expect(
      calculateMarketingTotal(catalog, [
        'smart_rsvp',
        'love_story',
        'photo_gallery',
        'video_embed',
        'cash_fund_registry',
        'wishes',
      ]),
    ).toEqual({
      basePriceIdr: 99000,
      featuresPriceIdr: 254000,
      totalPriceIdr: 353000,
      selectedFeatures: [
        'smart_rsvp',
        'love_story',
        'photo_gallery',
        'video_embed',
        'cash_fund_registry',
        'wishes',
      ],
    });
  });

  it('ignores non-canonical feature keys in total calculation', () => {
    expect(
      calculateMarketingTotal(catalog, ['unknown_addon', 'love_story']),
    ).toEqual({
      basePriceIdr: 99000,
      featuresPriceIdr: 29000,
      totalPriceIdr: 128000,
      selectedFeatures: ['love_story'],
    });
  });
});

describe('buildPricingHandoffHref', () => {
  it('routes unauthenticated visitors through /login?next=/onboarding?features=... and round-trips through auth redirect', () => {
    const href = buildPricingHandoffHref(
      ['photo_gallery', 'smart_rsvp', 'bad_key'],
      false,
    );
    expect(href).toBe(
      '/login?next=%2Fonboarding%3Ffeatures%3Dsmart_rsvp%2Cphoto_gallery',
    );

    const parsed = new URL(href, 'https://thywedding.test');
    expect(destination(parsed.searchParams, true)).toBe(
      '/onboarding?features=smart_rsvp%2Cphoto_gallery',
    );
    expect(destination(parsed.searchParams, false)).toBe(
      '/onboarding?features=smart_rsvp%2Cphoto_gallery',
    );
  });

  it('omits features query when none are selected', () => {
    expect(buildPricingHandoffHref([], false)).toBe(
      '/login?next=%2Fonboarding',
    );
    expect(buildPricingHandoffHref([], true)).toBe('/onboarding');
  });

  it('routes authenticated users directly to /onboarding?features=...', () => {
    expect(buildPricingHandoffHref(['wishes', 'love_story'], true)).toBe(
      '/onboarding?features=love_story,wishes',
    );
  });
});
