// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';

const { mockGetWedding, mockRequireUser, mockStorage, mockFrom } = vi.hoisted(
  () => ({
    mockGetWedding: vi.fn(),
    mockRequireUser: vi.fn(),
    mockStorage: vi.fn(),
    mockFrom: vi.fn(),
  }),
);

vi.mock('@/lib/auth/session', () => ({
  getWedding: (id: string) => mockGetWedding(id),
  requireUser: () => mockRequireUser(),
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

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/settings/preferences',
  () => ({
    Preferences: () => (
      <div data-testid="settings-preferences">Preferences</div>
    ),
  }),
);

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/settings/team',
  () => ({
    Team: () => <div data-testid="settings-team">Team</div>,
  }),
);

vi.mock('@/components/billing/publish-controls', () => ({
  WeddingDangerZone: () => <div data-testid="settings-danger">Danger</div>,
}));

vi.mock('@/components/media-upload', () => ({
  DeleteMedia: () => null,
  MediaUpload: ({ label }: { label: string }) => (
    <button type="button">{label}</button>
  ),
}));

import MediaPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/media/page';
import SettingsPage from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/settings/page';

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';

function createQueryChain(table: string) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    is: () => chain,
    gt: () => chain,
    order: () => chain,
    single: () => chain,
    throwOnError: async () => {
      if (table === 'weddings') {
        return {
          data: {
            default_max_pax: 2,
            rsvp_deadline: null,
            opening_cover_enabled: true,
            og_image_media_id: null,
          },
        };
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
  mockRequireUser.mockReset();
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
  mockRequireUser.mockResolvedValue({ id: 'user-12345678' });
  mockStorage.mockResolvedValue({ assets: [], urls: {} });
  mockFrom.mockImplementation((table: string) => createQueryChain(table));
});

afterEach(cleanup);

describe('Dashboard page top-level underline tabs (#173)', () => {
  it('renders Media Library sections with TabsList variant="line" and keyboard navigation', async () => {
    render(await MediaPage(pageArgs()));

    const tablist = screen.getByRole('tablist', {
      name: 'Media library sections',
    });
    expect(tablist.getAttribute('data-variant')).toBe('line');
    expect(tablist.className).toContain('border-b');

    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(2);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('button', { name: 'Upload images' })).toBeTruthy();

    expectNamedControls(createAgent());
  });

  it('renders Settings sections with TabsList variant="line" and keyboard navigation', async () => {
    render(await SettingsPage(pageArgs()));

    const tablist = screen.getByRole('tablist', { name: 'Settings sections' });
    expect(tablist.getAttribute('data-variant')).toBe('line');
    expect(tablist.className).toContain('border-b');

    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('settings-team')).toBeTruthy();

    fireEvent.keyDown(tabs[1], { key: 'ArrowRight' });
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('settings-danger')).toBeTruthy();

    expectNamedControls(createAgent());
  });
});
