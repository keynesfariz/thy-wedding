// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getWedding: vi.fn(),
  loadWeddingPublishState: vi.fn(),
  features: [] as Array<{ feature_key: string; enabled: boolean }>,
  pinnedOccasion: null as {
    id: string;
    title: string;
    start_at: string;
  } | null,
  guests: [] as Array<{ id: string }>,
  rsvps: [] as Array<{
    guest_id: string;
    occasion_id: string;
    max_pax: number;
    status: string;
    attending_pax: number | null;
  }>,
  pendingWishesCount: 0,
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: (...args: unknown[]) => mocks.getWedding(...args),
}));

vi.mock('@/lib/billing/wedding-data', () => ({
  loadWeddingPublishState: (...args: unknown[]) =>
    mocks.loadWeddingPublishState(...args),
}));

vi.mock('@/lib/billing/publish-actions', () => ({
  publishWeddingLiveAction: vi.fn(),
  transitionWeddingStatusAction: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    from: (table: string) => {
      if (table === 'wedding_features') {
        return {
          select: () => ({
            eq: () => ({
              in: () => ({
                throwOnError: async () => ({ data: mocks.features }),
              }),
            }),
          }),
        };
      }
      if (table === 'occasions') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: () => ({
                  throwOnError: async () => ({ data: mocks.pinnedOccasion }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'guests') {
        return {
          select: () => ({
            eq: () => ({
              throwOnError: async () => ({ data: mocks.guests }),
            }),
          }),
        };
      }
      if (table === 'guest_occasion_rsvps') {
        return {
          select: () => ({
            eq: () => ({
              throwOnError: async () => ({ data: mocks.rsvps }),
            }),
          }),
        };
      }
      if (table === 'wishes') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                throwOnError: async () => ({ count: mocks.pendingWishesCount }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

import Overview from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/page';

const WEDDING_ID = '01900000-0000-7000-8000-000000000099';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.features = [];
  mocks.pinnedOccasion = null;
  mocks.guests = [];
  mocks.rsvps = [];
  mocks.pendingWishesCount = 0;
  mocks.loadWeddingPublishState.mockResolvedValue({
    canPublish: true,
    blockers: [],
  });
});

afterEach(cleanup);

describe('Overview server page (#133)', () => {
  it('renders names, pinned countdown, published link, linked metrics matching partial RSVPs & Wishes, and no duplicate shell items', async () => {
    const futureStart = new Date(Date.now() + 2 * 86400 * 1000).toISOString();
    mocks.getWedding.mockResolvedValue({
      wedding: {
        id: WEDDING_ID,
        slug: 'rina-budi',
        status: 'published',
        partners: [
          { full_name: 'Rina Kusuma', nickname: 'Rina' },
          { full_name: 'Budi Santoso', nickname: 'Budi' },
        ],
        primary_countdown_occasion_id: 'occ-1',
        published_design_version_id: 'ver-1',
        is_paid: true,
      },
      role: 'owner',
    });
    mocks.pinnedOccasion = {
      id: 'occ-1',
      title: 'Resepsi',
      start_at: futureStart,
    };
    mocks.features = [
      { feature_key: 'smart_rsvp', enabled: true },
      { feature_key: 'wishes', enabled: true },
    ];
    mocks.guests = [{ id: 'g1' }, { id: 'g2' }, { id: 'g3' }];
    mocks.rsvps = [
      {
        guest_id: 'g1',
        occasion_id: 'occ-1',
        max_pax: 2,
        status: 'attending',
        attending_pax: 2,
      },
      {
        guest_id: 'g1',
        occasion_id: 'occ-2',
        max_pax: 2,
        status: 'pending',
        attending_pax: null,
      },
      {
        guest_id: 'g2',
        occasion_id: 'occ-1',
        max_pax: 2,
        status: 'declined',
        attending_pax: null,
      },
      {
        guest_id: 'g2',
        occasion_id: 'occ-2',
        max_pax: 2,
        status: 'pending',
        attending_pax: null,
      },
      {
        guest_id: 'g3',
        occasion_id: 'occ-1',
        max_pax: 2,
        status: 'declined',
        attending_pax: null,
      },
    ];
    mocks.pendingWishesCount = 4;

    const element = await Overview({
      params: Promise.resolve({ weddingId: WEDDING_ID }),
      searchParams: Promise.resolve({}),
    });
    render(element);

    expect(
      screen.getByRole('heading', { name: 'Overview', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Rina & Budi' })).toBeTruthy();
    expect(screen.getByText('Resepsi')).toBeTruthy();

    const publicLink = screen.getByRole('link', {
      name: /\/wedding\/rina-budi.*opens in a new tab/i,
    });
    expect(publicLink.getAttribute('href')).toBe('/wedding/rina-budi');
    expect(publicLink.getAttribute('target')).toBe('_blank');

    const metricsNav = screen.getByRole('navigation', {
      name: 'Wedding metrics',
    });
    const guestParties = within(metricsNav).getByRole('link', {
      name: /Guest parties.*3/i,
    });
    expect(guestParties.getAttribute('href')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/guests`,
    );

    const attending = within(metricsNav).getByRole('link', {
      name: /Attending people.*2/i,
    });
    expect(attending.getAttribute('href')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/guests?status=attending`,
    );

    const awaiting = within(metricsNav).getByRole('link', {
      name: /Awaiting RSVP.*1/i,
    });
    expect(awaiting.getAttribute('href')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/guests?status=pending`,
    );

    const wishes = within(metricsNav).getByRole('link', {
      name: /Wishes awaiting approval.*4/i,
    });
    expect(wishes.getAttribute('href')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/wishes?queue=pending`,
    );

    // No duplicate sidebar resources or header preview/status
    expect(screen.queryByText('AI Credits')).toBeNull();
    expect(screen.queryByText('Storage')).toBeNull();
    expect(screen.queryByRole('link', { name: /Preview/i })).toBeNull();
  });

  it('omits metrics when features are disabled and shows offline address text for draft wedding', async () => {
    mocks.getWedding.mockResolvedValue({
      wedding: {
        id: WEDDING_ID,
        slug: 'sam-alex',
        status: 'draft',
        partners: [{ full_name: 'Sam' }, { full_name: 'Alex' }],
        primary_countdown_occasion_id: null,
        published_design_version_id: null,
        is_paid: false,
      },
      role: 'editor',
    });
    mocks.features = [
      { feature_key: 'smart_rsvp', enabled: false },
      { feature_key: 'wishes', enabled: false },
    ];

    const element = await Overview({
      params: Promise.resolve({ weddingId: WEDDING_ID }),
      searchParams: Promise.resolve({}),
    });
    render(element);

    expect(screen.getByText('/wedding/sam-alex')).toBeTruthy();
    expect(screen.getByText('Available after publishing')).toBeTruthy();
    expect(
      screen.queryByRole('navigation', { name: 'Wedding metrics' }),
    ).toBeNull();
    expect(screen.getByText('Owner only')).toBeTruthy();
  });
});
