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
import type { Occasion } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/types';
import {
  groupOccasionGuests,
  type EventGuestRow,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/occasion-guests';

const mocks = vi.hoisted(() => ({
  saveEvents: vi.fn(),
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
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/actions',
  () => ({
    saveEvents: (...args: unknown[]) => mocks.saveEvents(...args),
  }),
);

vi.mock('@/components/ui/toast', () => ({
  toast: Object.assign(vi.fn(), {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
    dismiss: (...args: unknown[]) => mocks.toastDismiss(...args),
  }),
}));

vi.mock('@/components/content/feature-header', () => ({
  FeatureHeader: ({
    title,
    primaryAction,
    secondaryActions,
  }: {
    title: string;
    primaryAction?: React.ReactNode;
    secondaryActions?: Array<{
      id?: string;
      label: string;
      onSelect: () => void;
      disabled?: boolean;
    }>;
  }) => (
    <header>
      <h1>{title}</h1>
      <div>
        {primaryAction}
        {secondaryActions?.map((action) => (
          <button
            key={action.label}
            id={action.id}
            type="button"
            disabled={action.disabled}
            onClick={action.onSelect}>
            {action.label}
          </button>
        ))}
      </div>
    </header>
  ),
  FeatureVisibilitySwitch: () => null,
}));

HTMLElement.prototype.scrollIntoView = vi.fn();
window.scrollTo = vi.fn();

import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';

const reception: Occasion = {
  id: '019c0000-0000-7000-8000-000000000010',
  wedding_id: 'w-1',
  title: 'Reception',
  subtitle: 'Evening celebration',
  visibility: 'public',
  timezone: 'Asia/Jakarta',
  start_at: '2030-05-01T11:00:00Z',
  end_at: '2030-05-01T14:00:00Z',
  until_finish: false,
  venue_name: 'Grand Ballroom',
  venue_address: 'Jl. Sudirman 10',
  venue_lat: null,
  venue_lng: null,
  google_maps_url: '',
  rundown_items: [],
  information_items: [],
  travel_blocks: [],
  dress_code: null,
  sort_order: 1,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const sampleGuestsByOccasion: Record<string, EventGuestRow[]> = {
  [reception.id]: [
    {
      id: 'g-1',
      display_name: 'Ayu Family',
      group_label: 'Family',
      status: 'attending',
      max_pax: 3,
      attending_pax: 2,
    },
    {
      id: 'g-2',
      display_name: 'Budi Colleague',
      group_label: 'Office',
      status: 'pending',
      max_pax: 2,
      attending_pax: null,
    },
  ],
};

function renderEvents(
  overrides: Partial<React.ComponentProps<typeof Events>> = {},
) {
  return render(
    <Events
      id="w-1"
      owner
      zone="Asia/Jakarta"
      locale="en"
      pinned={null}
      events={[reception]}
      meals={[]}
      defaults={{
        default_dress_code: null,
        occasion_labels: {},
      }}
      urls={{}}
      occasionGuests={sampleGuestsByOccasion}
      smartRsvpEnabled
      {...overrides}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saveEvents.mockResolvedValue({});
});

afterEach(cleanup);

describe('Event Guest Information guest list & RSVP links (#127)', () => {
  it('places View guest list and View RSVP beside Add in Guest Information and opens View RSVP in a new tab', () => {
    renderEvents();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Reception' }));
    fireEvent.click(screen.getByRole('tab', { name: /Guest Information/i }));

    const viewGuests = screen.getByRole('button', { name: 'View guest list' });
    const viewRsvp = screen.getByRole('link', { name: 'View RSVP' });
    const addNote = screen.getByRole('button', { name: /Add/i });

    expect(viewGuests.parentElement).toBe(addNote.parentElement);
    expect(viewRsvp.parentElement).toBe(addNote.parentElement);
    expect(viewRsvp.getAttribute('href')).toBe(
      `/dashboard/weddings/w-1/guests?occasionId=${reception.id}`,
    );
    expect(viewRsvp.getAttribute('target')).toBe('_blank');
    expect(viewRsvp.getAttribute('rel')).toContain('noopener');
    expect(viewRsvp.getAttribute('rel')).toContain('noreferrer');

    expectNamedControls(createAgent());
  });

  it('opens scoped Guest list with wrapping breadcrumbs, restores drafts and focus via Guest Information, Details & Venue via Event name, and confirms discard via Events', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderEvents();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Reception' }));

    const subtitleInput = screen.getByLabelText(
      /^Subtitle/i,
    ) as HTMLInputElement;
    fireEvent.change(subtitleInput, {
      target: { value: 'Unsaved garden dinner subtitle' },
    });

    fireEvent.click(screen.getByRole('tab', { name: /Guest Information/i }));
    const viewGuestsBtn = screen.getByRole('button', {
      name: 'View guest list',
    });
    fireEvent.click(viewGuestsBtn);

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(breadcrumb.className).toContain('flex-wrap');
    expect(
      within(breadcrumb).getByRole('link', { name: 'Events' }),
    ).toBeTruthy();
    expect(
      within(breadcrumb).getByRole('link', { name: 'Reception' }),
    ).toBeTruthy();
    expect(
      within(breadcrumb).getByRole('link', { name: 'Guest Information' }),
    ).toBeTruthy();
    expect(
      within(breadcrumb).getByText('Guest list').getAttribute('aria-current'),
    ).toBe('page');

    const guestHeading = screen.getByRole('heading', {
      level: 1,
      name: 'Guest list',
    });
    expect(guestHeading).toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByRole('region', { name: 'Guest list' }),
    );
    expect(screen.getByText('Ayu Family')).toBeTruthy();
    expect(screen.getByText('Budi Colleague')).toBeTruthy();
    expect(screen.getByText('Attending (2/3)')).toBeTruthy();
    expect(screen.getByText('Awaiting RSVP')).toBeTruthy();
    expectNamedControls(createAgent());

    // Return via Guest Information breadcrumb: restores tab, drafts, and focus on View guest list.
    fireEvent.click(
      within(breadcrumb).getByRole('link', { name: 'Guest Information' }),
    );
    const infoTab = screen.getByRole('tab', { name: /Guest Information/i });
    expect(infoTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'View guest list' }),
    );
    expect(
      screen.getByRole('tab', { name: /Details & Venue/i }).textContent,
    ).toContain('Unsaved');

    // Open Guest list again, return via Reception breadcrumb: opens Details & Venue with draft intact.
    fireEvent.click(screen.getByRole('button', { name: 'View guest list' }));
    const guestBreadcrumb2 = screen.getByRole('navigation', {
      name: 'Breadcrumb',
    });
    fireEvent.click(
      within(guestBreadcrumb2).getByRole('link', { name: 'Reception' }),
    );
    expect(
      screen
        .getByRole('tab', { name: /Details & Venue/i })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(
      (screen.getByLabelText(/^Subtitle/i) as HTMLInputElement).value,
    ).toBe('Unsaved garden dinner subtitle');

    // Open Guest list again, click Events breadcrumb: cancel keeps Guest list view, confirm leaves to schedule.
    fireEvent.click(screen.getByRole('tab', { name: /Guest Information/i }));
    fireEvent.click(screen.getByRole('button', { name: 'View guest list' }));
    const guestBreadcrumb3 = screen.getByRole('navigation', {
      name: 'Breadcrumb',
    });
    fireEvent.click(
      within(guestBreadcrumb3).getByRole('link', { name: 'Events' }),
    );
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining('Details & Venue'),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Guest list' }),
    ).toBeTruthy();

    confirmSpy.mockReturnValue(true);
    fireEvent.click(
      within(guestBreadcrumb3).getByRole('link', { name: 'Events' }),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Events' }),
    ).toBeTruthy();

    confirmSpy.mockRestore();
  });

  it('shows Quick Link guidance in Event Guest list when Smart RSVP is off', () => {
    renderEvents({ smartRsvpEnabled: false, occasionGuests: {} });

    fireEvent.click(screen.getByRole('button', { name: 'Edit Reception' }));
    fireEvent.click(screen.getByRole('tab', { name: /Guest Information/i }));
    fireEvent.click(screen.getByRole('button', { name: 'View guest list' }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Guest list' }),
    ).toBeTruthy();
    expect(screen.getByText(/Smart RSVP is off/i)).toBeTruthy();
    const quickLinks = screen.getByRole('link', {
      name: /Open Quick Links/i,
    });
    expect(quickLinks.getAttribute('href')).toBe(
      `/dashboard/weddings/w-1/guests?occasionId=${reception.id}`,
    );
    expect(quickLinks.getAttribute('target')).toBe('_blank');
    expectNamedControls(createAgent());
  });

  it('shows empty state when no guests are invited and groups occasion guests alphabetically', () => {
    const grouped = groupOccasionGuests(
      [
        { id: 'g-2', display_name: 'Citra', group_label: null },
        { id: 'g-1', display_name: 'Andi', group_label: 'Family' },
      ],
      [
        {
          guest_id: 'g-2',
          occasion_id: reception.id,
          status: 'declined',
          max_pax: 2,
          attending_pax: 0,
        },
        {
          guest_id: 'g-1',
          occasion_id: reception.id,
          status: 'attending',
          max_pax: 3,
          attending_pax: 2,
        },
        {
          guest_id: 'missing',
          occasion_id: reception.id,
          status: 'pending',
          max_pax: 1,
          attending_pax: null,
        },
      ],
    );
    expect(grouped[reception.id]?.map((g) => g.display_name)).toEqual([
      'Andi',
      'Citra',
    ]);

    renderEvents({ occasionGuests: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Reception' }));
    fireEvent.click(screen.getByRole('tab', { name: /Guest Information/i }));
    fireEvent.click(screen.getByRole('button', { name: 'View guest list' }));
    expect(
      screen.getByText('No guests have been invited to this event yet.'),
    ).toBeTruthy();
  });
});
