import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { calculateWeddingCheckout, type CatalogPriceItem } from './checkout';
import { PAID_FEATURE_KEYS } from './payment-instructions';
import {
  evaluatePublishReadiness,
  getDashboardBanner,
  type PublishReadiness,
} from './publish-readiness';
import type {
  BillingStatus,
  DesignTier,
  ExclusiveBillingStatus,
  OrderKind,
  OrderStatus,
  WeddingStatus,
} from './types';

type ServerDb = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export type PublishedDesignMeta = {
  id: string;
  tier: DesignTier;
  exclusiveBillingStatus: ExclusiveBillingStatus;
  showcaseInGallery: boolean;
  parentDesignId: string | null;
};

export type PaidFeatureRow = {
  featureKey: string;
  label: string;
  description: string | null;
  priceIdr: number;
  enabled: boolean;
  billingStatus: BillingStatus;
};

export type BillingOrderView = {
  id: string;
  orderKind: OrderKind;
  status: OrderStatus;
  totalIdr: number;
  transferReference: string | null;
  coupleNote: string | null;
  submittedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  items: {
    id: string;
    itemType: string;
    labelSnapshot: string;
    unitPriceIdr: number;
    creditsGranted: number;
  }[];
};

export type PaymentHistoryView = {
  id: string;
  billingOrderId: string | null;
  entryType: string;
  amountIdr: number;
  paymentMethod: string;
  referenceCode: string | null;
  adminNotes: string | null;
  recordedAt: string;
};

type StudioRow = {
  id: string;
  name: string;
  studio_price_idr: number;
};

async function fetchStudioAncestors(
  designs: { parent_design_id: string | null; root_design_id: string | null }[],
): Promise<Map<string, StudioRow>> {
  const candidateIds = Array.from(
    new Set(
      designs
        .flatMap((d) => [d.root_design_id, d.parent_design_id])
        .filter((id): id is string => Boolean(id)),
    ),
  );
  if (!candidateIds.length) return new Map();

  const { data } = await createSupabaseAdminClient()
    .from('designs')
    .select('id,name,studio_price_idr')
    .in('id', candidateIds)
    .eq('kind', 'studio')
    .gt('studio_price_idr', 0)
    .throwOnError();

  return new Map(data.map((row) => [row.id, row]));
}

function resolveStudioAncestor(
  design: { parent_design_id: string | null; root_design_id: string | null },
  studioMap: Map<string, StudioRow>,
  entitlementMap: Map<string, 'pending_verification' | 'paid'>,
) {
  const studio = [design.root_design_id, design.parent_design_id]
    .map((id) => (id ? studioMap.get(id) : undefined))
    .find(Boolean);
  if (!studio) return null;
  return {
    id: studio.id,
    name: studio.name,
    studioPriceIdr: studio.studio_price_idr,
    entitlementStatus: entitlementMap.get(studio.id) ?? ('unpaid' as const),
  };
}

function mapPaidFeature(
  key: string,
  row: { enabled: boolean; billing_status: string } | undefined,
  catalogItem:
    | { label: string; description: string | null; price_idr: number }
    | undefined,
): PaidFeatureRow {
  const catalog = catalogItem ?? {
    label: key.replaceAll('_', ' '),
    description: null,
    price_idr: 0,
  };
  const state = row ?? { enabled: false, billing_status: 'unpaid' };
  return {
    featureKey: key,
    label: catalog.label,
    description: catalog.description,
    priceIdr: catalog.price_idr,
    enabled: state.enabled,
    billingStatus: state.billing_status as BillingStatus,
  };
}

function mapBillingOrder(row: {
  id: string;
  order_kind: string;
  status: string;
  total_idr: number;
  transfer_reference: string | null;
  couple_note: string | null;
  submitted_at: string | null;
  paid_at: string | null;
  created_at: string;
  billing_order_items: {
    id: string;
    item_type: string;
    label_snapshot: string;
    unit_price_idr: number;
    credits_granted: number;
  }[];
}): BillingOrderView {
  return {
    id: row.id,
    orderKind: row.order_kind as OrderKind,
    status: row.status as OrderStatus,
    totalIdr: row.total_idr,
    transferReference: row.transfer_reference,
    coupleNote: row.couple_note,
    submittedAt: row.submitted_at,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    items: row.billing_order_items.map((item) => ({
      id: item.id,
      itemType: item.item_type,
      labelSnapshot: item.label_snapshot,
      unitPriceIdr: item.unit_price_idr,
      creditsGranted: item.credits_granted,
    })),
  };
}

async function fetchPaymentHistories(
  db: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  weddingId: string,
  role: string,
): Promise<PaymentHistoryView[]> {
  if (role !== 'owner') return [];
  const { data } = await db
    .from('payment_histories')
    .select(
      'id,billing_order_id,entry_type,amount_idr,payment_method,reference_code,admin_notes,recorded_at',
    )
    .eq('wedding_id', weddingId)
    .order('recorded_at', { ascending: false })
    .throwOnError();
  return data.map((entry) => ({
    id: entry.id,
    billingOrderId: entry.billing_order_id,
    entryType: entry.entry_type,
    amountIdr: entry.amount_idr,
    paymentMethod: entry.payment_method,
    referenceCode: entry.reference_code,
    adminNotes: entry.admin_notes,
    recordedAt: entry.recorded_at,
  }));
}

async function resolveActiveDesignId(
  db: ServerDb,
  publishedDesignVersionId: string | null | undefined,
  designs: { id: string }[],
): Promise<string | null> {
  if (publishedDesignVersionId) {
    const { data } = await db
      .from('design_versions')
      .select('design_id')
      .eq('id', publishedDesignVersionId)
      .maybeSingle()
      .throwOnError();
    if (data?.design_id) return data.design_id;
  }
  return designs[0]?.id ?? null;
}

export async function loadWeddingBillingData(
  wedding: {
    id: string;
    is_paid: boolean;
    status: WeddingStatus | string;
    published_design_version_id?: string | null;
  },
  role: string,
) {
  const db = await createSupabaseServerClient();
  const [
    { data: catalogRows },
    { data: featureRows },
    { data: designRows },
    { data: entitlementRows },
    { data: orderRows },
    paymentHistories,
  ] = await Promise.all([
    db
      .from('pricing_catalog')
      .select(
        'code,item_type,label,description,price_idr,credits_granted,is_active',
      )
      .eq('is_active', true)
      .throwOnError(),
    db
      .from('wedding_features')
      .select('feature_key,is_paid_feature,enabled,billing_status')
      .eq('wedding_id', wedding.id)
      .throwOnError(),
    db
      .from('designs')
      .select(
        'id,name,tier,exclusive_billing_status,parent_design_id,root_design_id',
      )
      .eq('wedding_id', wedding.id)
      .eq('kind', 'community')
      .order('updated_at', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .throwOnError(),
    db
      .from('wedding_design_entitlements')
      .select('studio_design_id,billing_status')
      .eq('wedding_id', wedding.id)
      .throwOnError(),
    db
      .from('billing_orders')
      .select(
        'id,order_kind,status,total_idr,transfer_reference,couple_note,submitted_at,paid_at,created_at,billing_order_items(id,item_type,catalog_code,feature_key,design_id,label_snapshot,unit_price_idr,credits_granted)',
      )
      .eq('wedding_id', wedding.id)
      .neq('order_kind', 'credit_topup')
      .order('created_at', { ascending: false })
      .throwOnError(),
    fetchPaymentHistories(db, wedding.id, role),
  ]);

  const [studioMap, activeDesignId] = await Promise.all([
    fetchStudioAncestors(designRows),
    resolveActiveDesignId(db, wedding.published_design_version_id, designRows),
  ]);
  const entitlementMap = new Map(
    entitlementRows.map((row) => [
      row.studio_design_id,
      row.billing_status as 'pending_verification' | 'paid',
    ]),
  );

  const catalog: CatalogPriceItem[] = catalogRows.map((row) => ({
    code: row.code,
    itemType: row.item_type as CatalogPriceItem['itemType'],
    label: row.label,
    priceIdr: row.price_idr,
    creditsGranted: row.credits_granted,
    isActive: row.is_active,
  }));
  const catalogByCode = new Map(catalogRows.map((row) => [row.code, row]));
  const featureByKey = new Map(
    featureRows.map((row) => [row.feature_key, row]),
  );

  const hasPendingOrder = orderRows.some(
    (order) => order.status === 'pending_verification',
  );
  const hasPendingBaseOrder = orderRows.some(
    (order) =>
      order.status === 'pending_verification' &&
      order.order_kind === 'initial_publish',
  );

  const checkout = calculateWeddingCheckout({
    isPaid: wedding.is_paid,
    hasPendingBaseOrder,
    activeDesignId,
    catalog,
    features: featureRows.map((row) => ({
      featureKey: row.feature_key,
      isPaidFeature: row.is_paid_feature,
      enabled: row.enabled,
      billingStatus: row.billing_status as BillingStatus,
    })),
    designs: designRows.map((d) => ({
      id: d.id,
      name: d.name,
      tier: d.tier === 'exclusive' ? 'exclusive' : 'open',
      exclusiveBillingStatus:
        d.exclusive_billing_status as ExclusiveBillingStatus,
      studioAncestor: resolveStudioAncestor(d, studioMap, entitlementMap),
    })),
    storedOrders: orderRows.map((order) => ({
      status: order.status,
      items: order.billing_order_items.map((item) => ({
        itemType: item.item_type,
        featureKey: item.feature_key,
        designId: item.design_id,
        labelSnapshot: item.label_snapshot,
        unitPriceIdr: item.unit_price_idr,
      })),
    })),
  });

  const baseCatalog = catalogByCode.get('base_wedding');
  return {
    basePriceIdr: baseCatalog ? baseCatalog.price_idr : 99000,
    baseLabel: baseCatalog ? baseCatalog.label : 'Base Wedding Invitation',
    paidFeatures: PAID_FEATURE_KEYS.map((key) =>
      mapPaidFeature(
        key,
        featureByKey.get(key),
        catalogByCode.get(`feature_${key}`),
      ),
    ),
    checkout,
    hasPendingOrder,
    orders: orderRows.map(mapBillingOrder),
    paymentHistories,
  };
}

export async function loadPublishedDesignMeta(
  db: ServerDb,
  versionId: string | null,
): Promise<PublishedDesignMeta | null> {
  if (!versionId) return null;
  const { data } = await db
    .from('design_versions')
    .select(
      'id,designs!design_versions_design_id_fkey(id,tier,exclusive_billing_status,showcase_in_gallery,parent_design_id)',
    )
    .eq('id', versionId)
    .maybeSingle();

  const design = data?.designs;
  if (!design) return null;
  return {
    id: design.id,
    tier: design.tier === 'exclusive' ? 'exclusive' : 'open',
    exclusiveBillingStatus:
      design.exclusive_billing_status as ExclusiveBillingStatus,
    showcaseInGallery: design.showcase_in_gallery,
    parentDesignId: design.parent_design_id,
  };
}

export async function loadPublishedDesignReadiness(
  db: ServerDb,
  versionId: string | null,
) {
  const design = await loadPublishedDesignMeta(db, versionId);
  if (!design) return { design: null, publishedDesign: null };

  const { data: studioLocked } = await createSupabaseAdminClient().rpc(
    'studio_design_locked',
    { p_design_id: design.id },
  );

  return {
    design,
    publishedDesign: {
      tier: design.tier,
      exclusiveBillingStatus: design.exclusiveBillingStatus,
      studioDesignLocked: Boolean(studioLocked),
    },
  };
}

export async function loadWeddingPublishState(wedding: {
  is_paid: boolean;
  published_design_version_id: string | null;
}): Promise<PublishReadiness> {
  const db = await createSupabaseServerClient();
  const { publishedDesign } = await loadPublishedDesignReadiness(
    db,
    wedding.published_design_version_id,
  );
  return evaluatePublishReadiness({
    isPaid: wedding.is_paid,
    publishedDesignVersionId: wedding.published_design_version_id,
    publishedDesign,
  });
}

async function countUnpaidDesignUpgrades(
  db: ServerDb,
  weddingId: string,
  publishedDesignVersionId: string | null | undefined,
): Promise<number> {
  const { data: designs } = await db
    .from('designs')
    .select('id,tier,exclusive_billing_status,parent_design_id,root_design_id')
    .eq('wedding_id', weddingId)
    .eq('kind', 'community')
    .order('updated_at', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .throwOnError();

  const activeDesignId = await resolveActiveDesignId(
    db,
    publishedDesignVersionId,
    designs,
  );
  const activeDesign = designs.find((d) => d.id === activeDesignId);
  if (!activeDesign) return 0;

  let count =
    activeDesign.tier === 'exclusive' &&
    (activeDesign.exclusive_billing_status === 'none' ||
      activeDesign.exclusive_billing_status === 'unpaid')
      ? 1
      : 0;

  const studioMap = await fetchStudioAncestors([activeDesign]);
  if (!studioMap.size) return count;

  const { data: entitlements } = await db
    .from('wedding_design_entitlements')
    .select('studio_design_id,billing_status')
    .eq('wedding_id', weddingId)
    .throwOnError();
  const covered = new Set(entitlements.map((e) => e.studio_design_id));
  for (const studioId of studioMap.keys()) {
    if (!covered.has(studioId)) count += 1;
  }
  return count;
}

export async function loadWeddingBanner(wedding: {
  id: string;
  is_paid: boolean;
  status: WeddingStatus | string;
  published_design_version_id?: string | null;
}): Promise<string | null> {
  const db = await createSupabaseServerClient();
  const { data: pendingOrders } = await db
    .from('billing_orders')
    .select('id')
    .eq('wedding_id', wedding.id)
    .eq('status', 'pending_verification')
    .limit(1)
    .throwOnError();

  let unpaidDeltaCount = 0;
  if (wedding.status === 'published') {
    const [{ data: unpaidFeatures }, unpaidDesigns] = await Promise.all([
      db
        .from('wedding_features')
        .select('id')
        .eq('wedding_id', wedding.id)
        .eq('is_paid_feature', true)
        .eq('enabled', true)
        .eq('billing_status', 'unpaid')
        .throwOnError(),
      countUnpaidDesignUpgrades(
        db,
        wedding.id,
        wedding.published_design_version_id,
      ),
    ]);
    unpaidDeltaCount = unpaidFeatures.length + unpaidDesigns;
  }

  return getDashboardBanner({
    status: wedding.status,
    isPaid: wedding.is_paid,
    hasPendingOrder: pendingOrders.length > 0,
    unpaidDeltaCount,
  });
}
