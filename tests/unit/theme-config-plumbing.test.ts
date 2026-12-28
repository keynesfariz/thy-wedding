import { beforeEach, describe, expect, it, vi } from 'vitest';
import { starterCss } from '@/lib/designs/starter';
import { defaultThemeConfig } from '@/lib/designs/theme-config';

const {
  mockRefresh,
  mockRequireUser,
  mockAuthorizeDesign,
  mockAdminClient,
  mockServerClient,
} = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
  mockRequireUser: vi.fn(),
  mockAuthorizeDesign: vi.fn(),
  mockAdminClient: vi.fn(),
  mockServerClient: vi.fn(),
}));

vi.mock('next/cache', () => ({
  refresh: mockRefresh,
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  requireUser: mockRequireUser,
  getMemberships: vi.fn(),
}));

vi.mock('@/lib/designs/access', () => ({
  authorizeDesign: mockAuthorizeDesign,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: mockAdminClient,
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: mockServerClient,
}));

import { saveManualVersion } from '@/components/canvas/save';
import { previewVersion } from '@/components/canvas/actions';

const DESIGN_ID = '01950000-0000-7000-8000-000000000001';
const VERSION_ID = '01950000-0000-7000-8000-000000000010';
const WEDDING_ID = '01950000-0000-7000-8000-000000000020';
const ACTOR_ID = '01950000-0000-7000-8000-000000000030';

describe('themeConfig plumbing across save and preview actions', () => {
  beforeEach(() => {
    mockRefresh.mockReset();
    mockRequireUser.mockReset();
    mockAuthorizeDesign.mockReset();
    mockAdminClient.mockReset();
    mockServerClient.mockReset();
  });

  it('rejects invalid themeConfig in saveManualVersion before touching the database', async () => {
    const error = await saveManualVersion({
      designId: DESIGN_ID,
      parentVersionId: VERSION_ID,
      tokens: {},
      googleFonts: [],
      cssOverrides: '',
      themeConfig: { hero: 'not-valid' } as never,
    });

    expect(error).toBe('Invalid Design Version.');
    expect(mockAuthorizeDesign).not.toHaveBeenCalled();
    expect(mockAdminClient).not.toHaveBeenCalled();
  });

  it('persists validated themeConfig via save_manual_version RPC', async () => {
    mockAuthorizeDesign.mockResolvedValue({ actor: ACTOR_ID });
    const rpc = vi.fn(() => ({
      single: vi.fn(async () => ({ error: null })),
    }));
    mockAdminClient.mockReturnValue({ rpc });

    const error = await saveManualVersion({
      designId: DESIGN_ID,
      parentVersionId: VERSION_ID,
      tokens: { '--tw-bg': '#faf7f1' },
      googleFonts: ['Lora'],
      cssOverrides: starterCss,
      themeConfig: {
        hero: 'editorial-arch',
        header: 'editorial-left',
        cards: 'framed',
        nav: 'floating-pill',
        motif: 'batik-border',
        motion: 'subtle',
      },
    });

    expect(error).toBeNull();
    expect(rpc).toHaveBeenCalledWith(
      'save_manual_version',
      expect.objectContaining({
        p_design_id: DESIGN_ID,
        p_parent_id: VERSION_ID,
        p_actor_id: ACTOR_ID,
        p_style: expect.objectContaining({
          themeConfig: {
            hero: 'editorial-arch',
            header: 'editorial-left',
            cards: 'framed',
            nav: 'floating-pill',
            motif: 'batik-border',
            motion: 'subtle',
          },
        }),
      }),
    );
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('defaults omitted themeConfig in saveManualVersion to canonical defaults', async () => {
    mockAuthorizeDesign.mockResolvedValue({ actor: ACTOR_ID });
    const rpc = vi.fn(() => ({
      single: vi.fn(async () => ({ error: null })),
    }));
    mockAdminClient.mockReturnValue({ rpc });

    const error = await saveManualVersion({
      designId: DESIGN_ID,
      parentVersionId: VERSION_ID,
      tokens: {},
      googleFonts: [],
      cssOverrides: starterCss,
    });

    expect(error).toBeNull();
    expect(rpc).toHaveBeenCalledWith(
      'save_manual_version',
      expect.objectContaining({
        p_style: expect.objectContaining({
          themeConfig: defaultThemeConfig,
        }),
      }),
    );
  });

  it('returns resolved themeConfig from previewVersion', async () => {
    mockRequireUser.mockResolvedValue({
      id: ACTOR_ID,
      app_metadata: { is_saas_admin: false },
    });
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      maybeSingle: vi.fn(async () => ({
        data: {
          id: VERSION_ID,
          version_number: 2,
          sanitized_css: '#tw-hero{}',
          google_fonts_json: ['Lora'],
          theme_config_json: {
            hero: 'centered-frame',
            motif: 'double-rule',
          },
          designs: { wedding_id: WEDDING_ID },
        },
      })),
    };
    mockServerClient.mockResolvedValue({ from: vi.fn(() => builder) });

    const preview = await previewVersion({
      weddingId: WEDDING_ID,
      designId: DESIGN_ID,
      versionId: VERSION_ID,
    });

    expect(preview).toEqual({
      id: VERSION_ID,
      version_number: 2,
      sanitizedCss: '#tw-hero{}',
      googleFonts: ['Lora'],
      themeConfig: {
        ...defaultThemeConfig,
        hero: 'centered-frame',
        motif: 'double-rule',
      },
    });
  });
});

it.each([
  {
    cssOverrides:
      starterCss + '#tw-hero{background:url(https://private.example)}',
  },
  { googleFonts: ['Unknown'] },
  { googleFonts: ['Lora'], tokens: { '--tw-font-display': 'Fraunces' } },
])(
  'rejects tampered manual style fields before persistence (%j)',
  async (fields) => {
    mockAuthorizeDesign.mockResolvedValue({ actor: ACTOR_ID });
    mockAdminClient.mockClear();
    const error = await saveManualVersion({
      designId: DESIGN_ID,
      parentVersionId: VERSION_ID,
      tokens: {},
      googleFonts: [],
      cssOverrides: starterCss,
      ...fields,
    });
    expect(error).toMatch(/font|CSS/i);
    expect(mockAdminClient).not.toHaveBeenCalled();
  },
);
