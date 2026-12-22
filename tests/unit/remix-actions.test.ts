import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetUser = vi.fn();
const mockRpc = vi.fn();
const mockRedirect = vi.fn((url: string) => {
  const err = new Error(`NEXT_REDIRECT:${url}`);
  (err as Error & { digest?: string }).digest = `NEXT_REDIRECT;replace;${url}`;
  throw err;
});

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    rpc: mockRpc,
  })),
}));

import { remixDesignAction } from '@/app/(saas)/(marketing)/gallery/[designId]/actions';

const SOURCE_DESIGN_ID = '01950000-0000-7000-8000-000000000001';
const TARGET_WEDDING_ID = '01950000-0000-7000-8000-000000000002';
const NEW_DESIGN_ID = '01950000-0000-7000-8000-000000000099';

describe('remixDesignAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects signed-out callers before invoking create_remix_design', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });

    const result = await remixDesignAction({
      sourceDesignId: SOURCE_DESIGN_ID,
      targetWeddingId: TARGET_WEDDING_ID,
    });

    expect(result).toEqual({ error: 'Please sign in to remix this Design.' });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('rejects malformed UUIDs', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: '01950000-0000-7000-8000-000000000010' } },
    });

    const result = await remixDesignAction({
      sourceDesignId: 'not-a-uuid',
      targetWeddingId: TARGET_WEDDING_ID,
    });

    expect(result).toEqual({
      error: 'Invalid Design or Wedding selection.',
    });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('executes create_remix_design for an authorized collaborator and redirects to AI Design Canvas', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: '01950000-0000-7000-8000-000000000010' } },
    });
    mockRpc.mockResolvedValue({
      data: [
        {
          design_id: NEW_DESIGN_ID,
          design_version_id: '01950000-0000-7000-8000-000000000100',
          wedding_id: TARGET_WEDDING_ID,
          studio_unlock_required: false,
          studio_design_id: null,
          studio_price_idr: 0,
        },
      ],
      error: null,
    });

    await expect(
      remixDesignAction({
        sourceDesignId: SOURCE_DESIGN_ID,
        targetWeddingId: TARGET_WEDDING_ID,
      }),
    ).rejects.toMatchObject({
      digest: expect.stringContaining(
        `/dashboard/weddings/${TARGET_WEDDING_ID}/designs/${NEW_DESIGN_ID}`,
      ),
    });

    expect(mockRpc).toHaveBeenCalledWith('create_remix_design', {
      p_source_design_id: SOURCE_DESIGN_ID,
      p_target_wedding_id: TARGET_WEDDING_ID,
    });
  });

  it('maps 10-Design cap error (23514) to a clear message', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: '01950000-0000-7000-8000-000000000010' } },
    });
    mockRpc.mockResolvedValue({
      data: null,
      error: { code: '23514', message: 'Maximum 10 designs per wedding' },
    });

    const result = await remixDesignAction({
      sourceDesignId: SOURCE_DESIGN_ID,
      targetWeddingId: TARGET_WEDDING_ID,
    });

    expect(result).toEqual({
      error:
        'This Wedding already has 10 Designs. Delete a draft to make room.',
    });
  });

  it('surfaces cross-account or Exclusive rejection errors (42501)', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: '01950000-0000-7000-8000-000000000010' } },
    });
    mockRpc.mockResolvedValue({
      data: null,
      error: {
        code: '42501',
        message: 'Exclusive community designs cannot be remixed',
      },
    });

    const result = await remixDesignAction({
      sourceDesignId: SOURCE_DESIGN_ID,
      targetWeddingId: TARGET_WEDDING_ID,
    });

    expect(result).toEqual({
      error: 'Exclusive community designs cannot be remixed',
    });
  });
});
