import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheTags } from '@/lib/cache/tags';

const mocks = vi.hoisted(() => ({
  requireSaasAdmin: vi.fn(),
  createSupabaseAdminClient: vi.fn(),
  invalidateImmediate: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/cache', () => ({
  refresh: mocks.refresh,
}));

vi.mock('@/lib/admin/auth', () => ({
  requireSaasAdmin: mocks.requireSaasAdmin,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: mocks.createSupabaseAdminClient,
}));

vi.mock('@/lib/cache/tags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/cache/tags')>();
  return {
    ...actual,
    invalidateImmediate: mocks.invalidateImmediate,
  };
});

import {
  createStudioDesignAction,
  publishStudioVersionAction,
  toggleStudioDesignPublishAction,
  updateStudioDesignAction,
} from '@/app/(saas)/(admin)/admin/studio-designs/actions';
import { collectStudioInvalidationTags } from '@/lib/admin/studio-designs';

const ADMIN_ID = '019c0000-0000-7000-8000-000000000999';
const DESIGN_ID = '019c0000-0000-7000-8000-000000000401';
const VERSION_1_ID = '019c0000-0000-7000-8000-000000000501';
const VERSION_2_ID = '019c0000-0000-7000-8000-000000000502';

describe('collectStudioInvalidationTags', () => {
  it('includes gallery, gallery:<designId>, and deduplicated design-version tags', () => {
    expect(
      collectStudioInvalidationTags(DESIGN_ID, [
        VERSION_1_ID,
        null,
        VERSION_2_ID,
        VERSION_1_ID,
      ]),
    ).toEqual([
      cacheTags.gallery(),
      cacheTags.galleryDesign(DESIGN_ID),
      cacheTags.designVersion(VERSION_1_ID),
      cacheTags.designVersion(VERSION_2_ID),
    ]);
  });
});

describe('Studio Designs Admin Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects non-admin callers on createStudioDesignAction', async () => {
    mocks.requireSaasAdmin.mockRejectedValue(
      new Error('Forbidden: SaaS Admin access required'),
    );

    const result = await createStudioDesignAction({
      name: 'Minimalist Ivory',
      studioPriceIdr: 49000,
    });

    expect(result).toEqual({
      ok: false,
      error: 'Forbidden: SaaS Admin access required',
    });
    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();
  });

  it('creates a studio design with wedding_id = null, starter v1 snapshot, and immediate cache invalidation', async () => {
    const designInsert = vi.fn(() => ({
      select: () => ({
        single: vi.fn().mockResolvedValue({
          data: { id: DESIGN_ID },
          error: null,
        }),
      }),
    }));
    const versionInsert = vi.fn(() => ({
      select: () => ({
        single: vi.fn().mockResolvedValue({
          data: { id: VERSION_1_ID },
          error: null,
        }),
      }),
    }));
    const designUpdate = vi.fn(() => ({
      eq: vi.fn(() => ({
        eq: vi.fn(() => ({
          is: vi.fn().mockResolvedValue({ error: null }),
        })),
      })),
    }));

    const supabase = {
      from: vi.fn((table: string) => {
        if (table === 'designs') {
          return { insert: designInsert, update: designUpdate };
        }
        throw new Error(`Unexpected authenticated table: ${table}`);
      }),
    };
    const adminDb = {
      from: vi.fn((table: string) => {
        if (table === 'design_versions') {
          return { insert: versionInsert };
        }
        throw new Error(`Unexpected admin table: ${table}`);
      }),
    };
    mocks.createSupabaseAdminClient.mockReturnValue(adminDb);

    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await createStudioDesignAction({
      name: 'Botanical Ivory',
      studioPriceIdr: 59000,
    });

    expect(result).toEqual({ ok: true, designId: DESIGN_ID });
    expect(designInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'studio',
        wedding_id: null,
        creator_id: ADMIN_ID,
        name: 'Botanical Ivory',
        studio_price_idr: 59000,
        studio_published: false,
      }),
    );
    expect(versionInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        design_id: DESIGN_ID,
        version_number: 1,
        source: 'studio_seed',
        created_by: ADMIN_ID,
      }),
    );
    expect(designUpdate).toHaveBeenCalledWith({
      current_version_id: VERSION_1_ID,
    });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.gallery(),
      cacheTags.galleryDesign(DESIGN_ID),
      cacheTags.designVersion(VERSION_1_ID),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('rejects negative studio prices on updateStudioDesignAction', async () => {
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase: { from: vi.fn() },
    });

    const result = await updateStudioDesignAction({
      designId: DESIGN_ID,
      name: 'Botanical Ivory',
      studioPriceIdr: -1000,
    });

    expect(result.ok).toBe(false);
    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();
  });

  it('updates studio design name and integer IDR price and invalidates published version cache tag', async () => {
    const eqKind = vi.fn(() => ({
      is: vi.fn(() => ({
        select: () => ({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: DESIGN_ID,
              studio_published_version_id: VERSION_1_ID,
            },
            error: null,
          }),
        }),
      })),
    }));
    const supabase = {
      from: vi.fn(() => ({
        update: vi.fn(() => ({
          eq: vi.fn(() => ({ eq: eqKind })),
        })),
      })),
    };
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await updateStudioDesignAction({
      designId: DESIGN_ID,
      name: 'Botanical Gold',
      studioPriceIdr: 0,
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.gallery(),
      cacheTags.galleryDesign(DESIGN_ID),
      cacheTags.designVersion(VERSION_1_ID),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });
});

describe('Studio Design publication actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects non-admin callers on publishStudioVersionAction and toggleStudioDesignPublishAction', async () => {
    mocks.requireSaasAdmin.mockRejectedValue(
      new Error('Forbidden: SaaS Admin access required'),
    );

    await expect(
      publishStudioVersionAction({
        designId: DESIGN_ID,
        versionId: VERSION_1_ID,
        studioPublished: true,
      }),
    ).resolves.toEqual({
      ok: false,
      error: 'Forbidden: SaaS Admin access required',
    });

    await expect(
      toggleStudioDesignPublishAction({
        designId: DESIGN_ID,
        studioPublished: true,
      }),
    ).resolves.toEqual({
      ok: false,
      error: 'Forbidden: SaaS Admin access required',
    });

    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();
  });

  it('sets studio_published_version_id on toggleStudioDesignPublishAction publish and clears it on unpublish', async () => {
    const updateFn = vi.fn(() => ({
      eq: () => ({
        eq: () => ({
          is: vi.fn().mockResolvedValue({ error: null }),
        }),
      }),
    }));
    const maybeSingle = vi
      .fn()
      .mockResolvedValueOnce({
        data: {
          id: DESIGN_ID,
          current_version_id: VERSION_2_ID,
          studio_published: false,
          studio_published_version_id: null,
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          id: DESIGN_ID,
          current_version_id: VERSION_2_ID,
          studio_published: true,
          studio_published_version_id: VERSION_1_ID,
        },
        error: null,
      });
    const supabase = {
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              is: () => ({
                maybeSingle,
              }),
            }),
          }),
        }),
        update: updateFn,
      })),
    };
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const published = await toggleStudioDesignPublishAction({
      designId: DESIGN_ID,
      studioPublished: true,
    });
    expect(published).toEqual({ ok: true });
    expect(updateFn).toHaveBeenCalledWith(
      expect.objectContaining({
        studio_published: true,
        studio_published_version_id: VERSION_2_ID,
      }),
    );

    const unpublished = await toggleStudioDesignPublishAction({
      designId: DESIGN_ID,
      studioPublished: false,
    });
    expect(unpublished).toEqual({ ok: true });
    expect(updateFn).toHaveBeenCalledWith(
      expect.objectContaining({
        studio_published: false,
        studio_published_version_id: null,
      }),
    );
    expect(mocks.invalidateImmediate).toHaveBeenLastCalledWith([
      cacheTags.gallery(),
      cacheTags.galleryDesign(DESIGN_ID),
      cacheTags.designVersion(VERSION_1_ID),
    ]);
  });

  it('blocks publishing a studio design when current_version_id is null', async () => {
    const supabase = {
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              is: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: DESIGN_ID,
                    current_version_id: null,
                    studio_published: false,
                  },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      })),
    };
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await toggleStudioDesignPublishAction({
      designId: DESIGN_ID,
      studioPublished: true,
    });

    expect(result).toEqual({
      ok: false,
      error: 'Cannot publish a Studio Design without an active version.',
    });
    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();
  });

  it('updates studio_published_version_id without altering current_version_id and invalidates previous and new published version tags', async () => {
    const updateFn = vi.fn<(payload: Record<string, unknown>) => unknown>(
      () => ({
        eq: () => ({
          eq: () => ({
            is: vi.fn().mockResolvedValue({ error: null }),
          }),
        }),
      }),
    );
    const supabase = {
      from: vi.fn((table: string) => {
        if (table === 'designs') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  is: () => ({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: {
                        id: DESIGN_ID,
                        current_version_id: VERSION_1_ID,
                        studio_published: true,
                        studio_published_version_id: VERSION_1_ID,
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
            update: updateFn,
          };
        }
        if (table === 'design_versions') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: VERSION_2_ID },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    };
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await publishStudioVersionAction({
      designId: DESIGN_ID,
      versionId: VERSION_2_ID,
      studioPublished: true,
    });

    expect(result).toEqual({ ok: true });
    const updatePayload = updateFn.mock.calls[0]?.[0];
    expect(updatePayload).toEqual(
      expect.objectContaining({
        studio_published: true,
        studio_published_version_id: VERSION_2_ID,
      }),
    );
    expect(updatePayload).not.toHaveProperty('current_version_id');
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.gallery(),
      cacheTags.galleryDesign(DESIGN_ID),
      cacheTags.designVersion(VERSION_1_ID),
      cacheTags.designVersion(VERSION_2_ID),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('clears studio_published_version_id on explicit unpublish without changing current_version_id', async () => {
    const updateFn = vi.fn<(payload: Record<string, unknown>) => unknown>(
      () => ({
        eq: () => ({
          eq: () => ({
            is: vi.fn().mockResolvedValue({ error: null }),
          }),
        }),
      }),
    );
    const supabase = {
      from: vi.fn((table: string) => {
        if (table === 'designs') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  is: () => ({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: {
                        id: DESIGN_ID,
                        current_version_id: VERSION_2_ID,
                        studio_published: true,
                        studio_published_version_id: VERSION_1_ID,
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
            update: updateFn,
          };
        }
        if (table === 'design_versions') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: VERSION_1_ID },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    };
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await publishStudioVersionAction({
      designId: DESIGN_ID,
      versionId: VERSION_1_ID,
      studioPublished: false,
    });

    expect(result).toEqual({ ok: true });
    const updatePayload = updateFn.mock.calls[0]?.[0];
    expect(updatePayload).toEqual(
      expect.objectContaining({
        studio_published: false,
        studio_published_version_id: null,
      }),
    );
    expect(updatePayload).not.toHaveProperty('current_version_id');
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.gallery(),
      cacheTags.galleryDesign(DESIGN_ID),
      cacheTags.designVersion(VERSION_1_ID),
    ]);
  });
});
