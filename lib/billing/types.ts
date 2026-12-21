export type BillingItemStatus = 'unpaid' | 'pending_verification' | 'paid';

export type BillingStatus = 'free' | BillingItemStatus;

export type ExclusiveBillingStatus = 'none' | BillingItemStatus;

export type DesignTier = 'open' | 'exclusive';

export type WeddingStatus = 'draft' | 'published' | 'unpublished' | 'archived';

export type OrderKind = 'initial_publish' | 'delta_upgrade' | 'credit_topup';

export type OrderStatus =
  'draft' | 'pending_verification' | 'paid' | 'cancelled' | 'refunded';
