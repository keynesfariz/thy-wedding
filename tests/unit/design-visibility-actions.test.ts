import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetWedding = vi.fn();
const mockRequireUser = vi.fn();
const mockRefresh = vi.fn();
const mockInvalidateImmediate = vi.fn();
const mockInvalidateSWR = vi.fn();
const mockServerFrom = vi.fn();
const mockAdminFrom = vi.fn();

vi.mock('next/cache', () => ({
  refresh: () => mockRefresh(),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: (weddingId: string) => mockGetWedding(weddingId),
  requireUser: () => mockRequireUser(),
}));

vi.mock('@/lib/cache/tags', () => ({
  cacheTags: {
    gallery: () => 'gallery',
    galleryDesign: (id: string) => `gallery:${id}`,
    designVersion: (id: string) => `design-version:${id}`,
  },
  invalidateImmediate: (tags: unknown) => mockInvalidateImmediate(tags),
  invalidateSWR: (tags: unknown) => mockInvalidateSWR(tags),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: mockServerFrom,
  })),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: vi.fn(() => ({
    from: mockAdminFrom,
  })),
}));

import {
  updateDesignShowcase,
  updateDesignTier,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/designs/actions';

const WEDDING_ID = '01950000-0000-7000-8000-000000000001';
const DESIGN_ID = '01950000-0000-7000-8000-000000000002';
const VERSION_ID = '01950000-0000-7000-8000-000000000003';

function mockSelectChain(result: unknown) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
    single: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

function mockUpdateChain(result: unknown) {
  const updatePayload = vi.fn();
  const chain = {
    update: vi.fn((payload: unknown) => {
      updatePayload(payload);
      return chain;
    }),
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
  return { chain, updatePayload };
}

describe('Dashboard Designs visibility Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireUser.mockResolvedValue({
      id: '01950000-0000-7000-8000-000000000010',
      app_metadata: {},
    });
  });

  it('blocks Editors from changing tier or showcase_in_gallery', async () => {
    mockGetWedding.mockResolvedValue({
      wedding: { id: WEDDING_ID, published_design_version_id: null },
      role: 'editor',
    });

    expect(await updateDesignTier(WEDDING_ID, DESIGN_ID, 'exclusive')).toBe(
      'Owner only',
    );
    expect(await updateDesignShowcase(WEDDING_ID, DESIGN_ID, true)).toBe(
      'Owner only',
    );
    expect(mockServerFrom).not.toHaveBeenCalled();
    expect(mockAdminFrom).not.toHaveBeenCalled();
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('sets exclusive_billing_status to unpaid when Owner switches an unpaid Open design to Exclusive and invalidates cache tags', async () => {
    mockGetWedding.mockResolvedValue({
      wedding: { id: WEDDING_ID, published_design_version_id: VERSION_ID },
      role: 'owner',
    });

    mockServerFrom.mockReturnValueOnce(
      mockSelectChain({
        data: {
          id: DESIGN_ID,
          tier: 'open',
          exclusive_billing_status: 'none',
          current_version_id: VERSION_ID,
        },
        error: null,
      }),
    );

    const { chain: adminUpdate, updatePayload } = mockUpdateChain({
      data: { id: DESIGN_ID },
      error: null,
    });
    mockAdminFrom.mockReturnValueOnce(adminUpdate);

    const error = await updateDesignTier(WEDDING_ID, DESIGN_ID, 'exclusive');
    expect(error).toBeNull();
    expect(updatePayload).toHaveBeenCalledWith({
      tier: 'exclusive',
      exclusive_billing_status: 'unpaid',
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `gallery:${DESIGN_ID}`,
      `design-version:${VERSION_ID}`,
    ]);
    expect(mockInvalidateSWR).toHaveBeenCalledWith('gallery');
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('preserves paid exclusive_billing_status when toggling Exclusive -> Open -> Exclusive', async () => {
    mockGetWedding.mockResolvedValue({
      wedding: { id: WEDDING_ID, published_design_version_id: VERSION_ID },
      role: 'owner',
    });

    // Exclusive (paid) -> Open
    mockServerFrom.mockReturnValueOnce(
      mockSelectChain({
        data: {
          id: DESIGN_ID,
          tier: 'exclusive',
          exclusive_billing_status: 'paid',
          current_version_id: VERSION_ID,
        },
        error: null,
      }),
    );
    const { chain: openUpdate, updatePayload: openPayload } = mockUpdateChain({
      data: { id: DESIGN_ID },
      error: null,
    });
    mockServerFrom.mockReturnValueOnce(openUpdate);

    expect(await updateDesignTier(WEDDING_ID, DESIGN_ID, 'open')).toBeNull();
    expect(openPayload).toHaveBeenCalledWith({
      tier: 'open',
      showcase_in_gallery: false,
    });
    expect(mockAdminFrom).not.toHaveBeenCalled();

    // Open (still paid) -> Exclusive
    mockServerFrom.mockReturnValueOnce(
      mockSelectChain({
        data: {
          id: DESIGN_ID,
          tier: 'open',
          exclusive_billing_status: 'paid',
          current_version_id: VERSION_ID,
        },
        error: null,
      }),
    );
    const { chain: exclusiveUpdate, updatePayload: exclusivePayload } =
      mockUpdateChain({
        data: { id: DESIGN_ID },
        error: null,
      });
    mockServerFrom.mockReturnValueOnce(exclusiveUpdate);

    expect(
      await updateDesignTier(WEDDING_ID, DESIGN_ID, 'exclusive'),
    ).toBeNull();
    expect(exclusivePayload).toHaveBeenCalledWith({
      tier: 'exclusive',
    });
    expect(mockAdminFrom).not.toHaveBeenCalled();
  });

  it('allows Owner to toggle showcase_in_gallery on an Exclusive design and invalidates canonical tags', async () => {
    mockGetWedding.mockResolvedValue({
      wedding: { id: WEDDING_ID, published_design_version_id: VERSION_ID },
      role: 'owner',
    });

    const { chain: updateChain, updatePayload } = mockUpdateChain({
      data: { id: DESIGN_ID, current_version_id: VERSION_ID },
      error: null,
    });
    mockServerFrom.mockReturnValueOnce(updateChain);

    const error = await updateDesignShowcase(WEDDING_ID, DESIGN_ID, true);
    expect(error).toBeNull();
    expect(updatePayload).toHaveBeenCalledWith({ showcase_in_gallery: true });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `gallery:${DESIGN_ID}`,
      `design-version:${VERSION_ID}`,
    ]);
    expect(mockInvalidateSWR).toHaveBeenCalledWith('gallery');
  });
});
