'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { requireSaasAdmin } from '@/lib/admin/auth';
import { formatAdminActionError } from '@/lib/admin/format';
import { collectOrderInvalidationTags } from '@/lib/admin/payment-tags';
import {
  ADMIN_PAYMENT_METHOD_VALUES,
  type AdminPaymentMethod,
} from '@/lib/admin/payments';
import {
  cancelOrRejectBillingOrderSchema,
  markBillingOrderPaidSchema,
} from '@/lib/billing/schemas';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

type AdminDb = Awaited<ReturnType<typeof createSupabaseServerClient>>;

const adminPaymentMethodSchema = z.enum(ADMIN_PAYMENT_METHOD_VALUES);

interface MarkBillingOrderPaidInput {
  orderId: string;
  paymentMethod: AdminPaymentMethod;
  referenceCode?: string;
  adminNotes?: string;
}

interface RejectBillingOrderInput {
  orderId: string;
  reason: string;
}

type AdminActionResult = { ok: true } | { ok: false; error: string };

async function loadPostApprovalContext(
  supabase: AdminDb,
  orderId: string,
  weddingId: string | null,
) {
  let publishedDesignVersionId: string | null = null;
  if (weddingId) {
    const { data: wedding } = await supabase
      .from('weddings')
      .select('published_design_version_id')
      .eq('id', weddingId)
      .maybeSingle();
    publishedDesignVersionId = wedding?.published_design_version_id ?? null;
  }

  const { data: items } = await supabase
    .from('billing_order_items')
    .select('item_type, design_id')
    .eq('billing_order_id', orderId);

  const galleryDesignIds = (items ?? [])
    .filter(
      (item) =>
        (item.item_type === 'exclusive_upgrade' ||
          item.item_type === 'studio_design') &&
        Boolean(item.design_id),
    )
    .map((item) => item.design_id as string);

  return { publishedDesignVersionId, galleryDesignIds };
}

export async function markBillingOrderPaidAction(
  input: MarkBillingOrderPaidInput,
): Promise<AdminActionResult> {
  try {
    const { user, supabase } = await requireSaasAdmin();
    const parsed = markBillingOrderPaidSchema.parse(input);
    const paymentMethod = adminPaymentMethodSchema.parse(parsed.paymentMethod);

    const { data, error } = await supabase.rpc('mark_billing_order_paid', {
      p_order_id: parsed.orderId,
      p_payment_method: paymentMethod,
      p_reference_code: parsed.referenceCode,
      p_admin_notes: parsed.adminNotes,
      p_recorded_by: user.id,
    });
    if (error) return { ok: false, error: error.message };

    const row = Array.isArray(data) ? data[0] : data;
    const weddingId = row?.wedding_id ?? null;
    const weddingSlug = row?.wedding_slug ?? null;
    const { publishedDesignVersionId, galleryDesignIds } =
      await loadPostApprovalContext(supabase, parsed.orderId, weddingId);

    const tags = collectOrderInvalidationTags({
      weddingId,
      weddingSlug,
      publishedDesignVersionId,
      galleryDesignIds,
    });
    if (tags.length > 0) {
      invalidateImmediate(tags);
    }

    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}

export async function rejectBillingOrderAction(
  input: RejectBillingOrderInput,
): Promise<AdminActionResult> {
  try {
    const { supabase } = await requireSaasAdmin();
    const parsed = cancelOrRejectBillingOrderSchema.parse(input);
    if (!parsed.reason) {
      return {
        ok: false,
        error: 'An audit reason is required to reject or cancel an order.',
      };
    }

    const { data, error } = await supabase.rpc(
      'cancel_or_reject_billing_order',
      {
        p_order_id: parsed.orderId,
        p_reason: parsed.reason,
      },
    );
    if (error) return { ok: false, error: error.message };

    const row = Array.isArray(data) ? data[0] : data;
    if (row?.wedding_id) {
      invalidateImmediate([cacheTags.wedding(row.wedding_id)]);
    }

    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}
