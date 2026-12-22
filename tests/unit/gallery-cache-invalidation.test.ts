import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockRequireUser = vi.fn();
const mockGetMemberships = vi.fn();
const mockInvalidateImmediate = vi.fn();
const mockInvalidateSWR = vi.fn();
const mockRevalidatePath = vi.fn();
const mockServerFrom = vi.fn();
const mockAdminFrom = vi.fn();
const mockAdminRpc = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
  refresh: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  requireUser: () => mockRequireUser(),
  getMemberships: () => mockGetMemberships(),
}));

vi.mock('@/lib/cache/tags', () => ({
  cacheTags: {
    wedding: (id: string) => `wedding:${id}`,
    weddingSlug: (slug: string) => `wedding-slug:${slug}`,
    designVersion: (id: string) => `design-version:${id}`,
    gallery: () => 'gallery',
    galleryDesign: (id: string) => `gallery:${id}`,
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
    rpc: mockAdminRpc,
  })),
}));

import { saveName } from '@/app/(saas)/(dashboard)/dashboard/account/save';
import { publishVersion } from '@/components/canvas/actions';
import { publishWeddingLiveAction } from '@/lib/billing/publish-actions';

const USER_ID = '01950000-0000-7000-8000-000000000010';
const WEDDING_ID = '01950000-0000-7000-8000-000000000001';
const DESIGN_ID = '01950000-0000-7000-8000-000000000002';
const PARENT_DESIGN_ID = '01950000-0000-7000-8000-000000000003';
const VERSION_ID = '01950000-0000-7000-8000-000000000004';

describe('Gallery & Remix cache-tag invalidation hygiene', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireUser.mockResolvedValue({ id: USER_ID, app_metadata: {} });
    mockGetMemberships.mockResolvedValue([
      { wedding_id: WEDDING_ID, role: 'owner' },
    ]);
  });

  it('invalidates parent gallery:<parentDesignId> and SWR gallery when publishVersion publishes a Remix Design', async () => {
    mockAdminRpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValue({
        data: {
          wedding_slug: 'alya-dimas',
          replaced: null,
          old_listing: null,
          new_listing: DESIGN_ID,
        },
        error: null,
      }),
    });
    mockAdminFrom.mockReturnValueOnce({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { parent_design_id: PARENT_DESIGN_ID },
        error: null,
      }),
    });

    const error = await publishVersion({
      weddingId: WEDDING_ID,
      designId: DESIGN_ID,
      versionId: VERSION_ID,
    });

    expect(error).toBeNull();
    expect(mockInvalidateImmediate).toHaveBeenCalledWith(
      expect.arrayContaining([
        `gallery:${DESIGN_ID}`,
        `gallery:${PARENT_DESIGN_ID}`,
        `design-version:${VERSION_ID}`,
      ]),
    );
    expect(mockInvalidateSWR).toHaveBeenCalledWith('gallery');
  });

  it('invalidates parent gallery:<parentDesignId> and SWR gallery when publishWeddingLiveAction publishes a Remix Design', async () => {
    // 1. select wedding
    mockServerFrom.mockReturnValueOnce({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: WEDDING_ID,
          slug: 'alya-dimas',
          is_paid: true,
          status: 'draft',
          published_design_version_id: VERSION_ID,
        },
        error: null,
      }),
    });
    // 2. loadPublishedDesignMeta -> design_versions
    mockServerFrom.mockReturnValueOnce({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: VERSION_ID,
          designs: {
            id: DESIGN_ID,
            tier: 'open',
            exclusive_billing_status: 'none',
            showcase_in_gallery: false,
            parent_design_id: PARENT_DESIGN_ID,
          },
        },
        error: null,
      }),
    });
    // 3. studio_design_locked RPC
    mockAdminRpc.mockResolvedValueOnce({ data: false, error: null });
    // 4. update weddings status = 'published'
    mockServerFrom.mockReturnValueOnce({
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi
        .fn()
        .mockResolvedValue({ data: { id: WEDDING_ID }, error: null }),
    });

    const result = await publishWeddingLiveAction({ weddingId: WEDDING_ID });
    expect(result).toEqual({});
    expect(mockInvalidateImmediate).toHaveBeenCalledWith(
      expect.arrayContaining([
        `wedding:${WEDDING_ID}`,
        'wedding-slug:alya-dimas',
        `design-version:${VERSION_ID}`,
        `gallery:${DESIGN_ID}`,
        `gallery:${PARENT_DESIGN_ID}`,
      ]),
    );
    expect(mockInvalidateSWR).toHaveBeenCalledWith('gallery');
  });

  it('invalidates gallery and gallery:<designId> when saveName updates display_name of a published Community Design creator', async () => {
    mockServerFrom.mockReturnValueOnce({
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: USER_ID }, error: null }),
    });
    mockAdminFrom.mockReturnValueOnce({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      then: undefined,
      // second eq returns resolved promise
    });
    const designQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
    };
    designQuery.eq.mockReturnValueOnce(designQuery).mockResolvedValueOnce({
      data: [
        {
          id: DESIGN_ID,
          weddings: {
            status: 'published',
            published_design_version_id: VERSION_ID,
          },
          versions: [{ id: VERSION_ID }],
        },
      ],
      error: null,
    });
    mockAdminFrom.mockReset();
    mockAdminFrom.mockReturnValueOnce(designQuery);

    const form = new FormData();
    form.set('name', 'Alya Studio');
    const message = await saveName('', form);

    expect(message).toBe('Name saved');
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `gallery:${DESIGN_ID}`,
    ]);
    expect(mockInvalidateSWR).toHaveBeenCalledWith('gallery');
  });

  it('skips gallery invalidation when saveName updates a user with no published Community Designs', async () => {
    mockServerFrom.mockReturnValueOnce({
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: USER_ID }, error: null }),
    });
    const designQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
    };
    designQuery.eq.mockReturnValueOnce(designQuery).mockResolvedValueOnce({
      data: [
        {
          id: DESIGN_ID,
          weddings: { status: 'draft', published_design_version_id: null },
          versions: [{ id: VERSION_ID }],
        },
      ],
      error: null,
    });
    mockAdminFrom.mockReturnValueOnce(designQuery);

    const form = new FormData();
    form.set('name', 'Alya Studio');
    const message = await saveName('', form);

    expect(message).toBe('Name saved');
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
    expect(mockInvalidateSWR).not.toHaveBeenCalled();
  });
});
