'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getMemberships, requireUser } from '@/lib/auth/session';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { formatBillingRpcError } from './format';
import { PAID_FEATURE_KEYS } from './payment-instructions';
import {
  cancelOrRejectBillingOrderSchema,
  submitWeddingOrderSchema,
} from './schemas';

const toggleFeatureSchema = z.object({
  weddingId: z.uuid(),
  featureKey: z.enum(PAID_FEATURE_KEYS),
  enabled: z.boolean(),
});

const cancelWeddingOrderSchema = cancelOrRejectBillingOrderSchema.extend({
  weddingId: z.uuid(),
});

async function requireWeddingOwner(weddingId: string) {
  await requireUser();
  const membership = (await getMemberships()).find(
    (m) => m.wedding_id === weddingId && m.role === 'owner',
  );
  if (!membership) return null;
  return { slug: membership.weddings.slug };
}

const DUPLICATE_WEDDING_ORDER_MSG =
  'An order is already pending verification for this wedding.';

export async function togglePaidFeatureAction(input: {
  weddingId: string;
  featureKey: string;
  enabled: boolean;
}): Promise<{ error?: string }> {
  const parsed = toggleFeatureSchema.safeParse(input);
  if (!parsed.success) return { error: 'Invalid feature selection.' };
  const owner = await requireWeddingOwner(parsed.data.weddingId);
  if (!owner) return { error: 'Owner only' };

  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from('wedding_features')
    .update({ enabled: parsed.data.enabled })
    .eq('wedding_id', parsed.data.weddingId)
    .eq('feature_key', parsed.data.featureKey)
    .eq('is_paid_feature', true)
    .neq('billing_status', 'pending_verification')
    .select('id')
    .maybeSingle();
  if (error) return { error: 'Could not update feature. Please try again.' };
  if (!data) {
    return {
      error:
        'This feature is locked while payment is pending verification or unavailable.',
    };
  }

  invalidateImmediate([
    cacheTags.wedding(parsed.data.weddingId),
    cacheTags.weddingSlug(owner.slug),
  ]);
  revalidatePath(`/dashboard/weddings/${parsed.data.weddingId}`, 'layout');
  return {};
}

export async function submitWeddingOrderAction(input: {
  weddingId: string;
  orderKind: 'initial_publish' | 'delta_upgrade';
  transferReference?: string;
  coupleNote?: string;
}): Promise<{ orderId?: string; totalIdr?: number; error?: string }> {
  const parsed = submitWeddingOrderSchema.safeParse(input);
  if (!parsed.success)
    return { error: 'Check your payment confirmation details.' };
  const owner = await requireWeddingOwner(parsed.data.weddingId);
  if (!owner) return { error: 'Owner only' };

  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .rpc('submit_billing_order', {
      p_order_kind: parsed.data.orderKind,
      p_wedding_id: parsed.data.weddingId,
      p_transfer_reference: parsed.data.transferReference,
      p_couple_note: parsed.data.coupleNote,
    })
    .single();
  if (error) {
    return {
      error: formatBillingRpcError(
        error,
        DUPLICATE_WEDDING_ORDER_MSG,
        'Could not submit billing order.',
      ),
    };
  }

  revalidatePath(`/dashboard/weddings/${parsed.data.weddingId}`, 'layout');
  return { orderId: data.order_id, totalIdr: data.total_idr };
}

export async function cancelPendingWeddingOrderAction(input: {
  weddingId: string;
  orderId: string;
  reason?: string;
}): Promise<{ error?: string }> {
  const parsed = cancelWeddingOrderSchema.safeParse(input);
  if (!parsed.success) return { error: 'Invalid order cancellation request.' };
  const owner = await requireWeddingOwner(parsed.data.weddingId);
  if (!owner) return { error: 'Owner only' };

  const db = await createSupabaseServerClient();
  const { error } = await db
    .rpc('cancel_or_reject_billing_order', {
      p_order_id: parsed.data.orderId,
      p_reason: parsed.data.reason,
    })
    .single();
  if (error) {
    return {
      error: formatBillingRpcError(
        error,
        DUPLICATE_WEDDING_ORDER_MSG,
        'Could not cancel pending order.',
      ),
    };
  }

  revalidatePath(`/dashboard/weddings/${parsed.data.weddingId}`, 'layout');
  return {};
}
