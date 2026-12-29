import { afterEach, describe, expect, it, vi } from 'vitest';

const {
  mockRedirect,
  mockGetProfile,
  mockRequireUser,
  mockRpc,
  mockAdminFrom,
} = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockGetProfile: vi.fn(),
  mockRequireUser: vi.fn(),
  mockRpc: vi.fn(),
  mockAdminFrom: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: mockRedirect }));
vi.mock('@/lib/auth/session', () => ({
  getProfile: mockGetProfile,
  requireUser: mockRequireUser,
}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: mockRpc,
  })),
}));
vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: vi.fn(() => ({
    from: mockAdminFrom,
  })),
}));

import { createWedding } from '@/lib/wedding/actions';

function makeForm(overrides: Record<string, string | string[]> = {}) {
  const form = new FormData();
  const base: Record<string, string | string[]> = {
    locale: 'en',
    role1: 'Bride',
    name1: 'Ayu Lestari',
    nickname1: '',
    role2: 'Groom',
    name2: 'Budi Santoso',
    nickname2: '',
    slugMode: 'auto',
    slug: '',
    title: 'Wedding Reception',
    start: '2031-05-01T10:00',
    zone: 'Asia/Jakarta',
    venue: 'Pendopo',
    design: 'blank',
    features: ['smart_rsvp'],
    ...overrides,
  };
  for (const [key, value] of Object.entries(base)) {
    if (Array.isArray(value)) {
      for (const item of value) form.append(key, item);
    } else {
      form.set(key, value);
    }
  }
  return form;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('createWedding server action', () => {
  it('uses automatic normalized slug from nicknames then first names and redirects', async () => {
    mockGetProfile.mockResolvedValue({ display_name: 'Ayu' });
    mockRpc.mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { wedding_id: 'w-1', design_id: 'd-1' },
        error: null,
      }),
    });

    const form = makeForm({
      name1: 'Renée Lestari',
      nickname1: 'Nana',
      name2: 'Budi Santoso',
      nickname2: '',
      slugMode: 'auto',
      slug: 'ignored-stale-value',
    });

    await expect(createWedding(form)).rejects.toThrow(
      'NEXT_REDIRECT:/dashboard/weddings/w-1',
    );
    expect(mockRpc).toHaveBeenCalledWith(
      'create_wedding',
      expect.objectContaining({
        p_slug: 'nana-and-budi',
        p_feature_keys: ['smart_rsvp'],
      }),
    );
  });

  it('retries with an automatic suffix when automatic mode hits a concurrent 23505 collision', async () => {
    mockGetProfile.mockResolvedValue({ display_name: 'Ayu' });
    mockRpc
      .mockReturnValueOnce({
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: '23505' },
        }),
      })
      .mockReturnValueOnce({
        single: vi.fn().mockResolvedValue({
          data: { wedding_id: 'w-2', design_id: 'd-2' },
          error: null,
        }),
      });

    await expect(createWedding(makeForm())).rejects.toThrow(
      'NEXT_REDIRECT:/dashboard/weddings/w-2',
    );
    expect(mockRpc).toHaveBeenCalledTimes(2);
    expect(mockRpc.mock.calls[0][1].p_slug).toBe('ayu-and-budi');
    expect(mockRpc.mock.calls[1][1].p_slug).toMatch(
      /^ayu-and-budi-[a-f0-9]{8}$/,
    );
  });

  it('falls back to wedding-<suffix> in automatic mode when names produce no Latin slug', async () => {
    mockGetProfile.mockResolvedValue({ display_name: 'Couple' });
    mockRpc.mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { wedding_id: 'w-3', design_id: 'd-3' },
        error: null,
      }),
    });

    const form = makeForm({
      name1: '🌸',
      name2: '✨',
      slugMode: 'auto',
    });

    await expect(createWedding(form)).rejects.toThrow(
      'NEXT_REDIRECT:/dashboard/weddings/w-3',
    );
    expect(mockRpc.mock.calls[0][1].p_slug).toMatch(/^wedding-[a-f0-9]{8}$/);
  });

  it('rejects invalid custom slugs before calling the database', async () => {
    mockGetProfile.mockResolvedValue({ display_name: 'Ayu' });

    const result = await createWedding(
      makeForm({ slugMode: 'custom', slug: 'bad--slug' }),
    );

    expect(mockRpc).not.toHaveBeenCalled();
    expect(result).toEqual({
      field: 'slug',
      message:
        'Use 3–80 lowercase letters or numbers separated by single hyphens.',
    });
  });

  it('does not auto-suffix a custom URL on 23505 conflict and returns a slug field error', async () => {
    mockGetProfile.mockResolvedValue({ display_name: 'Ayu' });
    mockRpc.mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: null,
        error: { code: '23505' },
      }),
    });

    const result = await createWedding(
      makeForm({ slugMode: 'custom', slug: 'taken-custom-url' }),
    );

    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc.mock.calls[0][1].p_slug).toBe('taken-custom-url');
    expect(result).toEqual({
      field: 'slug',
      message:
        'This URL is taken. Choose another or reset to the suggested URL.',
    });
  });

  it('preserves identical custom roles and redirects to Canvas when Start with AI is selected', async () => {
    mockGetProfile.mockResolvedValue({ display_name: 'Alex' });
    mockRpc.mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { wedding_id: 'w-4', design_id: 'd-4' },
        error: null,
      }),
    });

    const form = makeForm({
      role1: 'Bride',
      name1: 'Maya Putri',
      nickname1: 'Maya',
      role2: 'Bride',
      name2: 'Sari Dewi',
      nickname2: 'Sari',
      design: 'ai',
    });

    await expect(createWedding(form)).rejects.toThrow(
      'NEXT_REDIRECT:/dashboard/weddings/w-4/designs/d-4',
    );
    expect(mockRpc).toHaveBeenCalledWith(
      'create_wedding',
      expect.objectContaining({
        p_slug: 'maya-and-sari',
        p_source_design_id: undefined,
        p_partners: [
          { full_name: 'Maya Putri', nickname: 'Maya', role_label: 'Bride' },
          { full_name: 'Sari Dewi', nickname: 'Sari', role_label: 'Bride' },
        ],
      }),
    );
    expect(mockAdminFrom).not.toHaveBeenCalled();
  });

  it('rechecks gallery availability before creating a wedding from a selected starting design', async () => {
    const designId = '11111111-1111-4111-8111-111111111111';
    mockGetProfile.mockResolvedValue({ display_name: 'Ayu' });
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { design_id: designId },
      error: null,
    });
    const or = vi.fn(() => ({ maybeSingle }));
    const eq = vi.fn(() => ({ or }));
    const select = vi.fn(() => ({ eq }));
    mockAdminFrom.mockReturnValue({ select });
    mockRpc.mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { wedding_id: 'w-5', design_id: 'd-5' },
        error: null,
      }),
    });

    await expect(createWedding(makeForm({ design: designId }))).rejects.toThrow(
      'NEXT_REDIRECT:/dashboard/weddings/w-5',
    );

    expect(mockAdminFrom).toHaveBeenCalledWith('public_gallery_designs');
    expect(eq).toHaveBeenCalledWith('design_id', designId);
    expect(or).toHaveBeenCalledWith('kind.eq.studio,tier.eq.open');
    expect(mockRpc).toHaveBeenCalledWith(
      'create_wedding',
      expect.objectContaining({
        p_source_design_id: designId,
      }),
    );
  });

  it('blocks creation and returns a design field error when the selected starting design is no longer available', async () => {
    const designId = '22222222-2222-4222-8222-222222222222';
    mockGetProfile.mockResolvedValue({ display_name: 'Ayu' });
    const maybeSingle = vi.fn().mockResolvedValue({
      data: null,
      error: null,
    });
    const or = vi.fn(() => ({ maybeSingle }));
    const eq = vi.fn(() => ({ or }));
    const select = vi.fn(() => ({ eq }));
    mockAdminFrom.mockReturnValue({ select });

    const result = await createWedding(makeForm({ design: designId }));

    expect(mockRpc).not.toHaveBeenCalled();
    expect(result).toEqual({
      field: 'design',
      unavailableDesignId: designId,
      message:
        'This starting design is no longer available in the Shared Gallery. Choose another starting design to continue.',
    });
  });

  it('blocks creation when an invalid non-UUID starting design value is submitted', async () => {
    mockGetProfile.mockResolvedValue({ display_name: 'Ayu' });

    const result = await createWedding(makeForm({ design: 'not-a-uuid' }));

    expect(mockAdminFrom).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
    expect(result).toEqual({
      field: 'design',
      unavailableDesignId: 'not-a-uuid',
      message:
        'This starting design is no longer available in the Shared Gallery. Choose another starting design to continue.',
    });
  });
});
