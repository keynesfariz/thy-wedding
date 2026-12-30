// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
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
import { SaasShellFrame } from '@/components/saas-shell-frame';
import type { Tables } from '@/lib/supabase/database.types';

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent:
      '[popover]:not([hidden]) { display: block !important } [hidden] { display: none !important }',
  }),
);

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';
const BASE = `/dashboard/weddings/${WEDDING_ID}`;

beforeEach(() => {
  vi.clearAllMocks();
  mockSegment.mockReturnValue('hero');
  searchParamsMock.mockReturnValue(new URLSearchParams());
});

afterEach(cleanup);

describe('Navigation feature states (#114, #176)', () => {
  const MIXED_FEATURES = [
    {
      feature_key: 'couple_intro',
      enabled: false,
      billing_status: 'free',
      is_paid_feature: false,
    },
    {
      feature_key: 'entourage',
      enabled: true,
      billing_status: 'free',
      is_paid_feature: false,
    },
    {
      feature_key: 'occasions',
      enabled: false,
      billing_status: 'free',
      is_paid_feature: false,
    },
    {
      feature_key: 'faq',
      enabled: false,
      billing_status: 'free',
      is_paid_feature: false,
    },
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
  ];

  it('shows EyeOff with tooltip for all disabled features (free, paid, unpaid) and red dot only for enabled unpaid paid features in expanded mode', async () => {
    render(<Navigation base={BASE} features={MIXED_FEATURES} />);

    // Expand nested groups
    fireEvent.click(screen.getByRole('button', { name: 'Couple & People' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gallery & Media' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cash Fund & FAQ' }));

    for (const [name, path] of [
      ['Couple', 'partners'],
      ['Events', 'events'],
      ['FAQ', 'faqs'],
      ['Love Story', 'love-story'],
      ['Guests & RSVP', 'guests'],
    ] as const) {
      const link = screen.getByRole('link', { name });
      expect(link.getAttribute('href')).toBe(`${BASE}/${path}`);
      expect(link.getAttribute('data-feature-state')).toBe('disabled');
      expect(link.querySelector('[data-feature-cue="disabled"]')).toBeTruthy();
      expect(link.querySelector('[data-feature-cue="unpaid"]')).toBeNull();
      const tooltipId = link.getAttribute('aria-describedby');
      expect(tooltipId).toBeTruthy();
      const tooltip = document.getElementById(tooltipId!);
      expect(tooltip?.getAttribute('role')).toBe('tooltip');
      expect(tooltip?.textContent).toBe(
        'Disabled — open to turn on or review draft',
      );
    }

    // Hover a disabled free feature (Events) to verify its tooltip opens
    const eventsLink = screen.getByRole('link', { name: 'Events' });
    const eventsTooltip = document.getElementById(
      eventsLink.getAttribute('aria-describedby')!,
    )!;
    fireEvent.pointerEnter(eventsLink, { pointerType: 'mouse' });
    await waitFor(() => {
      expect(eventsTooltip.hasAttribute('hidden')).toBe(false);
    });
    fireEvent.pointerLeave(eventsLink, { pointerType: 'mouse' });

    for (const [name, path] of [
      ['Photo Gallery', 'gallery'],
      ['Wishes', 'wishes'],
    ] as const) {
      const link = screen.getByRole('link', { name });
      expect(link.getAttribute('href')).toBe(`${BASE}/${path}`);
      expect(link.getAttribute('data-feature-state')).toBe('unpaid');
      expect(link.querySelector('[data-feature-cue="unpaid"]')).toBeTruthy();
      expect(link.querySelector('[data-feature-cue="disabled"]')).toBeNull();
      const tooltipId = link.getAttribute('aria-describedby');
      expect(tooltipId).toBeTruthy();
      const tooltip = document.getElementById(tooltipId!);
      expect(tooltip?.getAttribute('role')).toBe('tooltip');
      expect(tooltip?.textContent).toBe('Unpaid draft — pay before publishing');
    }

    for (const [name, path] of [
      ['Entourage', 'entourage'],
      ['Video Embed', 'video'],
      ['Cash Fund & Registry', 'gifts'],
    ] as const) {
      const link = screen.getByRole('link', { name });
      expect(link.getAttribute('href')).toBe(`${BASE}/${path}`);
      expect(link.getAttribute('data-feature-state')).toBe('normal');
      expect(link.querySelector('[data-feature-cue]')).toBeNull();
      expect(link.getAttribute('aria-describedby')).toBeNull();
    }

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('shows EyeOff vs red-dot cues and explanatory tooltips in collapsed rail mode and rail flyouts', async () => {
    render(
      <SaasShellFrame
        collapsible
        initialCollapsed
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} features={MIXED_FEATURES} />}
        headerLeft={<span>Breadcrumb</span>}
        signOutAction={vi.fn()}>
        <div>Page body</div>
      </SaasShellFrame>,
    );

    const aside = screen.getByRole('complementary');
    const eventsRail = within(aside).getByRole('link', { name: 'Events' });
    expect(eventsRail.getAttribute('data-feature-state')).toBe('disabled');
    expect(
      eventsRail.querySelector('[data-feature-cue="disabled"]'),
    ).toBeTruthy();
    expect(eventsRail.querySelector('[data-feature-cue="unpaid"]')).toBeNull();

    const rsvpRail = within(aside).getByRole('link', {
      name: 'Guests & RSVP',
    });
    expect(rsvpRail.getAttribute('data-feature-state')).toBe('disabled');
    expect(
      rsvpRail.querySelector('[data-feature-cue="disabled"]'),
    ).toBeTruthy();

    const wishesRail = within(aside).getByRole('link', { name: 'Wishes' });
    expect(wishesRail.getAttribute('data-feature-state')).toBe('unpaid');
    expect(
      wishesRail.querySelector('[data-feature-cue="unpaid"]'),
    ).toBeTruthy();
    expect(
      wishesRail.querySelector('[data-feature-cue="disabled"]'),
    ).toBeNull();

    // Hover disabled rail icon and confirm its tooltip opens with disabled explanation
    const eventsTooltip = document.getElementById(
      eventsRail.getAttribute('aria-describedby')!,
    )!;
    expect(eventsTooltip.textContent).toContain('Events');
    expect(eventsTooltip.textContent).toContain(
      'Disabled — open to turn on or review draft',
    );
    fireEvent.pointerEnter(eventsRail, { pointerType: 'mouse' });
    await waitFor(() => {
      expect(eventsTooltip.hasAttribute('hidden')).toBe(false);
    });
    fireEvent.pointerLeave(eventsRail, { pointerType: 'mouse' });

    // Hover unpaid rail icon and confirm its tooltip opens with unpaid explanation
    const wishesTooltip = document.getElementById(
      wishesRail.getAttribute('aria-describedby')!,
    )!;
    expect(wishesTooltip.textContent).toContain('Wishes');
    expect(wishesTooltip.textContent).toContain(
      'Unpaid draft — pay before publishing',
    );
    fireEvent.pointerEnter(wishesRail, { pointerType: 'mouse' });
    await waitFor(() => {
      expect(wishesTooltip.hasAttribute('hidden')).toBe(false);
    });
    fireEvent.pointerLeave(wishesRail, { pointerType: 'mouse' });

    // Open Couple & People flyout and verify disabled free & disabled paid+unpaid items carry EyeOff + tooltip
    fireEvent.click(
      within(aside).getByRole('button', { name: 'Couple & People' }),
    );
    const flyout = screen.getByRole('dialog', { name: 'Couple & People' });
    for (const name of ['Couple', 'Love Story']) {
      const link = within(flyout).getByRole('link', { name });
      expect(link.getAttribute('data-feature-state')).toBe('disabled');
      expect(link.querySelector('[data-feature-cue="disabled"]')).toBeTruthy();
      expect(link.querySelector('[data-feature-cue="unpaid"]')).toBeNull();
      const tooltip = document.getElementById(
        link.getAttribute('aria-describedby')!,
      );
      expect(tooltip?.textContent).toBe(
        'Disabled — open to turn on or review draft',
      );
    }

    const agent = createAgent();
    expectNamedControls(agent);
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

    const addButton = screen.getByRole('button', { name: 'Add event' });
    const generalSettingsButton = screen.getByRole('button', {
      name: 'General Settings',
    });
    const displaySettingsButton = screen.getByRole('button', {
      name: 'Display & page settings',
    });
    const showEventsSwitch = screen.getByRole('switch', {
      name: 'Show Events',
    });

    expect(generalSettingsButton.id).toBe('general-settings-btn');
    expect(displaySettingsButton.closest('header')).toBeTruthy();
    expect(displaySettingsButton.closest('[data-slot="card"]')).toBeNull();
    expect(
      addButton.compareDocumentPosition(generalSettingsButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      generalSettingsButton.compareDocumentPosition(displaySettingsButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      displaySettingsButton.compareDocumentPosition(showEventsSwitch) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(generalSettingsButton);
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
