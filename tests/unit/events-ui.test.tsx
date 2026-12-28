// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';
import type { Occasion } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/types';

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/actions',
  () => ({
    saveEvents: vi.fn().mockResolvedValue({}),
  }),
);

vi.mock('@/lib/content/actions', () => ({
  saveContent: vi.fn().mockResolvedValue({}),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/map',
  () => ({
    VenueMap: () => <div data-testid="venue-map" />,
  }),
);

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
  });
});
