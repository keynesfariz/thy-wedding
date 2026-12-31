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
    labelSnapshot: string;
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

type StoredItem = Pick<CheckoutLineItem, 'label' | 'unitPriceIdr'>;

type Collector = {
  items: CheckoutLineItem[];
  missing: Set<string>;
  catalog: Map<string, CatalogPriceItem>;
  snapshots: Map<string, StoredItem>;
};

function collectCatalogItem(
  out: Collector,
  item: Omit<CheckoutLineItem, 'label' | 'unitPriceIdr'> & {
    catalogCode: string;
  },
  designName?: string,
) {
  const key = snapshotKey(item.itemType, item.featureKey, item.designId);
  const snapshot = out.snapshots.get(`${item.status}:${key}`);
  if (snapshot) {
    out.items.push({
      ...item,
      ...snapshot,
    });
    return;
  }

  const entry = out.catalog.get(item.catalogCode);
  if (!entry || (item.status === 'unpaid' && !entry.isActive)) {
    if (item.status === 'unpaid') out.missing.add(item.catalogCode);
    return;
  }
  out.items.push({
    ...item,
    label: designName ? `${entry.label} — ${designName}` : entry.label,
    unitPriceIdr: entry.priceIdr,
  });
}

function collectBaseItem(input: WeddingCheckoutInput, out: Collector): void {
  const status: BillingItemStatus = input.isPaid
    ? 'paid'
    : input.hasPendingBaseOrder
      ? 'pending_verification'
      : 'unpaid';
  collectCatalogItem(out, {
    itemType: 'base_wedding',
    status,
    catalogCode: 'base_wedding',
  });
}

function collectFeatureItems(
  features: WeddingFeatureBillingInput[],
  out: Collector,
): void {
  for (const feature of features) {
    if (!feature.isPaidFeature || feature.billingStatus === 'free') continue;
    if (!feature.enabled && feature.billingStatus === 'unpaid') continue;
    collectCatalogItem(out, {
      itemType: 'feature',
      status: feature.billingStatus,
      catalogCode: `feature_${feature.featureKey}`,
      featureKey: feature.featureKey,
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
  collectCatalogItem(
    out,
    {
      itemType: 'exclusive_upgrade',
      status: exclusiveStatus,
      catalogCode: 'exclusive_design_upgrade',
      designId: design.id,
    },
    design.name,
  );
}

function collectStudioDesignItem(
  design: WeddingDesignBillingInput,
  activeDesignId: string | null | undefined,
  seenStudios: Set<string>,
  out: Collector,
): void {
  const studio = design.studioAncestor;
  if (!studio || seenStudios.has(studio.id)) {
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
  const snapshot = out.snapshots.get(
    `${studio.entitlementStatus}:studio_design:${studio.id}`,
  );
  if (!snapshot && studio.studioPriceIdr <= 0) return;
  seenStudios.add(studio.id);
  out.items.push({
    itemType: 'studio_design',
    status: studio.entitlementStatus,
    designId: studio.id,
    label: `Studio Design — ${studio.name}`,
    unitPriceIdr: studio.studioPriceIdr,
    ...snapshot,
  });
}

function collectDesignItems(
  designs: WeddingDesignBillingInput[],
  activeDesignId: string | null | undefined,
  out: Collector,
): void {
  const seenStudios = new Set<string>();
  for (const design of designs) {
    collectExclusiveDesignItem(design, activeDesignId, out);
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

function buildSnapshotMap(orders: StoredOrderSnapshot[] = []) {
  const snapshots = new Map<string, StoredItem>();
  const eligible = orders.filter(
    ({ status }) => status === 'paid' || status === 'pending_verification',
  );
  for (const order of eligible) {
    for (const item of order.items) {
      const key = snapshotKey(item.itemType, item.featureKey, item.designId);
      if (!key) continue;
      const scopedKey = `${order.status}:${key}`;
      if (!snapshots.has(scopedKey))
        snapshots.set(scopedKey, {
          label: item.labelSnapshot,
          unitPriceIdr: item.unitPriceIdr,
        });
    }
  }
  return snapshots;
}

export function calculateWeddingCheckout(
  input: WeddingCheckoutInput,
): WeddingCheckoutSummary {
  const out: Collector = {
    items: [],
    missing: new Set<string>(),
    catalog: new Map(input.catalog.map((item) => [item.code, item])),
    snapshots: buildSnapshotMap(input.storedOrders),
  };

  collectBaseItem(input, out);
  collectFeatureItems(input.features, out);
  collectDesignItems(input.designs, input.activeDesignId, out);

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
