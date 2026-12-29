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
import { verifyAgentControls } from './agent-controls';
import type { Occasion } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/types';

const {
  mockSaveInfo,
  mockDeleteInfo,
  mockSaveTravel,
  mockDeleteTravel,
  mockSaveEvents,
  mockToastSuccess,
  mockToastError,
  mockToastDismiss,
} = vi.hoisted(() => ({
  mockSaveInfo: vi.fn(),
  mockDeleteInfo: vi.fn(),
  mockSaveTravel: vi.fn(),
  mockDeleteTravel: vi.fn(),
  mockSaveEvents: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastError: vi.fn(),
  mockToastDismiss: vi.fn(),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/section-actions',
  () => ({
    saveOccasionInformationItem: (...args: unknown[]) => mockSaveInfo(...args),
    deleteOccasionInformationItem: (...args: unknown[]) =>
      mockDeleteInfo(...args),
    saveOccasionTravelBlock: (...args: unknown[]) => mockSaveTravel(...args),
    deleteOccasionTravelBlock: (...args: unknown[]) =>
      mockDeleteTravel(...args),
  }),
);

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/actions',
  () => ({
    saveEvents: (...args: unknown[]) => mockSaveEvents(...args),
  }),
);

vi.mock('@/components/ui/toast', () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
    dismiss: (...args: unknown[]) => mockToastDismiss(...args),
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock('next/dynamic', async () => {
  const { LucideIconPicker } = await import('@/components/lucide-icon-picker');
  return {
    default: () => LucideIconPicker,
  };
});

import {
  GuestInformationSection,
  TravelSection,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/info-travel-sections';
import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
document.elementFromPoint = () => null;
document.elementsFromPoint = () => [];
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

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';
const OCCASION_ID = '00000000-0000-4000-8000-000000000002';
const ITEM_1 = '11111111-1111-4111-8111-111111111111';

function makeOccasion(overrides: Partial<Occasion> = {}): Occasion {
  return {
    id: OCCASION_ID,
    wedding_id: WEDDING_ID,
    title: 'Ceremony',
    subtitle: '',
    visibility: 'public',
    start_at: '2030-05-01T10:00:00Z',
    end_at: null,
    until_finish: false,
    timezone: 'Asia/Jakarta',
    venue_name: 'Garden Hall',
    venue_address: '123 Sunset Lane',
    venue_lat: null,
    venue_lng: null,
    google_maps_url: null,
    sort_order: 0,
    rundown_items: [],
    information_items: [],
    travel_blocks: [],
    dress_code: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

beforeEach(() => {
  mockSaveInfo.mockReset();
  mockDeleteInfo.mockReset();
  mockSaveTravel.mockReset();
  mockDeleteTravel.mockReset();
  mockSaveEvents.mockReset();
  mockToastSuccess.mockReset();
  mockToastError.mockReset();
  mockToastDismiss.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Guest Information & Travel sections (#126)', () => {
  it('explains where Guest Information appears, lets user search/select/clear icons, and saves a single entry', async () => {
    const savedItem = {
      id: ITEM_1,
      title: 'Venue Access',
      body: 'Use the north lift.',
      icon: 'Info',
    };
    mockSaveInfo.mockResolvedValueOnce({ ok: true, items: [savedItem] });

    render(
      <GuestInformationSection weddingId={WEDDING_ID} event={makeOccasion()} />,
    );

    expect(
      screen.getByText(/Information shown on the invitation for Ceremony/i),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Add guest information' }),
    );

    fireEvent.change(screen.getByLabelText(/^Title/), {
      target: { value: 'Venue Access' },
    });
    fireEvent.change(screen.getByLabelText(/^Body/), {
      target: { value: 'Use the north lift.' },
    });

    const search = screen.getByLabelText('Lucide icon');
    fireEvent.change(search, { target: { value: 'info' } });
    fireEvent.click(screen.getByRole('button', { name: 'Info' }));
    expect(screen.getByRole('button', { name: 'Clear Info' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Clear Info' }));
    expect(screen.queryByRole('button', { name: 'Clear Info' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Info' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(mockSaveInfo).toHaveBeenCalledOnce());
    expect(mockSaveInfo).toHaveBeenCalledWith(
      WEDDING_ID,
      OCCASION_ID,
      expect.objectContaining({
        title: 'Venue Access',
        body: 'Use the north lift.',
        icon: 'Info',
      }),
      null,
    );

    await waitFor(() => expect(screen.getByText('Venue Access')).toBeTruthy());
    expect(document.querySelector('[data-lucide-icon="Info"]')).not.toBeNull();
  });

  it('preserves form input on stale-write conflict and confirms discard or delete', async () => {
    const existing = {
      id: ITEM_1,
      title: 'Access',
      body: 'North lift',
      icon: 'Info',
    };
    const latest = {
      id: ITEM_1,
      title: 'Access Updated Elsewhere',
      body: 'South lift',
      icon: 'MapPin',
    };
    mockSaveInfo.mockResolvedValueOnce({
      ok: false,
      code: 'conflict',
      message: 'This entry was updated elsewhere. Your draft is still here.',
      items: [latest],
      latest,
    });
    mockDeleteInfo.mockResolvedValueOnce({ ok: true, items: [] });
    const confirmSpy = vi.spyOn(window, 'confirm');

    render(
      <GuestInformationSection
        weddingId={WEDDING_ID}
        event={makeOccasion({ information_items: [existing] })}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit Access' }));
    fireEvent.change(screen.getByLabelText(/^Title/), {
      target: { value: 'My Unsaved Draft' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(
        screen.getByText(
          'This entry was updated elsewhere. Your draft is still here.',
        ),
      ).toBeTruthy(),
    );
    expect((screen.getByLabelText(/^Title/) as HTMLInputElement).value).toBe(
      'My Unsaved Draft',
    );

    confirmSpy.mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirmSpy).toHaveBeenCalledWith('Discard your changes?');
    expect((screen.getByLabelText(/^Title/) as HTMLInputElement).value).toBe(
      'My Unsaved Draft',
    );

    confirmSpy.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Remove item' }));
    await waitFor(() => expect(mockDeleteInfo).toHaveBeenCalledOnce());
  });

  it('authors a Travel entry with category, title, description, optional link, and Lucide icon', async () => {
    const saved = {
      id: ITEM_1,
      category: 'Parking',
      title: 'Valet',
      description: 'Free valet at gate',
      link_url: 'https://example.org/valet',
      link_label: 'Directions',
      icon: 'Car',
    };
    mockSaveTravel.mockResolvedValueOnce({ ok: true, items: [saved] });

    render(<TravelSection weddingId={WEDDING_ID} event={makeOccasion()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add travel tip' }));
    fireEvent.change(screen.getByLabelText(/^Category/), {
      target: { value: 'Parking' },
    });
    fireEvent.change(screen.getByLabelText(/^Title/), {
      target: { value: 'Valet' },
    });
    fireEvent.change(screen.getByLabelText(/^Description/), {
      target: { value: 'Free valet at gate' },
    });
    fireEvent.change(screen.getByLabelText('Link'), {
      target: { value: 'https://example.org/valet' },
    });
    fireEvent.change(screen.getByLabelText('Link label'), {
      target: { value: 'Directions' },
    });
    fireEvent.change(screen.getByLabelText('Lucide icon'), {
      target: { value: 'car' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Car' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(mockSaveTravel).toHaveBeenCalledOnce());
    expect(mockSaveTravel).toHaveBeenCalledWith(
      WEDDING_ID,
      OCCASION_ID,
      expect.objectContaining({
        category: 'Parking',
        title: 'Valet',
        description: 'Free valet at gate',
        link_url: 'https://example.org/valet',
        link_label: 'Directions',
        icon: 'Car',
      }),
      null,
    );
    await waitFor(() => expect(screen.getByText('Valet')).toBeTruthy());
    expect(document.querySelector('[data-lucide-icon="Car"]')).not.toBeNull();
  });

  it('saves Guest Information without clobbering unsaved Details & Venue draft', async () => {
    mockSaveInfo.mockResolvedValueOnce({
      ok: true,
      items: [{ id: ITEM_1, title: 'Parking', body: 'North lot' }],
    });

    render(
      <Events
        id={WEDDING_ID}
        events={[makeOccasion()]}
        meals={[]}
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit Ceremony' }));
    fireEvent.change(screen.getByLabelText(/^Event title/), {
      target: { value: 'Ceremony Unsaved Draft' },
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Guest Information' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Add guest information' }),
    );
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Title/), {
      target: { value: 'Parking' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Body/), {
      target: { value: 'North lot' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Save changes' }),
    );

    await waitFor(() => expect(mockSaveInfo).toHaveBeenCalledOnce());
    expect(mockSaveEvents).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('tab', { name: /Details & Venue/ }));
    expect(
      (screen.getByLabelText(/^Event title/) as HTMLInputElement).value,
    ).toBe('Ceremony Unsaved Draft');
  });

  it('supports ui-sdk agent controls for adding a Guest Information entry with an icon', async () => {
    mockSaveInfo.mockResolvedValueOnce({
      ok: true,
      items: [
        { id: ITEM_1, title: 'Shuttles', body: 'Every 15m', icon: 'Bus' },
      ],
    });

    render(
      <GuestInformationSection weddingId={WEDDING_ID} event={makeOccasion()} />,
    );

    const agent = createAgent();
    await verifyAgentControls(agent, [['Add guest information']]);
    const titleStep = await agent.act({
      steps: [{ ref: 'Title', action: 'setValue', args: ['Shuttles'] }],
    });
    expect(titleStep.ok, titleStep.error?.message).toBe(true);
    fireEvent.change(screen.getByLabelText(/^Body/), {
      target: { value: 'Every 15m' },
    });
    await verifyAgentControls(agent, [['Lucide icon', 'bus front']]);
    await verifyAgentControls(agent, [['Bus Front'], ['Save changes']]);

    await waitFor(() => expect(mockSaveInfo).toHaveBeenCalledOnce());
  });
});
