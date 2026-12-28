// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';

const {
  mockSegment,
  togglePaidFeatureMock,
  saveContentMock,
  toastErrorMock,
  toastSuccessMock,
  searchParamsMock,
} = vi.hoisted(() => ({
  mockSegment: vi.fn<() => string | null>(() => 'hero'),
  togglePaidFeatureMock: vi.fn(),
  saveContentMock: vi.fn(),
  toastErrorMock: vi.fn(),
  toastSuccessMock: vi.fn(),
  searchParamsMock: vi.fn(() => new URLSearchParams()),
}));

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => mockSegment(),
  useSearchParams: () => searchParamsMock(),
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('@/lib/billing/wedding-actions', () => ({
  togglePaidFeatureAction: (...args: unknown[]) =>
    togglePaidFeatureMock(...args),
}));

vi.mock('@/lib/content/actions', () => ({
  saveContent: (...args: unknown[]) => saveContentMock(...args),
}));

vi.mock('@/components/ui/toast', () => ({
  toast: Object.assign(vi.fn(), {
    error: (...args: unknown[]) => toastErrorMock(...args),
    success: (...args: unknown[]) => toastSuccessMock(...args),
    dismiss: vi.fn(),
  }),
}));

import { Navigation } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/navigation';
import { FeatureToggleCard } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/billing/feature-toggle-card';
import { OnboardingFeatures } from '@/components/wedding/wedding-options';
import { Features as LayoutFeatures } from '@/components/content/features';
import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';
import type { Tables } from '@/lib/supabase/database.types';

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';
const BASE = `/dashboard/weddings/${WEDDING_ID}`;

beforeEach(() => {
  vi.clearAllMocks();
  mockSegment.mockReturnValue('hero');
  searchParamsMock.mockReturnValue(new URLSearchParams());
});

afterEach(cleanup);

describe('Navigation feature states (#114)', () => {
  it('keeps all six paid features openable with disabled, unpaid, paid, and pending styling', () => {
    render(
      <Navigation
        base={BASE}
        features={[
          {
            feature_key: 'love_story',
            enabled: false,
            billing_status: 'unpaid',
            is_paid_feature: true,
          },
          {
            feature_key: 'photo_gallery',
            enabled: true,
            billing_status: 'unpaid',
            is_paid_feature: true,
          },
          {
            feature_key: 'video_embed',
            enabled: true,
            billing_status: 'paid',
            is_paid_feature: true,
          },
          {
            feature_key: 'cash_fund_registry',
            enabled: true,
            billing_status: 'pending_verification',
            is_paid_feature: true,
          },
          {
            feature_key: 'smart_rsvp',
            enabled: false,
            billing_status: 'paid',
            is_paid_feature: true,
          },
          {
            feature_key: 'wishes',
            enabled: true,
            billing_status: 'unpaid',
            is_paid_feature: true,
          },
        ]}
      />,
    );

    // Expand nested groups
    fireEvent.click(screen.getByRole('button', { name: 'Couple & People' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gallery & Media' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gifts & FAQs' }));

    const loveStory = screen.getByRole('link', { name: 'Love Story' });
    expect(loveStory.getAttribute('href')).toBe(`${BASE}/love-story`);
    expect(loveStory.getAttribute('data-feature-state')).toBe('disabled');

    const gallery = screen.getByRole('link', { name: 'Photo Gallery' });
    expect(gallery.getAttribute('href')).toBe(`${BASE}/gallery`);
    expect(gallery.getAttribute('data-feature-state')).toBe('unpaid');

    const video = screen.getByRole('link', { name: 'Video Embed' });
    expect(video.getAttribute('href')).toBe(`${BASE}/video`);
    expect(video.getAttribute('data-feature-state')).toBe('normal');

    const gifts = screen.getByRole('link', { name: 'Cash Fund & Registry' });
    expect(gifts.getAttribute('href')).toBe(`${BASE}/gifts`);
    expect(gifts.getAttribute('data-feature-state')).toBe('normal');

    const rsvp = screen.getByRole('link', { name: 'Guests & RSVP' });
    expect(rsvp.getAttribute('href')).toBe(`${BASE}/guests`);
    expect(rsvp.getAttribute('data-feature-state')).toBe('disabled');

    const wishes = screen.getByRole('link', { name: 'Wishes' });
    expect(wishes.getAttribute('href')).toBe(`${BASE}/wishes`);
    expect(wishes.getAttribute('data-feature-state')).toBe('unpaid');
  });
});

describe('Billing FeatureToggleCard & Onboarding feature rows (#114)', () => {
  it('renders tinted Lucide icon, price, accessible switch, and rolls back on failure in Billing', async () => {
    togglePaidFeatureMock.mockResolvedValue({
      error: 'This feature is locked while payment is pending verification.',
    });

    const { container } = render(
      <FeatureToggleCard
        weddingId={WEDDING_ID}
        isOwner
        feature={{
          featureKey: 'smart_rsvp',
          label: 'Smart RSVP',
          description: 'Guest list and RSVP tracking',
          priceIdr: 49000,
          enabled: false,
          billingStatus: 'unpaid',
        }}
      />,
    );

    expect(container.querySelector('svg')).toBeTruthy();
    expect(screen.getByText('Smart RSVP')).toBeTruthy();
    expect(screen.getByText(/49\.000/)).toBeTruthy();

    const toggle = screen.getByRole('switch', { name: 'Toggle Smart RSVP' });
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(toastErrorMock).toHaveBeenCalledWith(
        'This feature is locked while payment is pending verification.',
      );
    });
    expect(toggle.getAttribute('aria-checked')).toBe('false');

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('renders canonical tinted Lucide icons, labels, and prices in onboarding feature rows', () => {
    const { container } = render(
      <OnboardingFeatures
        catalog={[
          { code: 'base_wedding', label: 'Base Wedding', price_idr: 99000 },
          { code: 'feature_smart_rsvp', label: 'Smart RSVP', price_idr: 49000 },
          { code: 'feature_love_story', label: 'Love Story', price_idr: 29000 },
          {
            code: 'feature_photo_gallery',
            label: 'Photo Gallery',
            price_idr: 29000,
          },
          {
            code: 'feature_video_embed',
            label: 'Video Embed',
            price_idr: 29000,
          },
          {
            code: 'feature_cash_fund_registry',
            label: 'Cash Fund & Registry',
            price_idr: 39000,
          },
          { code: 'feature_wishes', label: 'Wedding Wishes', price_idr: 19000 },
        ]}
      />,
    );

    expect(screen.getByText('Smart RSVP')).toBeTruthy();
    expect(screen.getByText('Love Story')).toBeTruthy();
    expect(screen.getByText('Photo Gallery')).toBeTruthy();
    expect(screen.getByText('Video Embed')).toBeTruthy();
    expect(screen.getByText('Cash Fund & Registry')).toBeTruthy();
    expect(screen.getByText('Wedding Wishes')).toBeTruthy();
    // Each of the 6 paid feature rows renders its tinted Lucide SVG icon
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(6);
  });

  it('keeps /layout focused on visibility and order without inline display metadata editors', () => {
    const items: Tables<'wedding_features'>[] = [
      {
        id: 'feat-love',
        wedding_id: WEDDING_ID,
        feature_key: 'love_story',
        is_paid_feature: true,
        enabled: true,
        billing_status: 'paid',
        sort_order: 6,
        display_title: '',
        subtitle: '',
        nav_label: '',
        banner_media_id: null,
        show_banner: false,
        updated_at: '2026-01-01T00:00:00Z',
      },
    ];

    render(
      <LayoutFeatures
        items={items}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    expect(
      screen.getByRole('switch', { name: 'Show Love Story' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Edit Love Story' }),
    ).toBeNull();
  });

  it('synchronizes Events and Wedding-wide Countdown toggles with collapsible display settings on /events', async () => {
    saveContentMock.mockResolvedValue(null);
    const occasionsFeature: Tables<'wedding_features'> = {
      id: 'feat-occasions',
      wedding_id: WEDDING_ID,
      feature_key: 'occasions',
      is_paid_feature: false,
      enabled: true,
      billing_status: 'free',
      sort_order: 5,
      display_title: 'Events',
      subtitle: '',
      nav_label: 'Events',
      banner_media_id: null,
      show_banner: false,
      updated_at: '2026-01-01T00:00:00Z',
    };
    const countdownFeature: Tables<'wedding_features'> = {
      ...occasionsFeature,
      id: 'feat-countdown',
      feature_key: 'countdown',
      sort_order: 4,
      display_title: 'Countdown',
      nav_label: '',
    };

    render(
      <Events
        id={WEDDING_ID}
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        events={[]}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
        occasionsFeature={occasionsFeature}
        countdownFeature={countdownFeature}
      />,
    );

    expect(screen.getByRole('switch', { name: 'Show Events' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Display & page settings/i }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'General Settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Countdown' }));
    const countdownSwitch = screen.getByRole('switch', {
      name: 'Show Countdown',
    });
    fireEvent.click(countdownSwitch);

    await waitFor(() => {
      expect(saveContentMock).toHaveBeenCalledWith(WEDDING_ID, {
        feature: 'countdown',
        enabled: false,
      });
    });
  });
});
