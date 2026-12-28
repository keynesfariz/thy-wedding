// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

vi.mock('next/cache', () => ({
  io: vi.fn(async () => undefined),
}));

vi.mock('@/lib/supabase/env', () => ({
  getOptionalSupabasePublicEnv: () => ({
    url: 'http://127.0.0.1:54321',
    key: 'anon-key',
  }),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  })),
}));

vi.mock('@/app/(saas)/(marketing)/gallery/[designId]/actions', () => ({
  remixDesignAction: vi.fn(),
}));

import { GalleryRemixAction } from '@/app/(saas)/(marketing)/gallery/[designId]/remix-action';
import { defaultThemeConfig } from '@/lib/designs/theme-config';
import type { GalleryDesignDetail } from '@/lib/gallery/data';

const DESIGN: GalleryDesignDetail = {
  designId: '01950000-0000-7000-8000-000000000001',
  designVersionId: '01950000-0000-7000-8000-000000000010',
  kind: 'community',
  name: 'Garden Minimal',
  tier: 'open',
  studioPriceIdr: 0,
  remixCount: 3,
  creatorDisplayName: 'Alya',
  creatorAvatarUrl: null,
  publishedAt: '2026-04-01T00:00:00Z',
  googleFonts: ['Cormorant Garamond'],
  themeConfig: defaultThemeConfig,
  sanitizerVersion: 'v1',
  canRemix: true,
};

describe('GalleryRemixAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('formats couple names from weddings.partners JSONB array and falls back to slug when empty', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: '01950000-0000-7000-8000-000000000099' } },
    });

    const membershipsBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      throwOnError: vi.fn(async () => ({
        data: [
          {
            wedding_id: '01950000-0000-7000-8000-000000000011',
            role: 'owner',
            weddings: {
              id: '01950000-0000-7000-8000-000000000011',
              slug: 'alya-dimas',
              partners: [
                { nickname: 'Alya', full_name: 'Alya Putri' },
                { nickname: '', full_name: 'Dimas Pratama' },
              ],
            },
          },
          {
            wedding_id: '01950000-0000-7000-8000-000000000012',
            role: 'editor',
            weddings: {
              id: '01950000-0000-7000-8000-000000000012',
              slug: 'untitled-slug',
              partners: [],
            },
          },
        ],
      })),
    };

    const designsBuilder = {
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      not: vi.fn().mockReturnThis(),
      throwOnError: vi.fn(async () => ({
        data: [{ wedding_id: '01950000-0000-7000-8000-000000000011' }],
      })),
    };

    mockFrom
      .mockReturnValueOnce(membershipsBuilder)
      .mockReturnValueOnce(designsBuilder);

    const element = await GalleryRemixAction({
      design: DESIGN,
      searchParams: Promise.resolve({ remix: '1' }),
    });
    render(element);

    expect(screen.getByText('Alya & Dimas Pratama')).toBeTruthy();
    expect(screen.getByText('untitled-slug')).toBeTruthy();
  });
});
