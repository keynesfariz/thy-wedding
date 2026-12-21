import type { OrderKind, OrderStatus } from '@/lib/billing/types';

export const ADMIN_PAYMENT_METHOD_VALUES = [
  'bank_transfer',
  'qris',
  'manual_adjustment',
] as const;

export const ADMIN_PAYMENT_METHODS = [
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'qris', label: 'QRIS' },
  { value: 'manual_adjustment', label: 'Manual Adjustment' },
] as const;

export type AdminPaymentMethod =
  (typeof ADMIN_PAYMENT_METHODS)[number]['value'];

const ORDER_KIND_LABELS: Record<OrderKind, string> = {
  initial_publish: 'Initial Publish',
  delta_upgrade: 'Delta Upgrade',
  credit_topup: 'AI Credit Top-Up',
};

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  draft: 'Draft',
  pending_verification: 'Pending Verification',
  paid: 'Paid',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export function orderKindLabel(kind: string): string {
  return ORDER_KIND_LABELS[kind as OrderKind] ?? kind;
}

export function orderStatusLabel(status: string): string {
  return ORDER_STATUS_LABELS[status as OrderStatus] ?? status;
}

interface RawAdminOrderRow {
  id: string;
  order_kind: string;
  status: string;
  total_idr: number;
  transfer_reference: string | null;
  couple_note: string | null;
  submitted_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  buyer_user_id: string | null;
  wedding_id: string | null;
  weddings: { slug: string } | null;
  profiles: { display_name: string | null } | null;
  billing_order_items: Array<{
    id: string;
    item_type: string;
    catalog_code: string | null;
    feature_key: string | null;
    design_id: string | null;
    label_snapshot: string;
    unit_price_idr: number;
    credits_granted: number;
  }>;
}

export function normalizeAdminOrder(
  row: RawAdminOrderRow,
  emailByUserId?: ReadonlyMap<string, string>,
) {
  const { weddings, profiles, billing_order_items, ...rest } = row;
  return {
    ...rest,
    buyer_name: profiles?.display_name ?? null,
    buyer_email: row.buyer_user_id
      ? (emailByUserId?.get(row.buyer_user_id) ?? null)
      : null,
    wedding_slug: weddings?.slug ?? null,
    items: billing_order_items,
  };
}
