import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
  createSupabaseServerClient: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
}));

vi.mock('@/lib/auth/session', () => ({
  requireUser: mocks.requireUser,
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
}));

import { requireSaasAdmin, requireSaasAdminPage } from '@/lib/admin/auth';

function mockServerAuth(user: Record<string, unknown> | null, error?: Error) {
  const supabase = {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user },
        error: error ?? null,
      }),
    },
  };
  mocks.createSupabaseServerClient.mockResolvedValue(supabase);
  return supabase;
}

describe('requireSaasAdmin (Server Action guard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects signed-out requests', async () => {
    mockServerAuth(null);

    await expect(requireSaasAdmin()).rejects.toThrow('Authentication required');
  });

  it('rejects authenticated non-admin users', async () => {
    mockServerAuth({
      id: 'user-1',
      app_metadata: {},
      user_metadata: {},
    });

    await expect(requireSaasAdmin()).rejects.toThrow(
      'Forbidden: SaaS Admin access required',
    );
  });

  it('rejects spoofed user_metadata.is_saas_admin = true when app_metadata is not true', async () => {
    mockServerAuth({
      id: 'user-spoof',
      app_metadata: { is_saas_admin: false },
      user_metadata: { is_saas_admin: true },
    });

    await expect(requireSaasAdmin()).rejects.toThrow(
      'Forbidden: SaaS Admin access required',
    );
  });

  it('rejects string "true" in app_metadata.is_saas_admin', async () => {
    mockServerAuth({
      id: 'user-string',
      app_metadata: { is_saas_admin: 'true' },
      user_metadata: { is_saas_admin: true },
    });

    await expect(requireSaasAdmin()).rejects.toThrow(
      'Forbidden: SaaS Admin access required',
    );
  });

  it('allows users with app_metadata.is_saas_admin === true and returns user + server client', async () => {
    const adminUser = {
      id: 'admin-1',
      app_metadata: { is_saas_admin: true },
      user_metadata: {},
    };
    const supabase = mockServerAuth(adminUser);

    const result = await requireSaasAdmin();

    expect(result.user).toBe(adminUser);
    expect(result.supabase).toBe(supabase);
  });
});

describe('requireSaasAdminPage (Layout / Page guard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls notFound() for authenticated non-admin users', async () => {
    mocks.requireUser.mockResolvedValue({
      id: 'user-1',
      app_metadata: {},
      user_metadata: {},
    });

    await expect(requireSaasAdminPage()).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it('calls notFound() when only user_metadata.is_saas_admin is spoofed', async () => {
    mocks.requireUser.mockResolvedValue({
      id: 'user-spoof',
      app_metadata: {},
      user_metadata: { is_saas_admin: true },
    });

    await expect(requireSaasAdminPage()).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it('returns the user when app_metadata.is_saas_admin === true', async () => {
    const adminUser = {
      id: 'admin-1',
      app_metadata: { is_saas_admin: true },
      user_metadata: {},
    };
    mocks.requireUser.mockResolvedValue(adminUser);

    await expect(requireSaasAdminPage()).resolves.toBe(adminUser);
    expect(mocks.notFound).not.toHaveBeenCalled();
  });
});
