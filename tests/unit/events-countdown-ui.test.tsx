// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';
import type { Occasion } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/types';
import type { Tables } from '@/lib/supabase/database.types';

const mocks = vi.hoisted(() => ({
  saveEvents: vi.fn(),
  saveContent: vi.fn(),
  routerRefresh: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastDismiss: vi.fn(),
}));

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockVenueMap() {
      return <div data-testid="venue-map" />;
    },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mocks.routerRefresh, push: vi.fn() }),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/actions',
  () => ({
    saveEvents: (...args: unknown[]) => mocks.saveEvents(...args),
  }),
);

vi.mock('@/lib/content/actions', () => ({
  saveContent: (...args: unknown[]) => mocks.saveContent(...args),
}));

vi.mock('@/components/ui/toast', () => ({
  toast: Object.assign(vi.fn(), {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
    dismiss: (...args: unknown[]) => mocks.toastDismiss(...args),
  }),
}));

vi.mock('@/components/content/feature-display-settings', () => ({
  FeatureDisplaySettings: () => <div data-testid="feature-display-settings" />,
}));

HTMLElement.prototype.scrollIntoView = vi.fn();
window.scrollTo = vi.fn();

import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';

const WEDDING_ID = '01900000-0000-7000-8000-000000000001';

const ongoingEvent: Occasion = {
  id: '019c0000-0000-7000-8000-000000000001',
  wedding_id: WEDDING_ID,
  title: 'Morning Ceremony',
  subtitle: '',
  visibility: 'public',
  timezone: 'Asia/Jakarta',
  start_at: '2030-06-15T10:00:00Z',
  end_at: '2030-06-15T12:00:00Z',
  until_finish: false,
  venue_name: 'Chapel',
  venue_address: '',
  venue_lat: null,
  venue_lng: null,
  google_maps_url: '',
  rundown_items: [],
  information_items: [],
  travel_blocks: [],
  dress_code: null,
  sort_order: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const futureEvent: Occasion = {
  ...ongoingEvent,
  id: '019c0000-0000-7000-8000-000000000002',
  title: 'Evening Reception',
  start_at: '2030-06-15T11:00:10Z',
  end_at: '2030-06-15T13:00:00Z',
  sort_order: 1,
};

const countdownFeature: Tables<'wedding_features'> = {
  id: 'feat-countdown',
  wedding_id: WEDDING_ID,
  feature_key: 'countdown',
  is_paid_feature: false,
  enabled: true,
  billing_status: 'free',
  sort_order: 3,
  display_title: 'Days Until Forever',
  subtitle: 'Count every moment',
  nav_label: '',
  banner_media_id: null,
  show_banner: false,
  updated_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saveEvents.mockResolvedValue({});
  mocks.saveContent.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Events Countdown toggle, pin retention and live start enforcement (#130)', () => {
  it('toggles Show Countdown in General Settings with toast, removes pin actions when off, and retains future pin on re-enable', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2030-06-15T10:30:00Z'));

    render(
      <Events
        id={WEDDING_ID}
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={futureEvent.id}
        events={[ongoingEvent, futureEvent]}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
        occasionsFeature={null}
        countdownFeature={countdownFeature}
      />,
    );

    // Initially: ongoingEvent has disabled "Already started", futureEvent is pinned ("Clear countdown")
    const ongoingRow = screen
      .getByText('Morning Ceremony')
      .closest('li') as HTMLElement;
    const futureRow = screen
      .getByText('Evening Reception')
      .closest('li') as HTMLElement;

    const ongoingPin = within(ongoingRow).getByRole('button', {
      name: /Pin countdown for Morning Ceremony/i,
    }) as HTMLButtonElement;
    expect(ongoingPin.disabled).toBe(true);
    expect(ongoingPin.textContent).toContain('Already started');

    const futurePin = within(futureRow).getByRole('button', {
      name: /Clear countdown for Evening Reception/i,
    }) as HTMLButtonElement;
    expect(futurePin.disabled).toBe(false);
    expect(futurePin.getAttribute('aria-pressed')).toBe('true');

    // Open General Settings -> Countdown tab and turn Show Countdown OFF
    fireEvent.click(screen.getByRole('button', { name: 'General Settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Countdown' }));

    const toggle = screen.getByRole('switch', { name: 'Show Countdown' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(mocks.saveContent).toHaveBeenCalledWith(WEDDING_ID, {
        feature: 'countdown',
        enabled: false,
      });
    });
    expect(mocks.saveEvents).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      expect.stringMatching(/hidden/i),
      expect.objectContaining({ id: 'event-editor' }),
    );
    expect(
      screen.getByText(/hidden for everyone.*pin stays in place/i),
    ).toBeTruthy();

    // Return to Schedule: pin buttons are removed when Countdown is off
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    fireEvent.click(within(breadcrumb).getByRole('link', { name: 'Events' }));

    expect(
      screen.queryByRole('button', { name: /Pin countdown|Clear countdown/i }),
    ).toBeNull();
    expect(
      screen.getByText(/Countdown hidden\. Turn it on in General Settings\./i),
    ).toBeTruthy();

    // Re-enable Show Countdown: retained future pin reappears as Clear countdown
    fireEvent.click(screen.getByRole('button', { name: 'General Settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Countdown' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Show Countdown' }));

    await waitFor(() => {
      expect(mocks.saveContent).toHaveBeenLastCalledWith(WEDDING_ID, {
        feature: 'countdown',
        enabled: true,
      });
    });

    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByRole(
        'link',
        { name: 'Events' },
      ),
    );
    expect(
      screen.getByRole('button', {
        name: /Clear countdown for Evening Reception/i,
      }),
    ).toBeTruthy();

    expectNamedControls(createAgent());
  });

  it('restores previous switch state and explains failure when Show Countdown toggle fails', async () => {
    mocks.saveContent.mockResolvedValueOnce(
      'Unable to save. Refresh and check your permissions and images.',
    );

    render(
      <Events
        id={WEDDING_ID}
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        events={[futureEvent]}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
        occasionsFeature={null}
        countdownFeature={countdownFeature}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'General Settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Countdown' }));

    const toggle = screen.getByRole('switch', { name: 'Show Countdown' });
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(toggle.getAttribute('aria-checked')).toBe('true');
    });
    expect(screen.getByRole('alert').textContent).toContain('Unable to save');
    expect(mocks.toastError).toHaveBeenCalledWith(
      expect.stringContaining('Unable to save'),
      expect.objectContaining({ id: 'event-editor' }),
    );
  });

  it('disables pinning live at the exact start instant and clears pin without disabling countdown', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-06-15T11:00:05Z'));

    render(
      <Events
        id={WEDDING_ID}
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={futureEvent.id}
        events={[futureEvent]}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
        occasionsFeature={null}
        countdownFeature={countdownFeature}
      />,
    );

    const clearBtn = screen.getByRole('button', {
      name: /Clear countdown for Evening Reception/i,
    }) as HTMLButtonElement;
    expect(clearBtn.disabled).toBe(false);

    // Clearing the pin keeps countdown enabled (only calls saveEvents, never saveContent)
    fireEvent.click(clearBtn);
    await act(async () => {
      await Promise.resolve();
    });
    expect(mocks.saveEvents).toHaveBeenCalledWith(WEDDING_ID, {
      kind: 'pin',
      event: undefined,
    });
    expect(mocks.saveContent).not.toHaveBeenCalled();

    // Advance 5 seconds to exact start instant (11:00:10Z) -> disabled "Already started"
    act(() => {
      vi.advanceTimersByTime(5_000);
    });

    const disabledBtn = screen.getByRole('button', {
      name: /Pin countdown for Evening Reception/i,
    }) as HTMLButtonElement;
    expect(disabledBtn.disabled).toBe(true);
    expect(disabledBtn.textContent).toContain('Already started');
  });
});
