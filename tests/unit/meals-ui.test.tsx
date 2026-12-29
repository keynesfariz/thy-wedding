// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import type { Tables } from '@/lib/supabase/database.types';
import { expectNamedControls } from './agent-controls';

const { mockSaveEvents } = vi.hoisted(() => ({
  mockSaveEvents: vi.fn(),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/actions',
  () => ({
    saveEvents: (...args: unknown[]) => mockSaveEvents(...args),
  }),
);
vi.mock('@/lib/content/actions', () => ({
  saveContent: vi.fn().mockResolvedValue(null),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

import { Events } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/events';

const WEDDING_ID = '00000000-0000-4000-8000-000000000101';
const EVENT_ID = '00000000-0000-4000-8000-000000000201';
const BEEF_ID = '00000000-0000-4000-8000-000000000301';
const SALMON_ID = '00000000-0000-4000-8000-000000000302';

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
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

function makeEvent(): Tables<'occasions'> {
  return {
    id: EVENT_ID,
    wedding_id: WEDDING_ID,
    title: 'Reception Dinner',
    subtitle: '',
    start_at: '2030-05-01T12:00:00Z',
    end_at: null,
    until_finish: false,
    timezone: 'Asia/Jakarta',
    venue_name: 'Grand Ballroom',
    venue_address: 'Jakarta',
    google_maps_url: null,
    venue_lat: null,
    venue_lng: null,
    visibility: 'public',
    sort_order: 0,
    rundown_items: [],
    information_items: [],
    dress_code: null,
    travel_blocks: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

function makeMeals(): Tables<'occasion_meal_options'>[] {
  return [
    {
      id: BEEF_ID,
      wedding_id: WEDDING_ID,
      occasion_id: EVENT_ID,
      label: 'Beef Rendang',
      description: 'Slow-cooked spiced beef',
      sort_order: 0,
      is_active: true,
    },
    {
      id: SALMON_ID,
      wedding_id: WEDDING_ID,
      occasion_id: EVENT_ID,
      label: 'Grilled Salmon',
      description: null,
      sort_order: 1,
      is_active: false,
    },
  ];
}

function openMealOptionsTab(mealCounts: Record<string, number> = {}) {
  render(
    <Events
      id={WEDDING_ID}
      owner
      zone="Asia/Jakarta"
      locale="en"
      pinned={null}
      events={[makeEvent()]}
      meals={makeMeals()}
      mealCounts={mealCounts}
      defaults={{ default_dress_code: null, occasion_labels: {} }}
      urls={{}}
    />,
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Edit Reception Dinner' }),
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Meal Options' }));
}

function mealListNames() {
  const list = screen.getByRole('list', { name: 'Meal options' });
  return within(list)
    .getAllByRole('listitem')
    .map((item) => {
      const handle = within(item).getByRole('button', { name: /^Reorder / });
      return handle.getAttribute('aria-label')!.replace(/^Reorder /, '');
    });
}

beforeEach(() => {
  mockSaveEvents.mockReset();
  mockSaveEvents.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Meal Options authoring & Compact reorder (#128)', () => {
  it('shows availability and selection counts on compact rows without instant row toggles, and applies availability on sheet save', async () => {
    openMealOptionsTab({ [BEEF_ID]: 3, [SALMON_ID]: 0 });

    const list = screen.getByRole('list', { name: 'Meal options' });
    expect(within(list).queryByRole('switch')).toBeNull();
    expect(within(list).queryByRole('checkbox')).toBeNull();
    expect(within(list).getByText('Available')).toBeTruthy();
    expect(within(list).getByText('3 selected')).toBeTruthy();
    expect(within(list).getByText('Unavailable')).toBeTruthy();
    expect(within(list).getByText('0 selected')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Beef Rendang' }));
    const availabilitySwitch = screen.getByRole('switch', {
      name: /Available to guests/i,
    });
    expect(availabilitySwitch.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(availabilitySwitch);
    expect(availabilitySwitch.getAttribute('aria-checked')).toBe('false');
    expect(mockSaveEvents).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    });

    expect(mockSaveEvents).toHaveBeenCalledTimes(1);
    expect(mockSaveEvents).toHaveBeenCalledWith(WEDDING_ID, {
      kind: 'meal',
      event: EVENT_ID,
      option: BEEF_ID,
      value: {
        label: 'Beef Rendang',
        description: 'Slow-cooked spiced beef',
        is_active: false,
      },
      expected: {
        label: 'Beef Rendang',
        description: 'Slow-cooked spiced beef',
        is_active: true,
      },
    });
  });

  it('preserves draft in the sheet on save error and prevents duplicate submissions while saving', async () => {
    const pending = Promise.withResolvers<{ error?: string }>();
    mockSaveEvents.mockReturnValueOnce(pending.promise);

    openMealOptionsTab({ [BEEF_ID]: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Beef Rendang' }));

    const labelInput = screen.getByLabelText(/^Label/) as HTMLInputElement;
    fireEvent.change(labelInput, { target: { value: 'Spiced Beef Rendang' } });

    const saveBtn = screen.getByRole('button', { name: 'Save changes' });
    fireEvent.click(saveBtn);
    fireEvent.click(saveBtn);

    expect(mockSaveEvents).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve({
        error: 'This meal option changed elsewhere. Refresh and try again.',
      });
      await pending.promise;
    });

    expect(screen.getByRole('alert').textContent).toMatch(/changed elsewhere/i);
    expect((screen.getByLabelText(/^Label/) as HTMLInputElement).value).toBe(
      'Spiced Beef Rendang',
    );
  });

  it('warns with guest selection count before removing a meal and allows cancellation', async () => {
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);

    openMealOptionsTab({ [BEEF_ID]: 4 });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Beef Rendang' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remove meal option' }));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(confirmSpy.mock.calls[0]?.[0]).toMatch(/4 guest selections/i);
    expect(mockSaveEvents).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Remove meal option' }),
      );
    });

    expect(mockSaveEvents).toHaveBeenCalledWith(WEDDING_ID, {
      kind: 'removeMeal',
      event: EVENT_ID,
      option: BEEF_ID,
      expected: {
        label: 'Beef Rendang',
        description: 'Slow-cooked spiced beef',
        is_active: true,
      },
    });
  });

  it('reorders meals with Compact controls, supports Undo and rollback, and preserves unrelated Event drafts', async () => {
    render(
      <Events
        id={WEDDING_ID}
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        events={[makeEvent()]}
        meals={makeMeals()}
        mealCounts={{ [BEEF_ID]: 2 }}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Reception Dinner' }),
    );

    const titleInput = screen.getByLabelText(
      /^Event title/,
    ) as HTMLInputElement;
    fireEvent.change(titleInput, {
      target: { value: 'Reception Dinner (Draft)' },
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Meal Options' }));
    expect(mealListNames()).toEqual(['Beef Rendang', 'Grilled Salmon']);

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Move Beef Rendang down' }),
      );
    });

    expect(mealListNames()).toEqual(['Grilled Salmon', 'Beef Rendang']);
    expect(mockSaveEvents).toHaveBeenCalledWith(WEDDING_ID, {
      kind: 'order',
      event: EVENT_ID,
      ids: [SALMON_ID, BEEF_ID],
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Undo order' }));
    });

    expect(mealListNames()).toEqual(['Beef Rendang', 'Grilled Salmon']);
    expect(mockSaveEvents).toHaveBeenLastCalledWith(WEDDING_ID, {
      kind: 'order',
      event: EVENT_ID,
      ids: [BEEF_ID, SALMON_ID],
    });

    mockSaveEvents.mockResolvedValueOnce({ error: 'List changed' });
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Move Beef Rendang down' }),
      );
    });
    expect(mealListNames()).toEqual(['Beef Rendang', 'Grilled Salmon']);
    expect(screen.getByText(/Last saved order restored/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Details & Venue/i }));
    expect(
      (screen.getByLabelText(/^Event title/) as HTMLInputElement).value,
    ).toBe('Reception Dinner (Draft)');
  });

  it('names all visible Meal Options controls for agents', () => {
    openMealOptionsTab({ [BEEF_ID]: 2 });
    const agent = createAgent();
    const names = expectNamedControls(agent);
    expect(names).toContain('Add meal option');
    expect(names).toContain('Reorder Beef Rendang');
    expect(names).toContain('Move Beef Rendang up');
    expect(names).toContain('Move Beef Rendang down');
    expect(names).toContain('Edit Beef Rendang');
  });

  it('shows an inline validation error when submitting a whitespace-only meal label', async () => {
    openMealOptionsTab();
    fireEvent.click(screen.getByRole('button', { name: 'Add meal option' }));

    const labelInput = screen.getByLabelText(/^Label/) as HTMLInputElement;
    fireEvent.change(labelInput, { target: { value: '   ' } });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    });

    expect(mockSaveEvents).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('alert').textContent).toMatch(
      /label is required/i,
    );
  });

  it('clears stale Undo order history when meal IDs change and restores focus to Add meal option after delete', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const initialMeals = makeMeals();
    const { rerender } = render(
      <Events
        id={WEDDING_ID}
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        events={[makeEvent()]}
        meals={initialMeals}
        mealCounts={{ [BEEF_ID]: 0, [SALMON_ID]: 0 }}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Reception Dinner' }),
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Meal Options' }));

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Move Beef Rendang down' }),
      );
    });
    expect(screen.getByRole('button', { name: 'Undo order' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Beef Rendang' }));
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Remove meal option' }),
      );
    });

    rerender(
      <Events
        id={WEDDING_ID}
        owner
        zone="Asia/Jakarta"
        locale="en"
        pinned={null}
        events={[makeEvent()]}
        meals={[initialMeals[1]]}
        mealCounts={{ [SALMON_ID]: 0 }}
        defaults={{ default_dress_code: null, occasion_labels: {} }}
        urls={{}}
      />,
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByRole('button', { name: 'Undo order' })).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Add meal option' }),
    );
  });
});
