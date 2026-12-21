'use server';

import { refresh } from 'next/cache';
import { requireSaasAdmin } from '@/lib/admin/auth';
import { formatAdminActionError } from '@/lib/admin/format';
import { pricingCatalogUpdateSchema } from '@/lib/billing/schemas';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';

interface UpdatePricingCatalogInput {
  code: string;
  label: string;
  description?: string;
  priceIdr: number;
  creditsGranted: number;
  isActive: boolean;
}

export async function updatePricingCatalogItemAction(
  input: UpdatePricingCatalogInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { user, supabase } = await requireSaasAdmin();
    const parsed = pricingCatalogUpdateSchema.parse(input);

    const { error } = await supabase
      .from('pricing_catalog')
      .update({
        label: parsed.label,
        description: parsed.description ?? null,
        price_idr: parsed.priceIdr,
        credits_granted: parsed.creditsGranted,
        is_active: parsed.isActive,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq('code', parsed.code);

    if (error) return { ok: false, error: error.message };

    invalidateImmediate([cacheTags.pricingCatalog()]);
    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}
