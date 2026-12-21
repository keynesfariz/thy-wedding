import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheTags } from '@/lib/cache/tags';

const mocks = vi.hoisted(() => ({
  requireSaasAdmin: vi.fn(),
  invalidateImmediate: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/cache', () => ({
  refresh: mocks.refresh,
}));

vi.mock('@/lib/admin/auth', () => ({
  requireSaasAdmin: mocks.requireSaasAdmin,
}));

vi.mock('@/lib/cache/tags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/cache/tags')>();
  return {
    ...actual,
    invalidateImmediate: mocks.invalidateImmediate,
  };
});

import { updatePricingCatalogItemAction } from '@/app/(saas)/(admin)/admin/pricing/actions';

const ADMIN_ID = '019c0000-0000-7000-8000-000000000999';

function createCatalogSupabaseMock(error: { message: string } | null = null) {
  const eq = vi.fn().mockResolvedValue({ error });
  const update = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ update });
  return { from, update, eq };
}

describe('Pricing Catalog Server Action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects non-admin callers', async () => {
    mocks.requireSaasAdmin.mockRejectedValue(
      new Error('Forbidden: SaaS Admin access required'),
    );

    const result = await updatePricingCatalogItemAction({
      code: 'base_wedding',
      label: 'Base Wedding',
      description: 'Core wedding invitation',
      priceIdr: 129000,
      creditsGranted: 0,
      isActive: true,
    });

    expect(result).toEqual({
      ok: false,
      error: 'Forbidden: SaaS Admin access required',
    });
    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();
  });

  it('rejects negative or non-integer IDR prices', async () => {
    const mock = createCatalogSupabaseMock();
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase: { from: mock.from },
    });

    const negative = await updatePricingCatalogItemAction({
      code: 'base_wedding',
      label: 'Base Wedding',
      priceIdr: -1000,
      creditsGranted: 0,
      isActive: true,
    });
    expect(negative.ok).toBe(false);

    const fractional = await updatePricingCatalogItemAction({
      code: 'base_wedding',
      label: 'Base Wedding',
      priceIdr: 99000.5,
      creditsGranted: 0,
      isActive: true,
    });
    expect(fractional.ok).toBe(false);
    expect(mock.from).not.toHaveBeenCalled();
  });

  it('updates pricing_catalog with updated_by and invalidates pricing-catalog immediately', async () => {
    const mock = createCatalogSupabaseMock();
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase: { from: mock.from },
    });

    const result = await updatePricingCatalogItemAction({
      code: 'credit_pack_10',
      label: '10 AI Credits Pack',
      description: 'Top up personal AI wallet',
      priceIdr: 55000,
      creditsGranted: 12,
      isActive: true,
    });

    expect(result).toEqual({ ok: true });
    expect(mock.from).toHaveBeenCalledWith('pricing_catalog');
    expect(mock.update).toHaveBeenCalledWith(
      expect.objectContaining({
        label: '10 AI Credits Pack',
        description: 'Top up personal AI wallet',
        price_idr: 55000,
        credits_granted: 12,
        is_active: true,
        updated_by: ADMIN_ID,
      }),
    );
    expect(mock.eq).toHaveBeenCalledWith('code', 'credit_pack_10');
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.pricingCatalog(),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });
});
