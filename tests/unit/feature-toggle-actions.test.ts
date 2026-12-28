import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getWeddingMock,
  invalidateImmediateMock,
  revalidatePathMock,
  verifyMediaMock,
  fromMock,
  rpcMock,
} = vi.hoisted(() => ({
  getWeddingMock: vi.fn(),
  invalidateImmediateMock: vi.fn(),
  revalidatePathMock: vi.fn(),
  verifyMediaMock: vi.fn(),
  fromMock: vi.fn(),
  rpcMock: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: (id: string) => getWeddingMock(id),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    from: fromMock,
    rpc: rpcMock,
  }),
}));

vi.mock('@/lib/cache/tags', () => ({
  cacheTags: {
    wedding: (id: string) => `wedding:${id}`,
    weddingSlug: (slug: string) => `wedding-slug:${slug}`,
  },
  invalidateImmediate: (...args: unknown[]) => invalidateImmediateMock(...args),
}));

vi.mock('@/lib/content/server', () => ({
  verifyMedia: (...args: unknown[]) => verifyMediaMock(...args),
}));

import { saveContent } from '@/lib/content/actions';

const WEDDING_ID = '01900000-0000-7000-8000-000000000001';

function buildUpdateChain(result: { data: { id: string } | null }) {
  const calls: { method: string; args: unknown[] }[] = [];
  const chain = {
    update: (...args: unknown[]) => {
      calls.push({ method: 'update', args });
      return chain;
    },
    eq: (...args: unknown[]) => {
      calls.push({ method: 'eq', args });
      return chain;
    },
    neq: (...args: unknown[]) => {
      calls.push({ method: 'neq', args });
      return chain;
    },
    select: (...args: unknown[]) => {
      calls.push({ method: 'select', args });
      return chain;
    },
    single: async () => result,
  };
  return { chain, calls };
}

beforeEach(() => {
  vi.clearAllMocks();
  verifyMediaMock.mockResolvedValue(true);
});

describe('saveContent feature toggle & metadata boundaries (#114)', () => {
  it('enforces pending_verification lock at the server boundary when toggling feature visibility', async () => {
    getWeddingMock.mockResolvedValue({
      wedding: { id: WEDDING_ID, slug: 'ada-grace' },
      role: 'owner',
    });
    const { chain, calls } = buildUpdateChain({ data: null });
    fromMock.mockReturnValue(chain);

    const err = await saveContent(WEDDING_ID, {
      feature: 'love_story',
      enabled: false,
    });

    expect(err).toBeTruthy();
    expect(calls).toContainEqual({
      method: 'neq',
      args: ['billing_status', 'pending_verification'],
    });
    expect(invalidateImmediateMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('enforces owner-only restriction for Collaborator toggling paid features', async () => {
    getWeddingMock.mockResolvedValue({
      wedding: { id: WEDDING_ID, slug: 'ada-grace' },
      role: 'editor',
    });
    const { chain, calls } = buildUpdateChain({ data: null });
    fromMock.mockReturnValue(chain);

    const err = await saveContent(WEDDING_ID, {
      feature: 'love_story',
      enabled: true,
    });

    expect(err).toBeTruthy();
    expect(calls).toContainEqual({
      method: 'eq',
      args: ['is_paid_feature', false],
    });
    expect(calls).toContainEqual({
      method: 'neq',
      args: ['billing_status', 'pending_verification'],
    });
    expect(invalidateImmediateMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('revalidates wedding layout when feature visibility changes succeed', async () => {
    getWeddingMock.mockResolvedValue({
      wedding: { id: WEDDING_ID, slug: 'ada-grace' },
      role: 'owner',
    });
    const { chain } = buildUpdateChain({ data: { id: 'feat-1' } });
    fromMock.mockReturnValue(chain);

    const err = await saveContent(WEDDING_ID, {
      feature: 'love_story',
      enabled: true,
    });

    expect(err).toBeNull();
    expect(invalidateImmediateMock).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:ada-grace',
    ]);
    expect(revalidatePathMock).toHaveBeenCalledWith(
      `/dashboard/weddings/${WEDDING_ID}`,
      'layout',
    );
  });

  it('allows saving display metadata without applying the enabled pending_verification lock', async () => {
    getWeddingMock.mockResolvedValue({
      wedding: { id: WEDDING_ID, slug: 'ada-grace' },
      role: 'editor',
    });
    const { chain, calls } = buildUpdateChain({ data: { id: 'feat-1' } });
    fromMock.mockReturnValue(chain);

    const err = await saveContent(WEDDING_ID, {
      feature: 'occasions',
      display_title: 'Schedule of Events',
      subtitle: 'Join us throughout the day',
      nav_label: 'Schedule',
      show_banner: false,
      banner_media_id: null,
    });

    expect(err).toBeNull();
    expect(calls.some((c) => c.method === 'neq')).toBe(false);
    expect(invalidateImmediateMock).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:ada-grace',
    ]);
  });
});
