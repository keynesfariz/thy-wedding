'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { formatBillingRpcError } from './format';
import {
  cancelOrRejectBillingOrderSchema,
  submitCreditTopupSchema,
} from './schemas';

const DUPLICATE_TOPUP_ORDER_MSG =
  'You already have a credit top-up order pending verification.';

export async function submitCreditTopupAction(input: {
  creditPackCode: string;
  transferReference?: string;
  coupleNote?: string;
}): Promise<{ orderId?: string; totalIdr?: number; error?: string }> {
  await requireUser();
  const parsed = submitCreditTopupSchema.safeParse(input);
  if (!parsed.success) return { error: 'Select a valid credit pack.' };

  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .rpc('submit_billing_order', {
      p_order_kind: 'credit_topup',
      p_credit_pack_code: parsed.data.creditPackCode,
      p_transfer_reference: parsed.data.transferReference,
      p_couple_note: parsed.data.coupleNote,
    })
    .single();
  if (error) {
    return {
      error: formatBillingRpcError(
        error,
        DUPLICATE_TOPUP_ORDER_MSG,
        'Could not submit credit top-up order.',
      ),
    };
  }

  revalidatePath('/dashboard/account');
  return { orderId: data.order_id, totalIdr: data.total_idr };
}

export async function cancelCreditTopupAction(input: {
  orderId: string;
  reason?: string;
}): Promise<{ error?: string }> {
  await requireUser();
  const parsed = cancelOrRejectBillingOrderSchema.safeParse(input);
  if (!parsed.success) return { error: 'Invalid order cancellation request.' };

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
        DUPLICATE_TOPUP_ORDER_MSG,
        'Could not cancel credit top-up order.',
      ),
    };
  }

  revalidatePath('/dashboard/account');
  return {};
}
