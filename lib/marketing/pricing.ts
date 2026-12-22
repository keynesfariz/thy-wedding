import { PAID_FEATURE_KEYS } from '@/lib/billing/payment-instructions';

export type PaidFeatureKey = (typeof PAID_FEATURE_KEYS)[number];

type MarketingCatalogRow = {
  code: string;
  item_type: string;
  label: string;
  description: string | null;
  price_idr: number;
};

type MarketingBaseWedding = {
  code: 'base_wedding';
  itemType: 'base_wedding';
  label: string;
  description: string;
  priceIdr: number;
};

type MarketingFeatureOption = {
  key: PaidFeatureKey;
  code: `feature_${PaidFeatureKey}`;
  label: string;
  description: string;
  priceIdr: number;
};

export type MarketingPricingCatalog = {
  baseWedding: MarketingBaseWedding | null;
  features: MarketingFeatureOption[];
};

const PAID_FEATURE_SET = new Set<string>(PAID_FEATURE_KEYS);

export function normalizeSelectedFeatures(
  keys: Iterable<string>,
): PaidFeatureKey[] {
  const chosen = new Set<PaidFeatureKey>();
  for (const raw of keys) {
    const cleaned = raw.trim().toLowerCase();
    if (PAID_FEATURE_SET.has(cleaned)) {
      chosen.add(cleaned as PaidFeatureKey);
    }
  }
  return PAID_FEATURE_KEYS.filter((key) => chosen.has(key));
}

export function mapPricingCatalogRows(
  rows: ReadonlyArray<MarketingCatalogRow>,
): MarketingPricingCatalog {
  const byCode = new Map(rows.map((row) => [row.code, row]));
  const baseRow = byCode.get('base_wedding');
  const baseWedding: MarketingBaseWedding | null =
    baseRow?.item_type === 'base_wedding'
      ? {
          code: 'base_wedding',
          itemType: 'base_wedding',
          label: baseRow.label,
          description: baseRow.description ?? '',
          priceIdr: Math.trunc(Number(baseRow.price_idr) || 0),
        }
      : null;

  const features = PAID_FEATURE_KEYS.flatMap((key) => {
    const row = byCode.get(`feature_${key}`);
    if (row?.item_type !== 'feature') return [];
    return [
      {
        key,
        code: `feature_${key}` as const,
        label: row.label,
        description: row.description ?? '',
        priceIdr: Math.trunc(Number(row.price_idr) || 0),
      },
    ];
  });

  return { baseWedding, features };
}

export function calculateMarketingTotal(
  catalog: MarketingPricingCatalog,
  selectedKeys: Iterable<string>,
): {
  basePriceIdr: number;
  featuresPriceIdr: number;
  totalPriceIdr: number;
  selectedFeatures: PaidFeatureKey[];
} {
  const selectedFeatures = normalizeSelectedFeatures(selectedKeys);
  const selectedSet = new Set<PaidFeatureKey>(selectedFeatures);
  const basePriceIdr = catalog.baseWedding?.priceIdr ?? 0;
  const featuresPriceIdr = catalog.features.reduce(
    (sum, item) => sum + (selectedSet.has(item.key) ? item.priceIdr : 0),
    0,
  );
  return {
    basePriceIdr,
    featuresPriceIdr,
    totalPriceIdr: basePriceIdr + featuresPriceIdr,
    selectedFeatures,
  };
}

export function buildPricingHandoffHref(
  selectedKeys: Iterable<string>,
  isAuthenticated: boolean,
): string {
  const selected = normalizeSelectedFeatures(selectedKeys);
  const onboardingPath =
    selected.length > 0
      ? `/onboarding?features=${selected.join(',')}`
      : '/onboarding';
  if (isAuthenticated) return onboardingPath;
  return `/login?next=${encodeURIComponent(onboardingPath)}`;
}
