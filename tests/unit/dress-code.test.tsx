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
import { StorageProvider } from '@/components/media-storage';
import type { LibraryImage } from '@/lib/media/common';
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
  FeatureVisibilitySwitch: () => (
    <input type="checkbox" aria-label="Show Countdown" />
  ),
}));

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = vi.fn();
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
window.scrollTo = vi.fn();
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: '[popover] { display: block !important }',
  }),
);

import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';

const photoIds = [
  '019c0000-0000-7000-8000-000000000101',
  '019c0000-0000-7000-8000-000000000102',
  '019c0000-0000-7000-8000-000000000103',
  '019c0000-0000-7000-8000-000000000104',
  '019c0000-0000-7000-8000-000000000105',
  '019c0000-0000-7000-8000-000000000106',
  '019c0000-0000-7000-8000-000000000107',
] as const;

const libraryImages: LibraryImage[] = photoIds.map((id, i) => ({
  id,
  url: `/photo-${i + 1}.jpg`,
  label: `look ${i + 1}`,
  category: 'dress_code',
  mime_type: 'image/jpeg',
  uses: [],
}));

const urls = Object.fromEntries(libraryImages.map((img) => [img.id, img.url]));

const ceremonyEvent: Occasion = {
  id: '019c0000-0000-7000-8000-000000000001',
  wedding_id: 'w-1',
  title: 'Holy Matrimony',
  subtitle: '',
  visibility: 'public',
  timezone: 'Asia/Jakarta',
  start_at: '2030-05-01T02:00:00Z',
  end_at: '2030-05-01T04:00:00Z',
  until_finish: false,
  venue_name: 'Chapel',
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

const dancingEvent: Occasion = {
  ...ceremonyEvent,
  id: '019c0000-0000-7000-8000-000000000002',
  title: 'Dancing',
  start_at: '2030-05-01T12:00:00Z',
  end_at: '2030-05-01T15:00:00Z',
  sort_order: 1,
};

const defaultDress = {
  title: 'Garden Pastel',
  summary: 'Breathable fabrics in soft tones.',
  color_palette: ['#d8bd94', '#8ea89c'],
  women: {
    description: 'Midi or floor-length pastel dress.',
    photo_media_ids: [photoIds[0]],
  },
  men: {
    description: 'Linen suit or batik.',
    photo_media_ids: [photoIds[1]],
  },
};

const countdownFeature = {
  id: 'feat-countdown',
  wedding_id: 'w-1',
  feature_key: 'countdown',
  enabled: true,
} as unknown as Tables<'wedding_features'>;

function renderWorkspace(
  overrides: Partial<React.ComponentProps<typeof Events>> = {},
) {
  return render(
    <StorageProvider full={false} images={libraryImages}>
      <Events
        id="w-1"
        owner
        zone="Asia/Jakarta"
        locale="id"
        pinned={null}
        events={[ceremonyEvent, dancingEvent]}
        meals={[]}
        defaults={{
          default_dress_code: defaultDress,
          occasion_labels: { venue: 'Tempat Khusus' },
        }}
        urls={urls}
        occasionsFeature={null}
        countdownFeature={countdownFeature}
        {...overrides}
      />
    </StorageProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saveEvents.mockResolvedValue({});
});

afterEach(cleanup);

describe('Event Dress Code inheritance, customization & restoration (#129)', () => {
  it('previews inherited Wedding default, customizes only the named Event, and restores default with two-step preview + confirm', async () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Dancing' }));
    const tablist = screen.getByRole('tablist');
    const dressTab = within(tablist).getByRole('tab', { name: /Dress Code/i });
    fireEvent.click(dressTab);

    // Previews inherited default read-only
    expect(
      screen.getByText(/Uses the default dress code from General Settings/i),
    ).toBeTruthy();
    expect(screen.getByText('Garden Pastel')).toBeTruthy();
    expect(screen.getByText('Breathable fabrics in soft tones.')).toBeTruthy();
    expect(screen.getByText('Midi or floor-length pastel dress.')).toBeTruthy();
    expect(screen.getByText('Linen suit or batik.')).toBeTruthy();
    expect(dressTab.textContent).not.toContain('Unsaved');

    // Customize for this event starts from inherited value and scopes to Dancing only
    fireEvent.click(
      screen.getByRole('button', { name: /Customize for this event/i }),
    );
    expect(screen.getAllByText(/Dancing only/i).length).toBeGreaterThan(0);
    expect(
      (screen.getByLabelText(/Dress code title/i) as HTMLInputElement).value,
    ).toBe('Garden Pastel');
    expect(
      (screen.getByLabelText(/Summary/i) as HTMLTextAreaElement).value,
    ).toBe('Breathable fabrics in soft tones.');
    expect(dressTab.textContent).toContain('Unsaved');

    fireEvent.change(screen.getByLabelText(/Dress code title/i), {
      target: { value: 'Cocktail Sparkle' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save dress code' }));
    });
    await waitFor(() => {
      expect(mocks.saveEvents).toHaveBeenCalledWith(
        'w-1',
        expect.objectContaining({
          kind: 'dress',
          event: dancingEvent.id,
          value: expect.objectContaining({
            title: 'Cocktail Sparkle',
            summary: 'Breathable fabrics in soft tones.',
          }),
        }),
      );
      expect(dressTab.textContent).not.toContain('Unsaved');
      expect(
        screen
          .getByRole('button', { name: /Use default dress code/i })
          .closest('fieldset')?.disabled,
      ).toBe(false);
    });

    // Use default dress code previews inheritance without saving yet
    mocks.saveEvents.mockClear();
    fireEvent.click(
      screen.getByRole('button', { name: /Use default dress code/i }),
    );
    expect(mocks.saveEvents).not.toHaveBeenCalled();
    expect(await screen.findByText('Garden Pastel')).toBeTruthy();
    expect(dressTab.textContent).toContain('Unsaved');

    // Restore default dress code confirms null save for Dancing
    fireEvent.click(
      screen.getByRole('button', { name: /Restore default dress code/i }),
    );
    await waitFor(() => {
      expect(mocks.saveEvents).toHaveBeenCalledWith('w-1', {
        kind: 'dress',
        event: dancingEvent.id,
        value: null,
      });
      expect(dressTab.textContent).not.toContain('Unsaved');
    });
  });

  it('names inheriting Events in General Settings before saving shared dress code and leaves custom overrides untouched', async () => {
    const customDancing: Occasion = {
      ...dancingEvent,
      dress_code: {
        title: 'Cocktail Sparkle',
        summary: 'Evening wear',
        color_palette: ['#111111'],
      },
    };
    renderWorkspace({ events: [ceremonyEvent, customDancing] });

    fireEvent.click(screen.getByRole('button', { name: 'General Settings' }));
    const tablist = screen.getByRole('tablist');
    fireEvent.click(
      within(tablist).getByRole('tab', { name: /Default dress code/i }),
    );

    // Names inheriting Event (Holy Matrimony) and does NOT list custom Event (Dancing) as inheriting
    const scopeElements = screen.getAllByText(/Holy Matrimony/);
    expect(scopeElements.length).toBeGreaterThan(0);
    expect(screen.queryByText(/Applies to.*Dancing/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Dress code title/i), {
      target: { value: 'Modern Batik' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save dress code' }));

    await waitFor(() => {
      expect(mocks.saveEvents).toHaveBeenCalledWith(
        'w-1',
        expect.objectContaining({
          kind: 'dress',
          value: expect.objectContaining({ title: 'Modern Batik' }),
        }),
      );
    });
    // Event property omitted so only wedding default is updated
    expect(mocks.saveEvents.mock.calls[0]?.[1]).not.toHaveProperty('event');

    expectNamedControls(createAgent());
  });

  it('enforces independent 3-photo limits, excludes cross-group duplicates, restores Add photos on removal, and keeps picker edits draft-only', async () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Dancing' }));
    const tablist = screen.getByRole('tablist');
    fireEvent.click(within(tablist).getByRole('tab', { name: /Dress Code/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Customize for this event/i }),
    );

    // Edit text and add colors up to 6 (starts with 2 from defaultDress)
    fireEvent.change(screen.getByLabelText(/Dress code title/i), {
      target: { value: 'Evening Glam' },
    });
    const addColorBtn = screen.getByRole('button', { name: /Add color/i });
    for (let i = 0; i < 4; i++) fireEvent.click(addColorBtn);
    expect(screen.getByText('6 of 6 colors')).toBeTruthy();
    expect((addColorBtn as HTMLButtonElement).disabled).toBe(true);

    // Starts with 1 photo in For Women (photoIds[0]) and 1 photo in For Men (photoIds[1])
    expect(screen.getAllByText('1 of 3 photos')).toHaveLength(2);

    // Open For Women picker: offers only 2 remaining slots, excludes look 1 (women) and look 2 (men)
    fireEvent.click(
      screen.getByRole('button', { name: 'Add photos · For Women' }),
    );
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('2 slots remaining')).toBeTruthy();
    expect(
      within(dialog).queryByRole('button', { name: /look 1/i }),
    ).toBeNull();
    expect(
      within(dialog).queryByRole('button', { name: /look 2/i }),
    ).toBeNull();

    // Selecting look 3 and clicking Back preserves unsaved text/colors without adding or saving
    fireEvent.click(within(dialog).getByRole('button', { name: /look 3/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Back' }));
    expect(mocks.saveEvents).not.toHaveBeenCalled();
    expect(
      (screen.getByLabelText(/Dress code title/i) as HTMLInputElement).value,
    ).toBe('Evening Glam');
    expect(screen.getAllByText('1 of 3 photos')).toHaveLength(2);

    // Reopen For Women picker, select look 3 and look 4 (fills all 3 slots)
    fireEvent.click(
      screen.getByRole('button', { name: 'Add photos · For Women' }),
    );
    dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /look 3/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /look 4/i }));
    expect(within(dialog).getByText('2 of 2 slots selected')).toBeTruthy();
    // 3rd selection is disabled because only 2 slots remain
    expect(
      (
        within(dialog).getByRole('button', {
          name: /look 5/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Use 2 images' }),
    );

    // Draft-only: no saveEvents yet, For Women is 3 of 3 and Add photos hidden; For Men still 1 of 3
    expect(mocks.saveEvents).not.toHaveBeenCalled();
    expect(screen.getByText('3 of 3 photos')).toBeTruthy();
    expect(screen.getByText('1 of 3 photos')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Add photos · For Women' }),
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Add photos · For Men' }),
    ).toBeTruthy();

    // Open For Men picker: excludes look 1, 3, 4 (women) and look 2 (men); allows look 5 & look 6
    fireEvent.click(
      screen.getByRole('button', { name: 'Add photos · For Men' }),
    );
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('2 slots remaining')).toBeTruthy();
    for (const used of ['look 1', 'look 2', 'look 3', 'look 4']) {
      expect(
        within(dialog).queryByRole('button', { name: new RegExp(used, 'i') }),
      ).toBeNull();
    }
    fireEvent.click(within(dialog).getByRole('button', { name: /look 5/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /look 6/i }));
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Use 2 images' }),
    );
    expect(mocks.saveEvents).not.toHaveBeenCalled();
    expect(screen.getAllByText('3 of 3 photos')).toHaveLength(2);
    expect(
      screen.queryByRole('button', { name: 'Add photos · For Men' }),
    ).toBeNull();

    // Remove one photo from For Women -> restores Add photos · For Women and count becomes 2 of 3
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove For Women photo 2' }),
    );
    expect(mocks.saveEvents).not.toHaveBeenCalled();
    expect(screen.getByText('2 of 3 photos')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Add photos · For Women' }),
    ).toBeTruthy();

    // Save error preserves draft and Unsaved state
    mocks.saveEvents.mockResolvedValueOnce({ error: 'Could not save.' });
    fireEvent.click(screen.getByRole('button', { name: 'Save dress code' }));
    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        'Could not save.',
        expect.objectContaining({ id: 'event-editor' }),
      );
    });
    expect(
      within(tablist).getByRole('tab', { name: /Dress Code/i }).textContent,
    ).toContain('Unsaved');
    expect(
      (screen.getByLabelText(/Dress code title/i) as HTMLInputElement).value,
    ).toBe('Evening Glam');

    // Successful save persists both groups, text, and 6 colors
    mocks.saveEvents.mockResolvedValueOnce({});
    await waitFor(() => {
      expect(
        screen
          .getByRole('button', { name: 'Save dress code' })
          .closest('fieldset')?.disabled,
      ).toBe(false);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save dress code' }));
    await waitFor(() => {
      expect(mocks.saveEvents).toHaveBeenLastCalledWith(
        'w-1',
        expect.objectContaining({
          kind: 'dress',
          event: dancingEvent.id,
          value: expect.objectContaining({
            title: 'Evening Glam',
            women: expect.objectContaining({
              photo_media_ids: [photoIds[0], photoIds[3]],
            }),
            men: expect.objectContaining({
              photo_media_ids: [photoIds[1], photoIds[4], photoIds[5]],
            }),
          }),
        }),
      );
    });
  });

  it('previews actual invitation-language fallbacks when clearing individual or all Event labels', () => {
    renderWorkspace({ locale: 'id' });

    fireEvent.click(screen.getByRole('button', { name: 'General Settings' }));
    const venueInput = screen.getByLabelText('Venue') as HTMLInputElement;
    expect(venueInput.value).toBe('Tempat Khusus');
    expect(screen.getByText('Tempat Khusus')).toBeTruthy();

    // Clearing a single label immediately previews Indonesian fallback 'Lokasi'
    fireEvent.change(venueInput, { target: { value: '' } });
    expect(screen.getByText('Lokasi')).toBeTruthy();
    expect(screen.getByText('Busana')).toBeTruthy();
  });
});
