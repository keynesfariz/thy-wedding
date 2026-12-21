'use server';

import { refresh } from 'next/cache';
import { requireSaasAdmin } from '@/lib/admin/auth';
import { formatAdminActionError } from '@/lib/admin/format';
import {
  collectSlugOverrideTags,
  collectWeddingLifecycleTags,
} from '@/lib/admin/wedding-tags';
import {
  adminOverrideSlugSchema,
  adminWeddingLifecycleSchema,
} from '@/lib/admin/weddings';
import {
  adminAdjustCreditsSchema,
  adminPaymentAdjustmentSchema,
} from '@/lib/billing/schemas';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

type AdminDb = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function loadWeddingGalleryContext(supabase: AdminDb, weddingId: string) {
  const [{ data: wedding }, { data: designs }] = await Promise.all([
    supabase
      .from('weddings')
      .select('published_design_version_id')
      .eq('id', weddingId)
      .maybeSingle(),
    supabase.from('designs').select('id').eq('wedding_id', weddingId),
  ]);

  return {
    publishedDesignVersionId: wedding?.published_design_version_id ?? null,
    galleryDesignIds: (designs ?? []).map((design) => design.id),
  };
}

export async function adminAdjustCreditsAction(input: {
  bucket: 'user_wallet' | 'wedding_starter';
  delta: number;
  reason: 'admin_grant' | 'admin_adjustment';
  note: string;
  userId?: string;
  weddingId?: string;
}): Promise<{ ok: true; newBalance: number } | { ok: false; error: string }> {
  try {
    const { user, supabase } = await requireSaasAdmin();
    const parsed = adminAdjustCreditsSchema.parse(input);

    const { data, error } = await supabase.rpc('admin_adjust_user_credits', {
      p_bucket: parsed.bucket,
      p_delta: parsed.delta,
      p_reason: parsed.reason,
      p_note: parsed.note,
      p_user_id: parsed.userId,
      p_wedding_id: parsed.weddingId,
      p_recorded_by: user.id,
    });

    if (error) return { ok: false, error: error.message };

    const row = Array.isArray(data) ? data[0] : data;
    if (parsed.weddingId) {
      invalidateImmediate([cacheTags.wedding(parsed.weddingId)]);
    }

    refresh();
    return { ok: true, newBalance: row?.new_balance ?? 0 };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}

export async function adminRecordPaymentAdjustmentAction(input: {
  entryType: 'refund' | 'adjustment' | 'revert';
  amountIdr: number;
  paymentMethod: string;
  adminNotes: string;
  weddingId?: string;
  billingOrderId?: string;
  referenceCode?: string;
  markOrderRefunded?: boolean;
  revertWeddingUnpaid?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { user, supabase } = await requireSaasAdmin();
    const parsed = adminPaymentAdjustmentSchema.parse(input);

    const { data, error } = await supabase.rpc(
      'admin_record_payment_adjustment',
      {
        p_entry_type: parsed.entryType,
        p_amount_idr: parsed.amountIdr,
        p_payment_method: parsed.paymentMethod,
        p_admin_notes: parsed.adminNotes,
        p_wedding_id: parsed.weddingId,
        p_billing_order_id: parsed.billingOrderId,
        p_reference_code: parsed.referenceCode,
        p_mark_order_refunded: parsed.markOrderRefunded,
        p_revert_wedding_unpaid: parsed.revertWeddingUnpaid,
        p_recorded_by: user.id,
      },
    );

    if (error) return { ok: false, error: error.message };

    const row = Array.isArray(data) ? data[0] : data;
    const weddingId = row?.wedding_id ?? parsed.weddingId ?? null;
    if (weddingId) {
      const context = await loadWeddingGalleryContext(supabase, weddingId);
      invalidateImmediate(
        collectWeddingLifecycleTags({
          weddingId,
          weddingSlug: row?.wedding_slug ?? null,
          publishedDesignVersionId: context.publishedDesignVersionId,
          galleryDesignIds: context.galleryDesignIds,
        }),
      );
    }

    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}

export async function adminUpdateWeddingLifecycleAction(input: {
  weddingId: string;
  status: 'unpublished' | 'archived';
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase } = await requireSaasAdmin();
    const parsed = adminWeddingLifecycleSchema.parse(input);

    const [{ data: wedding, error: fetchError }, { data: designs }] =
      await Promise.all([
        supabase
          .from('weddings')
          .select('id, slug, published_design_version_id')
          .eq('id', parsed.weddingId)
          .maybeSingle(),
        supabase
          .from('designs')
          .select('id')
          .eq('wedding_id', parsed.weddingId),
      ]);

    if (fetchError) return { ok: false, error: fetchError.message };
    if (!wedding) return { ok: false, error: 'Wedding not found.' };

    const { error } = await supabase
      .from('weddings')
      .update({
        status: parsed.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', parsed.weddingId);

    if (error) return { ok: false, error: error.message };

    invalidateImmediate(
      collectWeddingLifecycleTags({
        weddingId: parsed.weddingId,
        weddingSlug: wedding.slug,
        publishedDesignVersionId: wedding.published_design_version_id,
        galleryDesignIds: (designs ?? []).map((design) => design.id),
      }),
    );

    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}

export async function adminOverrideWeddingSlugAction(input: {
  weddingId: string;
  newSlug: string;
}): Promise<
  { ok: true; oldSlug: string; newSlug: string } | { ok: false; error: string }
> {
  try {
    const { supabase } = await requireSaasAdmin();
    const parsed = adminOverrideSlugSchema.parse(input);

    const { data: wedding, error: fetchError } = await supabase
      .from('weddings')
      .select('id, slug')
      .eq('id', parsed.weddingId)
      .maybeSingle();

    if (fetchError) return { ok: false, error: fetchError.message };
    if (!wedding) return { ok: false, error: 'Wedding not found.' };
    if (wedding.slug === parsed.newSlug) {
      return {
        ok: false,
        error: 'New slug must be different from the current slug.',
      };
    }

    const { error } = await supabase
      .from('weddings')
      .update({
        slug: parsed.newSlug,
        updated_at: new Date().toISOString(),
      })
      .eq('id', parsed.weddingId);

    if (error) {
      if (error.code === '23505') {
        return {
          ok: false,
          error: 'That slug is already in use by another Wedding.',
        };
      }
      return { ok: false, error: error.message };
    }

    invalidateImmediate(
      collectSlugOverrideTags(parsed.weddingId, wedding.slug, parsed.newSlug),
    );
    refresh();
    return { ok: true, oldSlug: wedding.slug, newSlug: parsed.newSlug };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}
