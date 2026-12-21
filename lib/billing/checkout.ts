import type {
  BillingItemStatus,
  BillingStatus,
  DesignTier,
  ExclusiveBillingStatus,
} from './types';

export type CatalogPriceItem = {
  code: string;
  itemType: 'base_wedding' | 'feature' | 'exclusive_upgrade' | 'credit_pack';
  label: string;
  priceIdr: number;
  creditsGranted?: number;
  isActive: boolean;
};

type WeddingFeatureBillingInput = {
  featureKey: string;
  isPaidFeature: boolean;
  enabled: boolean;
  billingStatus: BillingStatus;
};

type StudioAncestorInput = {
  id: string;
  name: string;
  studioPriceIdr: number;
  entitlementStatus: BillingItemStatus;
};

type WeddingDesignBillingInput = {
  id: string;
  name: string;
  tier: DesignTier;
  exclusiveBillingStatus: ExclusiveBillingStatus;
  studioAncestor?: StudioAncestorInput | null;
};

type WeddingCheckoutInput = {
  isPaid: boolean;
  hasPendingBaseOrder?: boolean;
  activeDesignId?: string | null;
  catalog: CatalogPriceItem[];
  features: WeddingFeatureBillingInput[];
  designs: WeddingDesignBillingInput[];
};

type CheckoutLineItem = {
  itemType: 'base_wedding' | 'feature' | 'exclusive_upgrade' | 'studio_design';
  status: BillingItemStatus;
  catalogCode?: string;
  featureKey?: string;
  designId?: string;
  label: string;
  unitPriceIdr: number;
};

type WeddingCheckoutSummary = {
  orderKind: 'initial_publish' | 'delta_upgrade';
  paidItems: CheckoutLineItem[];
  pendingItems: CheckoutLineItem[];
  unpaidItems: CheckoutLineItem[];
  totalPaidIdr: number;
  pendingIdr: number;
  dueNowIdr: number;
  missingCatalogCodes: string[];
};

type Collector = {
  items: CheckoutLineItem[];
  missing: Set<string>;
};

function findCatalog(
  catalogMap: Map<string, CatalogPriceItem>,
  code: string,
  status: BillingItemStatus,
  missing: Set<string>,
): CatalogPriceItem | null {
  const entry = catalogMap.get(code);
  if (!entry || (status === 'unpaid' && !entry.isActive)) {
    if (status === 'unpaid') missing.add(code);
    return null;
  }
  return entry;
}

function collectBaseItem(
  input: WeddingCheckoutInput,
  catalogMap: Map<string, CatalogPriceItem>,
  out: Collector,
): void {
  const status: BillingItemStatus = input.isPaid
    ? 'paid'
    : input.hasPendingBaseOrder
      ? 'pending_verification'
      : 'unpaid';
  const entry = findCatalog(catalogMap, 'base_wedding', status, out.missing);
  if (!entry) return;
  out.items.push({
    itemType: 'base_wedding',
    status,
    catalogCode: entry.code,
    label: entry.label,
    unitPriceIdr: entry.priceIdr,
  });
}

function collectFeatureItems(
  features: WeddingFeatureBillingInput[],
  catalogMap: Map<string, CatalogPriceItem>,
  out: Collector,
): void {
  for (const feature of features) {
    if (!feature.isPaidFeature || feature.billingStatus === 'free') continue;
    if (!feature.enabled && feature.billingStatus === 'unpaid') continue;
    const code = `feature_${feature.featureKey}`;
    const entry = findCatalog(
      catalogMap,
      code,
      feature.billingStatus,
      out.missing,
    );
    if (!entry) continue;
    out.items.push({
      itemType: 'feature',
      status: feature.billingStatus,
      catalogCode: entry.code,
      featureKey: feature.featureKey,
      label: entry.label,
      unitPriceIdr: entry.priceIdr,
    });
  }
}

function shouldIncludeDesignStatus(
  designId: string,
  status: BillingItemStatus,
  activeDesignId: string | null | undefined,
): boolean {
  if (status !== 'unpaid' || activeDesignId === undefined) return true;
  return designId === activeDesignId;
}

function collectExclusiveDesignItem(
  design: WeddingDesignBillingInput,
  activeDesignId: string | null | undefined,
  catalogMap: Map<string, CatalogPriceItem>,
  out: Collector,
): void {
  if (design.tier !== 'exclusive') return;
  const exclusiveStatus: BillingItemStatus =
    design.exclusiveBillingStatus === 'none'
      ? 'unpaid'
      : design.exclusiveBillingStatus;
  if (!shouldIncludeDesignStatus(design.id, exclusiveStatus, activeDesignId)) {
    return;
  }
  const entry = findCatalog(
    catalogMap,
    'exclusive_design_upgrade',
    exclusiveStatus,
    out.missing,
  );
  if (!entry) return;
  out.items.push({
    itemType: 'exclusive_upgrade',
    status: exclusiveStatus,
    catalogCode: entry.code,
    designId: design.id,
    label: `${entry.label} — ${design.name}`,
    unitPriceIdr: entry.priceIdr,
  });
}

function collectStudioDesignItem(
  design: WeddingDesignBillingInput,
  activeDesignId: string | null | undefined,
  seenStudios: Set<string>,
  out: Collector,
): void {
  const studio = design.studioAncestor;
  if (!studio || studio.studioPriceIdr <= 0 || seenStudios.has(studio.id)) {
    return;
  }
  if (
    !shouldIncludeDesignStatus(
      design.id,
      studio.entitlementStatus,
      activeDesignId,
    )
  ) {
    return;
  }
  seenStudios.add(studio.id);
  out.items.push({
    itemType: 'studio_design',
    status: studio.entitlementStatus,
    designId: studio.id,
    label: `Studio Design — ${studio.name}`,
    unitPriceIdr: studio.studioPriceIdr,
  });
}

function collectDesignItems(
  designs: WeddingDesignBillingInput[],
  activeDesignId: string | null | undefined,
  catalogMap: Map<string, CatalogPriceItem>,
  out: Collector,
): void {
  const seenStudios = new Set<string>();
  for (const design of designs) {
    collectExclusiveDesignItem(design, activeDesignId, catalogMap, out);
    collectStudioDesignItem(design, activeDesignId, seenStudios, out);
  }
}

function sumIdr(items: CheckoutLineItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceIdr, 0);
}

export function calculateWeddingCheckout(
  input: WeddingCheckoutInput,
): WeddingCheckoutSummary {
  const catalogMap = new Map(input.catalog.map((item) => [item.code, item]));
  const out: Collector = { items: [], missing: new Set<string>() };

  collectBaseItem(input, catalogMap, out);
  collectFeatureItems(input.features, catalogMap, out);
  collectDesignItems(input.designs, input.activeDesignId, catalogMap, out);

  const paidItems = out.items.filter((i) => i.status === 'paid');
  const pendingItems = out.items.filter(
    (i) => i.status === 'pending_verification',
  );
  const unpaidItems = out.items.filter((i) => i.status === 'unpaid');

  return {
    orderKind: input.isPaid ? 'delta_upgrade' : 'initial_publish',
    paidItems,
    pendingItems,
    unpaidItems,
    totalPaidIdr: sumIdr(paidItems),
    pendingIdr: sumIdr(pendingItems),
    dueNowIdr: sumIdr(unpaidItems),
    missingCatalogCodes: Array.from(out.missing),
  };
}
