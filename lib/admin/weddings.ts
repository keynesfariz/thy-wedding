import { z } from 'zod';
import { validSlug } from '@/lib/wedding/slug';

export const adminOverrideSlugSchema = z.object({
  weddingId: z.uuid(),
  newSlug: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      validSlug,
      'Slug must be 3–80 lowercase letters, numbers, or hyphens.',
    ),
});

export const adminWeddingLifecycleSchema = z.object({
  weddingId: z.uuid(),
  status: z.enum(['unpublished', 'archived']),
});

export interface AdminWeddingRecord {
  id: string;
  slug: string;
  status: string;
  is_paid: boolean;
  starter_credits_remaining: number;
  published_design_version_id: string | null;
  published_at: string | null;
  created_at: string;
  owner_id: string | null;
  owner_name: string | null;
  owner_email: string | null;
  owner_wallet_credits: number;
}

export interface AdminUserRecord {
  id: string;
  display_name: string | null;
  email: string | null;
  wallet_credits_balance: number;
  created_at: string;
  wedding_count: number;
}

export interface AdminPaymentHistoryRow {
  id: string;
  wedding_id: string | null;
  billing_order_id: string | null;
  entry_type: string;
  amount_idr: number;
  payment_method: string;
  reference_code: string | null;
  admin_notes: string | null;
  recorded_at: string;
}

export interface AdminCreditTxRow {
  id: string;
  bucket: string;
  wedding_id: string | null;
  user_id: string | null;
  delta: number;
  reason: string;
  note: string | null;
  created_at: string;
}

export interface AdminPaidOrderRef {
  id: string;
  wedding_id: string | null;
  order_kind: string;
  total_idr: number;
  paid_at: string | null;
}

interface WeddingFilterCriteria {
  query: string;
  status: string;
  paid: 'all' | 'paid' | 'unpaid';
}

function matchesPaidFilter(
  isPaid: boolean,
  paid: WeddingFilterCriteria['paid'],
): boolean {
  if (paid === 'all') return true;
  return paid === 'paid' ? isPaid : !isPaid;
}

function matchesWeddingQuery(
  wedding: AdminWeddingRecord,
  query: string,
): boolean {
  if (!query) return true;
  const haystack = [
    wedding.slug,
    wedding.owner_name ?? '',
    wedding.owner_email ?? '',
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
}

export function filterAdminWeddings(
  weddings: readonly AdminWeddingRecord[],
  criteria: WeddingFilterCriteria,
): AdminWeddingRecord[] {
  const query = criteria.query.trim().toLowerCase();
  return weddings.filter(
    (wedding) =>
      (criteria.status === 'all' || wedding.status === criteria.status) &&
      matchesPaidFilter(wedding.is_paid, criteria.paid) &&
      matchesWeddingQuery(wedding, query),
  );
}

export function mapAdminWeddingRow(
  wedding: {
    id: string;
    slug: string;
    status: string;
    is_paid: boolean;
    starter_credits_remaining: number;
    published_design_version_id: string | null;
    published_at: string | null;
    created_at: string;
  },
  lookups: {
    ownerByWeddingId: ReadonlyMap<string, string>;
    profileById: ReadonlyMap<
      string,
      { display_name: string | null; wallet_credits_balance: number }
    >;
    emailByUserId: ReadonlyMap<string, string>;
  },
): AdminWeddingRecord {
  const ownerId = lookups.ownerByWeddingId.get(wedding.id) ?? null;
  const ownerProfile = ownerId ? lookups.profileById.get(ownerId) : undefined;
  return {
    ...wedding,
    owner_id: ownerId,
    owner_name: ownerProfile?.display_name ?? null,
    owner_email: ownerId ? (lookups.emailByUserId.get(ownerId) ?? null) : null,
    owner_wallet_credits: ownerProfile?.wallet_credits_balance ?? 0,
  };
}

export function filterAdminUsers(
  users: readonly AdminUserRecord[],
  query: string,
): AdminUserRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...users];
  return users.filter((user) => {
    const haystack =
      `${user.display_name ?? ''} ${user.email ?? ''}`.toLowerCase();
    return haystack.includes(q);
  });
}
