// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';
import type { Tables } from '@/lib/supabase/database.types';

const { mockGetWedding, mockStorage, mockFrom } = vi.hoisted(() => ({
  mockGetWedding: vi.fn(),
  mockStorage: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: (id: string) => mockGetWedding(id),
  requireUser: async () => ({ id: 'user-1' }),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/storage',
  () => ({
    storage: (id: string) => mockStorage(id),
  }),
);

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({ from: mockFrom }),
}));

vi.mock('@/lib/content/actions', () => ({
  saveContent: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('@/components/billing/publish-controls', () => ({
  WeddingDangerZone: () => <div data-testid="danger-zone" />,
}));

import HeroPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/hero/page';
import LayoutPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/layout/page';
import PartnersPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/partners/page';
import EntouragePage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/entourage/page';
import LoveStoryPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/love-story/page';
import GalleryPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/gallery/page';
import VideoPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/video/page';
import GiftsPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/gifts/page';
import FaqsPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/faqs/page';
import SettingsPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/settings/page';

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';

function makeFeature(
  feature_key: string,
  overrides: Partial<Tables<'wedding_features'>> = {},
): Tables<'wedding_features'> {
  return {
    id: `feat-${feature_key}`,
    wedding_id: WEDDING_ID,
    feature_key,
    is_paid_feature: [
      'love_story',
      'photo_gallery',
      'video_embed',
      'smart_rsvp',
      'cash_fund_registry',
      'wishes',
    ].includes(feature_key),
    enabled: true,
    billing_status: 'free',
    sort_order: 0,
    display_title: '',
    subtitle: '',
    nav_label: '',
    banner_media_id: null,
    show_banner: false,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const ALL_FEATURES = [
  makeFeature('opening_cover', { sort_order: 0 }),
  makeFeature('hero', { sort_order: 1 }),
  makeFeature('couple_intro', { sort_order: 2 }),
  makeFeature('entourage', { sort_order: 3 }),
  makeFeature('countdown', { sort_order: 4 }),
  makeFeature('occasions', { sort_order: 5 }),
  makeFeature('love_story', { sort_order: 6, billing_status: 'unpaid' }),
  makeFeature('photo_gallery', { sort_order: 7, billing_status: 'unpaid' }),
  makeFeature('video_embed', { sort_order: 8, billing_status: 'unpaid' }),
  makeFeature('wishes', { sort_order: 9, billing_status: 'unpaid' }),
  makeFeature('footer', { sort_order: 10 }),
  makeFeature('smart_rsvp', { sort_order: 11, billing_status: 'unpaid' }),
  makeFeature('cash_fund_registry', {
    sort_order: 12,
    billing_status: 'unpaid',
  }),
  makeFeature('faq', { sort_order: 13 }),
];

const WEDDING_ROW = {
  quote: null,
  hero_media_id: null,
  og_image_media_id: null,
  logo_media_id: null,
  logo_adapt_monochrome: false,
  partners: [],
  entourage: [],
  love_story_items: [],
  gallery_items: [],
  video_embed: null,
  gifts_config: {},
  default_max_pax: 2,
  rsvp_deadline: null,
  opening_cover_enabled: true,
};

function createQueryChain(table: string) {
  let featureKeyFilter: string | null = null;
  let featureKeysIn: string[] | null = null;

  const chain = {
    select: () => chain,
    eq: (col: string, val: string) => {
      if (table === 'wedding_features' && col === 'feature_key') {
        featureKeyFilter = val;
      }
      return chain;
    },
    in: (col: string, vals: string[]) => {
      if (table === 'wedding_features' && col === 'feature_key') {
        featureKeysIn = vals;
      }
      return chain;
    },
    is: () => chain,
    gt: () => chain,
    order: () => chain,
    single: () => chain,
    maybeSingle: () => chain,
    throwOnError: async () => {
      if (table === 'weddings') return { data: WEDDING_ROW };
      if (table === 'faqs') return { data: [] };
      if (table === 'occasions') return { data: [] };
      if (table === 'wedding_features') {
        if (featureKeyFilter) {
          return {
            data:
              ALL_FEATURES.find((f) => f.feature_key === featureKeyFilter) ??
              null,
          };
        }
        if (featureKeysIn) {
          return {
            data: ALL_FEATURES.filter((f) =>
              featureKeysIn!.includes(f.feature_key),
            ),
          };
        }
        return { data: ALL_FEATURES };
      }
      return { data: [] };
    },
  };
  return chain;
}

const pageArgs = () => ({
  params: Promise.resolve({ weddingId: WEDDING_ID }),
  searchParams: Promise.resolve({}),
});

beforeEach(() => {
  mockGetWedding.mockReset();
  mockStorage.mockReset();
  mockFrom.mockReset();
  mockGetWedding.mockResolvedValue({
    wedding: {
      id: WEDDING_ID,
      slug: 'ada-grace',
      status: 'draft',
      locale: 'en',
      default_timezone: 'Asia/Jakarta',
      published_at: null,
    },
    role: 'owner',
  });
  mockStorage.mockResolvedValue({ urls: {} });
  mockFrom.mockImplementation((table: string) => createQueryChain(table));
});

afterEach(cleanup);

describe('Dedicated Wedding content destinations (#112)', () => {
  it('renders Hero & Branding with separate branding and section tabs', async () => {
    render(await HeroPage(pageArgs()));
    expect(
      screen.getByRole('heading', { name: 'Hero & Branding', level: 1 }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Save Cover & quote' }),
    ).toBeTruthy();
    expect(screen.getByRole('tablist').getAttribute('data-variant')).toBe(
      'line',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Sections & Copy' }));
    expect(
      screen.getByRole('switch', { name: 'Show Opening cover' }),
    ).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Show Countdown' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Show Footer' })).toBeTruthy();
    expectNamedControls(createAgent());
    expect(
      screen.getByRole('button', { name: 'Edit Opening cover' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit Hero' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit Countdown' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit Footer' })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Display & page settings' }),
    ).toBeNull();
  });

  it('renders Home Order & Features on /layout', async () => {
    render(await LayoutPage(pageArgs()));
    expect(
      screen.getByRole('heading', { name: 'Home Order & Features', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Home sections' })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Dedicated pages', level: 2 }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reorder Events' })).toBeTruthy();
  });

  it('renders Couple on /partners', async () => {
    render(await PartnersPage(pageArgs()));
    expect(
      screen.getByRole('heading', { name: 'Couple', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save Couple' })).toBeTruthy();
  });

  it('renders Entourage on /entourage', async () => {
    render(await EntouragePage(pageArgs()));
    expect(
      screen.getByRole('heading', { name: 'Entourage', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add member' })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Save Entourage members' }),
    ).toBeNull();
  });

  it('renders Love Story on /love-story with unpaid draft indicator', async () => {
    render(await LoveStoryPage(pageArgs()));
    expect(
      screen.getByRole('heading', { name: 'Love Story', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByText('Love Story · Unpaid draft')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add milestone' })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Save Milestones' }),
    ).toBeNull();
  });

  it('renders Photo Gallery on /gallery', async () => {
    render(await GalleryPage(pageArgs()));
    expect(
      screen.getByRole('heading', { name: 'Photo Gallery', level: 1 }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Choose or upload gallery photos' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save Gallery' })).toBeTruthy();
  });

  it('renders Video Embed on /video', async () => {
    render(await VideoPage(pageArgs()));
    expect(
      screen.getByRole('heading', { name: 'Video Embed', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Video URL')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save Video' })).toBeTruthy();
  });

  it('renders Cash Fund & Registry on /gifts', async () => {
    render(await GiftsPage(pageArgs()));
    expect(
      screen.getByRole('heading', { name: 'Cash Fund & Registry', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add account' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save QRIS' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Gift Registry' }));
    expect(screen.getByRole('button', { name: 'Add gift' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Save shipping address' }),
    ).toBeTruthy();
  });

  it('renders FAQ on /faqs', async () => {
    render(await FaqsPage(pageArgs()));
    expect(screen.getByRole('heading', { name: 'FAQ', level: 1 })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add question' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save FAQ' })).toBeNull();
  });

  it('renders Settings & Collaborators heading and Collaborators tab on /settings', async () => {
    render(await SettingsPage(pageArgs()));
    expect(
      screen.getByRole('heading', {
        name: 'Settings & Collaborators',
        level: 1,
      }),
    ).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Collaborators' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Team' })).toBeNull();
  });

  it('wires Display & page settings into the header without bottom inline cards on standard Feature pages', async () => {
    for (const Page of [
      PartnersPage,
      EntouragePage,
      LoveStoryPage,
      GalleryPage,
      VideoPage,
      GiftsPage,
      FaqsPage,
    ]) {
      render(await Page(pageArgs()));
      const settingsButtons = screen.getAllByRole('button', {
        name: 'Display & page settings',
      });
      expect(settingsButtons).toHaveLength(1);
      expect(settingsButtons[0]!.closest('header')).toBeTruthy();
      expect(settingsButtons[0]!.closest('[data-slot="card"]')).toBeNull();
      cleanup();
    }
  });

  it('blocks unauthorized users before reading Wedding data on every destination', async () => {
    mockGetWedding.mockRejectedValue(new Error('NEXT_NOT_FOUND'));

    for (const Page of [
      HeroPage,
      LayoutPage,
      PartnersPage,
      EntouragePage,
      LoveStoryPage,
      GalleryPage,
      VideoPage,
      GiftsPage,
      FaqsPage,
    ]) {
      await expect(Page(pageArgs())).rejects.toThrow('NEXT_NOT_FOUND');
    }

    expect(mockFrom).not.toHaveBeenCalled();
  });
});
