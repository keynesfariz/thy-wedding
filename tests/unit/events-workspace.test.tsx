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
import type { Occasion } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/types';
import type { Tables } from '@/lib/supabase/database.types';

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
  FeatureVisibilitySwitch: ({ label }: { label?: string }) => (
    <label>
      <input type="checkbox" aria-label={label ?? 'Show Countdown'} />
      {label ?? 'Show Countdown'}
    </label>
  ),
}));

HTMLElement.prototype.scrollIntoView = vi.fn();
window.scrollTo = vi.fn();

import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';

const sampleEvent: Occasion = {
  id: '019c0000-0000-7000-8000-000000000001',
  wedding_id: 'w-1',
  title: 'Holy Matrimony',
  subtitle: 'Morning ceremony',
  visibility: 'public',
  timezone: 'Asia/Jakarta',
  start_at: '2030-05-01T02:00:00Z',
  end_at: '2030-05-01T04:00:00Z',
  until_finish: false,
  venue_name: 'St. Peter Chapel',
  venue_address: 'Jl. Merdeka 1',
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

const privateEvent: Occasion = {
  ...sampleEvent,
  id: '019c0000-0000-7000-8000-000000000002',
  title: 'After Party',
  visibility: 'invite_only',
  sort_order: 1,
};

const countdownFeature = {
  id: 'feat-countdown',
  wedding_id: 'w-1',
  feature_key: 'countdown',
  enabled: true,
  is_paid_feature: false,
  billing_status: 'included',
  display_order: 1,
  custom_title: null,
  custom_subtitle: null,
  media_id: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as unknown as Tables<'wedding_features'>;

function renderEvents(
  overrides: Partial<React.ComponentProps<typeof Events>> = {},
) {
  return render(
    <Events
      id="w-1"
      owner
      zone="Asia/Jakarta"
      locale="id"
      pinned={null}
      events={[sampleEvent, privateEvent]}
      meals={[]}
      defaults={{
        default_dress_code: {
          title: 'Formal Pastel',
          summary: 'Soft tones',
          color_palette: ['#d8bd94'],
        },
        occasion_labels: { venue: 'Tempat Acara' },
      }}
      urls={{}}
      occasionsFeature={null}
      countdownFeature={countdownFeature}
      {...overrides}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saveEvents.mockResolvedValue({});
});

afterEach(cleanup);

describe('Events full-width tabbed editor & General Settings (#123)', () => {
  it('opens Event editor with dashboard breadcrumbs, saved state, 6 tabs in order, and keyboard nav', () => {
    renderEvents();

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Holy Matrimony' }),
    );

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(
      within(breadcrumb).getByRole('link', { name: 'Events' }),
    ).toBeTruthy();
    expect(
      within(breadcrumb)
        .getByText('Holy Matrimony')
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(screen.queryByRole('button', { name: /back/i })).toBeNull();

    const heading = screen.getByRole('heading', {
      level: 1,
      name: 'Holy Matrimony',
    });
    expect(heading).toBeTruthy();
    const header = heading.closest('header')!;
    expect(within(header).getByText('Public')).toBeTruthy();
    expect(
      within(header).getByText(/09[.:]00.*11[.:]00.*Asia\/Jakarta/),
    ).toBeTruthy();

    const tablist = screen.getByRole('tablist');
    expect(tablist.getAttribute('data-variant')).toBe('line');
    expect(tablist.className).toContain('border-b');
    expect(tablist.className).toContain('overflow-x-auto');
    expect(tablist.className).toContain('overflow-y-hidden');
    expect(tablist.className).toContain('flex-nowrap');

    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent?.trim())).toEqual([
      'Details & Venue',
      'Rundown',
      'Guest Information',
      'Travel',
      'Meal Options',
      'Dress Code',
    ]);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    tabs[0].focus();
    const scrollSpy = vi.mocked(HTMLElement.prototype.scrollIntoView);
    scrollSpy.mockClear();

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(scrollSpy).toHaveBeenCalledWith({
      block: 'nearest',
      inline: 'nearest',
    });

    scrollSpy.mockClear();
    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');
    expect(scrollSpy).toHaveBeenCalledWith({
      block: 'nearest',
      inline: 'nearest',
    });

    fireEvent.keyDown(tabs[5], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    expectNamedControls(createAgent());
  });

  it('retains independent drafts for Details & Venue and Dress Code, saves independently, and confirms discard on leave', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderEvents();

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Holy Matrimony' }),
    );

    const titleInput = screen.getByLabelText(
      /Event title/i,
    ) as HTMLInputElement;
    expect(titleInput.required).toBe(true);
    const startInput = screen.getByLabelText(
      /^Start date/i,
    ) as HTMLInputElement;
    expect(startInput.required).toBe(true);

    fireEvent.change(titleInput, {
      target: { value: 'Holy Matrimony Edited' },
    });

    const tablist = screen.getByRole('tablist');
    const detailsTab = within(tablist).getByRole('tab', {
      name: /Details & Venue/i,
    });
    const dressTab = within(tablist).getByRole('tab', { name: /Dress Code/i });
    expect(detailsTab.textContent).toContain('Unsaved');
    expect(dressTab.textContent).not.toContain('Unsaved');

    fireEvent.click(dressTab);
    expect(mocks.saveEvents).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('button', { name: /Customize for this event/i }),
    );
    const dressTitle = screen.getByLabelText(/Dress code title/i);
    fireEvent.change(dressTitle, { target: { value: 'Black Tie' } });
    expect(dressTab.textContent).toContain('Unsaved');

    fireEvent.click(detailsTab);
    expect(
      (screen.getByLabelText(/Event title/i) as HTMLInputElement).value,
    ).toBe('Holy Matrimony Edited');

    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    await waitFor(() => {
      expect(mocks.saveEvents).toHaveBeenCalledTimes(1);
    });
    expect(mocks.saveEvents).toHaveBeenCalledWith(
      'w-1',
      expect.objectContaining({
        kind: 'core',
        event: sampleEvent.id,
      }),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      expect.stringContaining('Holy Matrimony Edited'),
      expect.objectContaining({ id: 'event-editor' }),
    );
    expect(detailsTab.textContent).not.toContain('Unsaved');
    expect(dressTab.textContent).toContain('Unsaved');

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    fireEvent.click(within(breadcrumb).getByRole('link', { name: 'Events' }));
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining('Dress Code'),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Holy Matrimony' }),
    ).toBeTruthy();

    confirmSpy.mockReturnValue(true);
    fireEvent.click(within(breadcrumb).getByRole('link', { name: 'Events' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Events' }),
    ).toBeTruthy();
    confirmSpy.mockRestore();
  });

  it('opens General Settings separately with 3 tabs, independent saves, and Indonesian label fallbacks', async () => {
    renderEvents();

    fireEvent.click(screen.getByRole('button', { name: 'General Settings' }));

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(
      within(breadcrumb).getByRole('link', { name: 'Events' }),
    ).toBeTruthy();
    expect(
      within(breadcrumb)
        .getByText('General Settings')
        .getAttribute('aria-current'),
    ).toBe('page');

    const tablist = screen.getByRole('tablist');
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent?.trim())).toEqual([
      'Event labels',
      'Default dress code',
      'Countdown',
    ]);

    const venueInput = screen.getByLabelText('Venue') as HTMLInputElement;
    expect(venueInput.value).toBe('Tempat Acara');
    fireEvent.click(screen.getByRole('button', { name: 'Reset all labels' }));
    expect(venueInput.value).toBe('');
    expect(screen.getByText('Lokasi')).toBeTruthy();
    expect(screen.getByText('Busana')).toBeTruthy();

    fireEvent.click(
      within(tablist).getByRole('tab', { name: 'Default dress code' }),
    );
    fireEvent.change(screen.getByLabelText(/Dress code title/i), {
      target: { value: 'Garden Formal' },
    });
    expect(
      within(tablist).getByRole('tab', { name: /Default dress code/i })
        .textContent,
    ).toContain('Unsaved');

    fireEvent.click(
      within(tablist).getByRole('tab', { name: /Event labels/i }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save labels' }));
    await waitFor(() => {
      expect(mocks.saveEvents).toHaveBeenCalledWith(
        'w-1',
        expect.objectContaining({ kind: 'labels' }),
      );
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      expect.stringMatching(/Labels saved/i),
      expect.objectContaining({ id: 'event-editor' }),
    );
    expect(
      within(tablist).getByRole('tab', { name: /Event labels/i }).textContent,
    ).not.toContain('Unsaved');
    expect(
      within(tablist).getByRole('tab', { name: /Default dress code/i })
        .textContent,
    ).toContain('Unsaved');

    fireEvent.click(within(tablist).getByRole('tab', { name: 'Countdown' }));
    expect(screen.getByLabelText(/Show Countdown/i)).toBeTruthy();

    expectNamedControls(createAgent());
  });

  it('opens New event with dashboard breadcrumb and confirms discard when dirty', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderEvents();

    fireEvent.click(screen.getByRole('button', { name: 'Add event' }));

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(
      within(breadcrumb).getByRole('link', { name: 'Events' }),
    ).toBeTruthy();
    expect(
      within(breadcrumb).getByText('New event').getAttribute('aria-current'),
    ).toBe('page');

    fireEvent.change(screen.getByLabelText(/Event title/i), {
      target: { value: 'Welcome Dinner' },
    });
    fireEvent.click(within(breadcrumb).getByRole('link', { name: 'Events' }));
    expect(confirmSpy).toHaveBeenCalled();
    expect(
      screen.getByRole('heading', { level: 1, name: 'New event' }),
    ).toBeTruthy();
    confirmSpy.mockRestore();
  });
});
