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

type StoredOrderSnapshot = {
  status: string;
  items: {
    itemType: string;
    featureKey?: string | null;
    designId?: string | null;
    unitPriceIdr: number;
  }[];
};

type WeddingCheckoutInput = {
  isPaid: boolean;
  hasPendingBaseOrder?: boolean;
  activeDesignId?: string | null;
  catalog: CatalogPriceItem[];
  features: WeddingFeatureBillingInput[];
  designs: WeddingDesignBillingInput[];
  storedOrders?: StoredOrderSnapshot[];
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

function snapshotKey(
  itemType: string,
  featureKey?: string | null,
  designId?: string | null,
): string | null {
  if (itemType === 'base_wedding') return 'base_wedding';
  if (itemType === 'feature' && featureKey) return `feature:${featureKey}`;
  if (itemType === 'exclusive_upgrade' && designId) {
    return `exclusive_upgrade:${designId}`;
  }
  if (itemType === 'studio_design' && designId) {
    return `studio_design:${designId}`;
  }
  return null;
}

function recordOrderSnapshotPrices(
  order: StoredOrderSnapshot,
  prices: Map<string, number>,
): void {
  if (order.status !== 'paid' && order.status !== 'pending_verification') {
    return;
  }
  for (const item of order.items) {
    const key = snapshotKey(item.itemType, item.featureKey, item.designId);
    if (!key) continue;
    const scopedKey = `${order.status}:${key}`;
    if (!prices.has(scopedKey)) prices.set(scopedKey, item.unitPriceIdr);
  }
}

function buildStoredPriceMap(
  orders: StoredOrderSnapshot[] | undefined,
): Map<string, number> {
  const prices = new Map<string, number>();
  for (const order of orders ?? []) {
    recordOrderSnapshotPrices(order, prices);
  }
  return prices;
}

function applyStoredPrice(
  item: CheckoutLineItem,
  storedPrices: Map<string, number>,
): CheckoutLineItem {
  if (item.status === 'unpaid') return item;
  const key = snapshotKey(item.itemType, item.featureKey, item.designId);
  if (!key) return item;
  const stored = storedPrices.get(`${item.status}:${key}`);
  return stored === undefined ? item : { ...item, unitPriceIdr: stored };
}

export function calculateWeddingCheckout(
  input: WeddingCheckoutInput,
): WeddingCheckoutSummary {
  const catalogMap = new Map(input.catalog.map((item) => [item.code, item]));
  const out: Collector = { items: [], missing: new Set<string>() };

  collectBaseItem(input, catalogMap, out);
  collectFeatureItems(input.features, catalogMap, out);
  collectDesignItems(input.designs, input.activeDesignId, catalogMap, out);

  const storedPrices = buildStoredPriceMap(input.storedOrders);
  const pricedItems = out.items.map((item) =>
    applyStoredPrice(item, storedPrices),
  );

  const paidItems = pricedItems.filter((i) => i.status === 'paid');
  const pendingItems = pricedItems.filter(
    (i) => i.status === 'pending_verification',
  );
  const unpaidItems = pricedItems.filter((i) => i.status === 'unpaid');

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
