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
import type { RundownItem } from '@/lib/events/schema';

const mocks = vi.hoisted(() => ({
  saveRundownItem: vi.fn(),
  deleteRundownItem: vi.fn(),
  reorderRundownItems: vi.fn(),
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
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/rundown-actions',
  () => ({
    saveRundownItem: (...args: unknown[]) => mocks.saveRundownItem(...args),
    deleteRundownItem: (...args: unknown[]) => mocks.deleteRundownItem(...args),
    reorderRundownItems: (...args: unknown[]) =>
      mocks.reorderRundownItems(...args),
  }),
);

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
  FeatureVisibilitySwitch: () => <div />,
}));

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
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

import { Rundown } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/rundown';
import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';
const OCCASION_ID = '019c0000-0000-7000-8000-000000000001';
const R1: RundownItem = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Doors Open',
  start_time: '17:00',
  end_time: '17:30',
  description: 'Welcome drinks in the garden',
};
const R2: RundownItem = {
  id: '22222222-2222-4222-8222-222222222222',
  title: 'Dinner Service',
  start_time: '18:00',
  description: 'Three courses',
};
const R3: RundownItem = {
  id: '33333333-3333-4333-8333-333333333333',
  title: 'First Dance',
  start_time: '20:00',
};

function makeEvent(rundown_items: unknown = [R1, R2, R3]): Occasion {
  return {
    id: OCCASION_ID,
    wedding_id: WEDDING_ID,
    title: 'Reception',
    subtitle: 'Evening celebration',
    visibility: 'public',
    timezone: 'Asia/Jakarta',
    start_at: '2030-05-01T10:00:00Z',
    end_at: '2030-05-01T15:00:00Z',
    until_finish: false,
    venue_name: 'Grand Ballroom',
    venue_address: 'Jl. Merdeka 1',
    venue_lat: null,
    venue_lng: null,
    google_maps_url: '',
    rundown_items: rundown_items as Occasion['rundown_items'],
    information_items: [],
    travel_blocks: [],
    dress_code: null,
    sort_order: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

function rowTitles() {
  const list = screen.getByRole('list', { name: 'Rundown' });
  return within(list)
    .getAllByRole('listitem')
    .map((item) =>
      within(item)
        .getByRole('button', { name: /^Reorder / })
        .getAttribute('aria-label')!
        .replace(/^Reorder /, ''),
    );
}

beforeEach(() => {
  mocks.saveRundownItem.mockReset();
  mocks.deleteRundownItem.mockReset();
  mocks.reorderRundownItems.mockReset();
  mocks.saveEvents.mockReset();
  mocks.toastSuccess.mockReset();
  mocks.toastError.mockReset();
  mocks.toastDismiss.mockReset();
});

afterEach(cleanup);

describe('Rundown authoring and Compact reorder (#125)', () => {
  it('renders compact rows with time range, title, description, named controls and agent names', () => {
    render(<Rundown weddingId={WEDDING_ID} event={makeEvent()} />);

    expect(rowTitles()).toEqual([
      'Doors Open',
      'Dinner Service',
      'First Dance',
    ]);
    expect(screen.getByText('17:00 – 17:30')).toBeTruthy();
    expect(screen.getByText('18:00')).toBeTruthy();
    expect(screen.getByText('Welcome drinks in the garden')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save rundown' })).toBeNull();

    const agent = createAgent();
    const names = expectNamedControls(agent);
    expect(names).toContain('Add rundown item');
    expect(names).toContain('Reorder Doors Open');
    expect(names).toContain('Move Doors Open up');
    expect(names).toContain('Move Doors Open down');
    expect(names).toContain('Edit Doors Open');
  });

  it('validates required title and start time, saves a single item, and restores focus', async () => {
    const created: RundownItem = {
      id: '44444444-4444-4444-8444-444444444444',
      title: 'Cake Cutting',
      start_time: '21:00',
      end_time: '21:30',
      description: 'Main stage',
    };
    mocks.saveRundownItem.mockResolvedValueOnce({
      ok: true,
      items: [R1, R2, R3, created],
    });

    render(<Rundown weddingId={WEDDING_ID} event={makeEvent()} />);

    const addButton = screen.getByRole('button', { name: 'Add rundown item' });
    addButton.focus();
    fireEvent.click(addButton);

    const dialog = screen.getByRole('dialog');
    fireEvent.submit(dialog.querySelector('form')!);
    expect(mocks.saveRundownItem).not.toHaveBeenCalled();
    expect(screen.getByText('Title is required.')).toBeTruthy();
    expect(screen.getByText('Start time is required.')).toBeTruthy();

    fireEvent.change(within(dialog).getByLabelText(/^Title/), {
      target: { value: 'Cake Cutting' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Start time/), {
      target: { value: '21:00' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^End time/), {
      target: { value: '21:30' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Description/), {
      target: { value: 'Main stage' },
    });

    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Save changes' }),
      );
    });

    expect(mocks.saveRundownItem).toHaveBeenCalledWith(
      WEDDING_ID,
      OCCASION_ID,
      expect.objectContaining({
        title: 'Cake Cutting',
        start_time: '21:00',
        end_time: '21:30',
        description: 'Main stage',
      }),
      null,
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(rowTitles()).toContain('Cake Cutting');
    expect(document.activeElement).toBe(addButton);
  });

  it('retains conflicting draft on stale write and supports Overwrite, Discard confirm, and Remove confirm', async () => {
    const latest: RundownItem = {
      ...R1,
      title: 'Doors Open (Updated Elsewhere)',
    };
    mocks.saveRundownItem
      .mockResolvedValueOnce({
        ok: false,
        code: 'conflict',
        message:
          'This activity was updated elsewhere. Your draft is still here.',
        items: [latest, R2, R3],
        latest,
      })
      .mockResolvedValueOnce({
        ok: true,
        items: [{ ...R1, title: 'My Doors Open' }, R2, R3],
      });
    mocks.deleteRundownItem.mockResolvedValueOnce({
      ok: true,
      items: [R2, R3],
    });

    render(<Rundown weddingId={WEDDING_ID} event={makeEvent()} />);

    const editBtn = screen.getByRole('button', { name: 'Edit Doors Open' });
    editBtn.focus();
    fireEvent.click(editBtn);

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Title/), {
      target: { value: 'My Doors Open' },
    });

    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Save changes' }),
      );
    });

    expect(screen.getByText('Activity updated elsewhere')).toBeTruthy();
    expect(
      (within(dialog).getByLabelText(/^Title/) as HTMLInputElement).value,
    ).toBe('My Doors Open');

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Overwrite with my changes' }),
      );
    });

    expect(mocks.saveRundownItem).toHaveBeenLastCalledWith(
      WEDDING_ID,
      OCCASION_ID,
      expect.objectContaining({ id: R1.id, title: 'My Doors Open' }),
      latest,
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    // Reopen and remove with confirmation
    fireEvent.click(screen.getByRole('button', { name: 'Edit My Doors Open' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove item' }));
    expect(
      screen.getByRole('heading', { name: /Remove My Doors Open\?/ }),
    ).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Confirm remove' }));
    });

    expect(mocks.deleteRundownItem).toHaveBeenCalledWith(
      WEDDING_ID,
      OCCASION_ID,
      R1.id,
      expect.objectContaining({ id: R1.id, title: 'My Doors Open' }),
    );
    expect(rowTitles()).toEqual(['Dinner Service', 'First Dance']);
  });

  it('supports keyboard Compact reorder, Escape cancel, serialized moves, Undo, and rollback on failure', async () => {
    mocks.reorderRundownItems
      .mockResolvedValueOnce({ ok: true, items: [R2, R3, R1] })
      .mockResolvedValueOnce({ ok: true, items: [R1, R2, R3] })
      .mockResolvedValueOnce({
        ok: false,
        code: 'error',
        message: 'Unable to save order right now.',
      });

    render(<Rundown weddingId={WEDDING_ID} event={makeEvent()} />);

    const handle = screen.getByRole('button', { name: 'Reorder Doors Open' });
    handle.focus();

    // Escape cancels with no write
    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    fireEvent.keyDown(handle, { key: 'Escape' });
    expect(rowTitles()).toEqual([
      'Doors Open',
      'Dinner Service',
      'First Dance',
    ]);
    expect(mocks.reorderRundownItems).not.toHaveBeenCalled();

    // Move Doors Open down two positions to Position 3 of 3
    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });

    const list = screen.getByRole('list', { name: 'Rundown' });
    const moving = within(list)
      .getAllByRole('listitem')
      .find((item) => item.hasAttribute('data-moving'));
    expect(moving?.getAttribute('data-landing')).toBe('Position 3 of 3');

    await act(async () => {
      fireEvent.keyDown(handle, { key: 'Enter' });
    });

    expect(rowTitles()).toEqual([
      'Dinner Service',
      'First Dance',
      'Doors Open',
    ]);
    expect(mocks.reorderRundownItems).toHaveBeenCalledWith(
      WEDDING_ID,
      OCCASION_ID,
      [R2.id, R3.id, R1.id],
    );
    expect(screen.getByRole('status').textContent).toBe('Order saved');

    // Undo restores previous order
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    });
    expect(rowTitles()).toEqual([
      'Doors Open',
      'Dinner Service',
      'First Dance',
    ]);
    expect(screen.getByRole('status').textContent).toBe('Move undone');

    // Failure rolls back to last-saved order
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Move Doors Open down' }),
      );
    });
    expect(rowTitles()).toEqual([
      'Doors Open',
      'Dinner Service',
      'First Dance',
    ]);
    expect(screen.getByRole('status').textContent).toBe(
      'Save failed. Last saved order restored.',
    );
  });

  it('preserves unsaved Details & Venue subtitle draft while adding and reordering Rundown items', async () => {
    const added: RundownItem = {
      id: '55555555-5555-4555-8555-555555555555',
      title: 'Toast',
      start_time: '19:00',
    };
    mocks.saveRundownItem.mockResolvedValueOnce({
      ok: true,
      items: [R1, R2, added],
    });
    mocks.reorderRundownItems.mockResolvedValueOnce({
      ok: true,
      items: [R2, R1, added],
    });

    render(
      <Events
        id={WEDDING_ID}
        owner
        events={[makeEvent([R1, R2])]}
        meals={[]}
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit Reception' }));
    const subtitleInput = screen.getByLabelText('Subtitle') as HTMLInputElement;
    fireEvent.change(subtitleInput, {
      target: { value: 'Unsaved subtitle draft' },
    });

    // Switch to Rundown, add and reorder
    fireEvent.click(screen.getByRole('tab', { name: 'Rundown' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add rundown item' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Title/), {
      target: { value: 'Toast' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Start time/), {
      target: { value: '19:00' },
    });
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Save changes' }),
      );
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Move Doors Open down' }),
      );
    });

    expect(mocks.saveEvents).not.toHaveBeenCalled();

    // Return to Details & Venue and verify subtitle draft survives
    fireEvent.click(screen.getByRole('tab', { name: /Details & Venue/ }));
    expect((screen.getByLabelText('Subtitle') as HTMLInputElement).value).toBe(
      'Unsaved subtitle draft',
    );
  });

  it('confirms before discarding dirty sheet changes and restores focus on discard', async () => {
    render(<Rundown weddingId={WEDDING_ID} event={makeEvent([R1])} />);

    const editBtn = screen.getByRole('button', { name: 'Edit Doors Open' });
    editBtn.focus();
    fireEvent.click(editBtn);

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Title/), {
      target: { value: 'Unsaved change' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(
      screen.getByRole('heading', { name: 'Discard unsaved changes?' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(
      (within(dialog).getByLabelText(/^Title/) as HTMLInputElement).value,
    ).toBe('Unsaved change');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(document.activeElement).toBe(editBtn);
  });
});
