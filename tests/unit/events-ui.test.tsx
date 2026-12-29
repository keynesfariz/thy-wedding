// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';
import type { Occasion } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/types';

const mocks = vi.hoisted(() => ({
  saveEvents: vi.fn().mockResolvedValue({}),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/actions',
  () => ({
    saveEvents: (...args: unknown[]) => mocks.saveEvents(...args),
  }),
);

vi.mock('@/lib/content/actions', () => ({
  saveContent: vi.fn().mockResolvedValue({}),
}));

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockVenueMap() {
      return <div data-testid="venue-map" />;
    },
}));

beforeEach(() => {
  mocks.saveEvents.mockReset().mockResolvedValue({});
});

afterEach(cleanup);

function makeOccasion(overrides: Partial<Occasion> & { id: string }): Occasion {
  return {
    wedding_id: 'wed-1',
    title: 'Event',
    subtitle: '',
    visibility: 'public',
    start_at: '2030-05-01T05:00:00Z',
    end_at: null,
    until_finish: false,
    timezone: null,
    venue_name: '',
    venue_address: '',
    venue_lat: null,
    venue_lng: null,
    google_maps_url: '',
    dress_code: null,
    rundown_items: [],
    information_items: [],
    travel_blocks: [],
    sort_order: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('Events dashboard schedule chronology', () => {
  it('renders occasions chronologically by start instant with local times and no manual move buttons', () => {
    const laterInJakarta = makeOccasion({
      id: 'occ-jakarta',
      title: 'Jakarta Reception',
      start_at: '2030-05-01T02:00:00Z', // 09:00 Asia/Jakarta
      timezone: null,
      sort_order: 0,
    });
    const earlierInTokyo = makeOccasion({
      id: 'occ-tokyo',
      title: 'Tokyo Tea',
      start_at: '2030-05-01T01:00:00Z', // 10:00 Asia/Tokyo
      timezone: 'Asia/Tokyo',
      sort_order: 1,
    });

    const { rerender } = render(
      <Events
        id="wed-1"
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        events={[laterInJakarta, earlierInTokyo]}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('Tokyo Tea');
    expect(items[0]?.textContent).toContain('10:00');
    expect(items[0]?.textContent).toContain('Asia/Tokyo');
    expect(items[1]?.textContent).toContain('Jakarta Reception');
    expect(items[1]?.textContent).toContain('09:00');
    expect(items[1]?.textContent).toContain('Asia/Jakarta');

    expect(
      screen.queryByRole('button', { name: /Move .* (up|down)/i }),
    ).toBeNull();

    // Selecting an event keeps the edited selection keyed by ID after rescheduling
    fireEvent.click(screen.getByRole('button', { name: 'Edit Tokyo Tea' }));
    expect(screen.getByDisplayValue('Tokyo Tea')).toBeTruthy();

    rerender(
      <Events
        id="wed-1"
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        events={[
          laterInJakarta,
          { ...earlierInTokyo, start_at: '2030-05-01T08:00:00Z' },
        ]}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    expect(screen.getByDisplayValue('Tokyo Tea')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Events' }));
    const reorderedItems = screen.getAllByRole('listitem');
    expect(reorderedItems[0]?.textContent).toContain('Jakarta Reception');
    expect(reorderedItems[1]?.textContent).toContain('Tokyo Tea');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Edit Tokyo Tea' }),
    );
  });

  it('reproduces the #96 Dancing overnight zone-switch walkthrough (5th to 4th) with focus restoration and preserved pin', async () => {
    const events: Occasion[] = [
      makeOccasion({
        id: 'occ-1',
        title: 'Welcome Tea',
        venue_name: 'Garden Pavilion',
        start_at: '2027-06-12T03:00:00Z',
        sort_order: 0,
      }),
      makeOccasion({
        id: 'occ-2',
        title: 'Ceremony',
        venue_name: 'Chapel',
        start_at: '2027-06-12T07:00:00Z',
        sort_order: 1,
      }),
      makeOccasion({
        id: 'occ-3',
        title: 'Cocktail Hour',
        venue_name: 'Terrace',
        start_at: '2027-06-12T10:00:00Z',
        sort_order: 2,
      }),
      makeOccasion({
        id: 'occ-4',
        title: 'Reception',
        venue_name: 'Grand Ballroom',
        start_at: '2027-06-12T15:30:00Z',
        sort_order: 3,
      }),
      makeOccasion({
        id: 'occ-5',
        title: 'Dancing',
        venue_name: 'Sky Lounge',
        timezone: 'Asia/Jakarta',
        start_at: '2027-06-12T16:40:00Z', // 23:40 Asia/Jakarta
        end_at: '2027-06-12T18:20:00Z', // 01:20 next day Asia/Jakarta
        rundown_items: [
          {
            id: 'r-1',
            title: 'First dance',
            start_time: '23:45',
            end_time: '',
          },
        ],
        sort_order: 4,
      }),
    ];

    const { rerender } = render(
      <Events
        id="wed-1"
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned="occ-4"
        events={events}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    const beforeRows = screen.getAllByRole('listitem');
    expect(beforeRows).toHaveLength(5);
    expect(beforeRows[3]?.textContent).toContain('Reception');
    expect(beforeRows[3]?.textContent).toContain('Grand Ballroom');
    expect(beforeRows[4]?.textContent).toContain('Dancing');
    expect(beforeRows[4]?.textContent).toContain('Sky Lounge');
    expect(screen.queryByText(/5 of 5/i)).toBeNull();

    // Open Dancing, verify overnight times, switch Asia/Jakarta -> Asia/Tokyo
    fireEvent.click(screen.getByRole('button', { name: 'Edit Dancing' }));
    expect(
      (screen.getByLabelText(/^Start date/i) as HTMLInputElement).value,
    ).toBe('2027-06-12');
    expect(
      (screen.getByLabelText(/^Start time/i) as HTMLInputElement).value,
    ).toBe('23:40');
    expect(
      (screen.getByLabelText(/^End date/i) as HTMLInputElement).value,
    ).toBe('2027-06-13');
    expect(
      (screen.getByLabelText(/^End time/i) as HTMLInputElement).value,
    ).toBe('01:20');

    fireEvent.change(screen.getByLabelText(/Time zone/i), {
      target: { value: 'Asia/Tokyo' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));

    await waitFor(() => {
      expect(mocks.saveEvents).toHaveBeenCalledWith(
        'wed-1',
        expect.objectContaining({
          kind: 'core',
          event: 'occ-5',
          value: expect.objectContaining({
            timezone: 'Asia/Tokyo',
            start_at: '2027-06-12T23:40',
            end_at: '2027-06-13T01:20',
            until_finish: false,
          }),
        }),
      );
    });

    // Server refresh updates Dancing's UTC instants (now 14:40Z -> 4th before Reception 15:30Z)
    const updatedEvents = events.map((ev) =>
      ev.id === 'occ-5'
        ? {
            ...ev,
            timezone: 'Asia/Tokyo',
            start_at: '2027-06-12T14:40:00Z',
            end_at: '2027-06-12T16:20:00Z',
          }
        : ev,
    );
    rerender(
      <Events
        id="wed-1"
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned="occ-4"
        events={updatedEvents}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    // Return to schedule: Dancing is now 4th, focused by ID, Reception pin preserved
    fireEvent.click(screen.getByRole('link', { name: 'Events' }));
    const afterRows = screen.getAllByRole('listitem');
    expect(afterRows[3]?.textContent).toContain('Dancing');
    expect(afterRows[4]?.textContent).toContain('Reception');
    expect(afterRows[4]?.textContent).toContain('Clear countdown');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Edit Dancing' }),
    );
  });

  it('creates a new event with essential details and opens Details & Venue', async () => {
    const createdId = 'occ-new';
    mocks.saveEvents.mockResolvedValue({ created: createdId });
    const existing = makeOccasion({ id: 'occ-1', title: 'Ceremony' });

    const { rerender } = render(
      <Events
        id="wed-1"
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        events={[existing]}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add event' }));
    expect(screen.queryByLabelText(/^Subtitle/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Event title/i), {
      target: { value: 'Welcome Dinner' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Private' }));
    fireEvent.change(screen.getByLabelText(/^Start date/i), {
      target: { value: '2027-06-11' },
    });
    fireEvent.change(screen.getByLabelText(/^Start time/i), {
      target: { value: '19:00' },
    });
    fireEvent.change(screen.getByLabelText(/Venue name/i), {
      target: { value: 'Rooftop' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() => {
      expect(mocks.saveEvents).toHaveBeenCalledWith(
        'wed-1',
        expect.objectContaining({
          kind: 'create',
          value: expect.objectContaining({
            title: 'Welcome Dinner',
            visibility: 'invite_only',
            start_at: '2027-06-11T19:00',
            venue_name: 'Rooftop',
          }),
        }),
      );
    });

    const createdOccasion = makeOccasion({
      id: createdId,
      title: 'Welcome Dinner',
      visibility: 'invite_only',
      start_at: '2027-06-11T12:00:00Z',
      venue_name: 'Rooftop',
    });
    rerender(
      <Events
        id="wed-1"
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        events={[existing, createdOccasion]}
        meals={[]}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    // Opened Details & Venue for the newly created event (Subtitle now available)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Welcome Dinner' }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('tab', { name: 'Details & Venue' })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByLabelText(/^Subtitle/i)).toBeTruthy();
  });
});
