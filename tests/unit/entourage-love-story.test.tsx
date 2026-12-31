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
import { expectNamedControls } from './agent-controls';
import { StorageProvider } from '@/components/media-upload';
import type { LibraryImage } from '@/lib/media/common';

const {
  mockSaveEntourage,
  mockDeleteEntourage,
  mockReorderEntourage,
  mockSaveLoveStory,
  mockDeleteLoveStory,
  mockReorderLoveStory,
  mockRefresh,
} = vi.hoisted(() => ({
  mockSaveEntourage: vi.fn(),
  mockDeleteEntourage: vi.fn(),
  mockReorderEntourage: vi.fn(),
  mockSaveLoveStory: vi.fn(),
  mockDeleteLoveStory: vi.fn(),
  mockReorderLoveStory: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('@/lib/content/collection-actions', () => ({
  saveEntourageItem: (...args: unknown[]) => mockSaveEntourage(...args),
  deleteEntourageItem: (...args: unknown[]) => mockDeleteEntourage(...args),
  reorderEntourageItems: (...args: unknown[]) => mockReorderEntourage(...args),
  saveLoveStoryItem: (...args: unknown[]) => mockSaveLoveStory(...args),
  deleteLoveStoryItem: (...args: unknown[]) => mockDeleteLoveStory(...args),
  reorderLoveStoryItems: (...args: unknown[]) => mockReorderLoveStory(...args),
}));

vi.mock('@/lib/content/actions', () => ({ saveContent: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

import { EntourageSection } from '@/components/content/entourage';
import { LoveStorySection } from '@/components/content/love-story';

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
const MEMBER_1_ID = '11111111-1111-4111-8111-111111111111';
const MEMBER_2_ID = '22222222-2222-4222-8222-222222222222';
const STORY_1_ID = '33333333-3333-4333-8333-333333333333';
const PHOTO_1: LibraryImage = {
  id: '44444444-4444-4444-8444-444444444444',
  url: '/alex.png',
  label: 'Alex portrait',
  category: 'entourage',
  mime_type: 'image/png',
  uses: [],
};
const PHOTO_2: LibraryImage = {
  id: '55555555-5555-4555-8555-555555555555',
  url: '/cafe.png',
  label: 'Cafe photo',
  category: 'love_story',
  mime_type: 'image/png',
  uses: [],
};

const media = {
  weddingId: WEDDING_ID,
  urls: {
    [PHOTO_1.id]: PHOTO_1.url,
    [PHOTO_2.id]: PHOTO_2.url,
  },
};

beforeEach(() => {
  mockSaveEntourage.mockReset();
  mockDeleteEntourage.mockReset();
  mockReorderEntourage.mockReset();
  mockSaveLoveStory.mockReset();
  mockDeleteLoveStory.mockReset();
  mockReorderLoveStory.mockReset();
  mockRefresh.mockReset();
});

afterEach(cleanup);

describe('Entourage and Love Story sheet and picker (#119)', () => {
  it('renders compact summary rows without a list-level save button', () => {
    render(
      <StorageProvider full={false} images={[PHOTO_1]}>
        <EntourageSection
          media={media}
          entourage={[
            {
              id: MEMBER_1_ID,
              name: 'Alex Rivera',
              role: 'Best Man',
              photo_media_id: PHOTO_1.id,
            },
            {
              id: MEMBER_2_ID,
              name: 'Jordan Lee',
              role: 'Maid of Honor',
              photo_media_id: null,
            },
          ]}
        />
      </StorageProvider>,
    );

    const strip = screen.getByRole('list', { name: 'Display order' });
    expect(
      within(strip)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Open Alex Rivera, position 1', 'Open Jordan Lee, position 2']);
    expect(
      screen.getByRole('button', { name: 'Reorder Alex Rivera' }),
    ).toBeTruthy();
    expect(screen.getByText('Alex Rivera')).toBeTruthy();
    expect(screen.getByText('Best Man')).toBeTruthy();
    expect(screen.getByText('Jordan Lee')).toBeTruthy();
    expect(screen.getByText('Maid of Honor')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Edit Alex Rivera' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Remove Alex Rivera' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Save Entourage/i }),
    ).toBeNull();
  });

  it('cancels portrait replacement without losing the draft or focus', async () => {
    render(
      <StorageProvider full={false} images={[PHOTO_1, PHOTO_2]}>
        <EntourageSection
          media={media}
          entourage={[
            {
              id: MEMBER_1_ID,
              name: 'Alex Rivera',
              role: 'Best Man',
              photo_media_id: PHOTO_1.id,
            },
          ]}
        />
      </StorageProvider>,
    );

    const editBtn = screen.getByRole('button', { name: 'Edit Alex Rivera' });
    editBtn.focus();
    fireEvent.click(editBtn);

    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByText('Edit member')).toBeTruthy();

    const nameInput = within(sheet).getByLabelText(/Name/) as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Alex Updated' } });

    const replaceBtn = within(sheet).getByRole('button', {
      name: 'Replace member photo',
    });
    replaceBtn.focus();
    fireEvent.click(replaceBtn);

    const picker = screen.getByRole('dialog', { name: 'Select member photo' });
    expect(
      within(picker).getByRole('tab', { name: /Saved Images/i }),
    ).toBeTruthy();
    fireEvent.click(
      within(picker).getByRole('button', { name: /Cafe photo/i }),
    );
    fireEvent.click(within(picker).getByRole('button', { name: 'Cancel' }));
    expect(
      within(sheet)
        .getByRole('img', { name: 'member photo' })
        .getAttribute('src'),
    ).toBe(PHOTO_1.url);
    expect(mockSaveEntourage).not.toHaveBeenCalled();
    expect(within(sheet).getByText('Edit member')).toBeTruthy();
    expect(
      (within(sheet).getByLabelText(/Name/) as HTMLInputElement).value,
    ).toBe('Alex Updated');
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        within(sheet).getByRole('button', { name: 'Replace member photo' }),
      );
    });
  });

  it('validates required fields, explains the marker once, focuses first invalid field, and prevents duplicate submit', async () => {
    const pending =
      Promise.withResolvers<Awaited<ReturnType<typeof mockSaveEntourage>>>();
    mockSaveEntourage.mockReturnValueOnce(pending.promise);

    render(
      <StorageProvider full={false} images={[PHOTO_1]}>
        <EntourageSection media={media} entourage={[]} />
      </StorageProvider>,
    );

    const addBtn = screen.getByRole('button', { name: 'Add member' });
    addBtn.focus();
    fireEvent.click(addBtn);

    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getAllByText(/Fields marked with/i)).toHaveLength(1);

    // Submit empty form -> focuses Name field with inline error
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Save changes' }),
    );
    const nameInput = within(sheet).getByLabelText(/Name/) as HTMLInputElement;
    expect(nameInput.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(nameInput);
    expect(mockSaveEntourage).not.toHaveBeenCalled();

    // Fill valid fields and double-click Save changes -> submits only once
    fireEvent.change(nameInput, { target: { value: 'Sam Taylor' } });
    fireEvent.change(within(sheet).getByLabelText(/Role/), {
      target: { value: 'Groomsman' },
    });

    const saveBtn = within(sheet).getByRole('button', { name: 'Save changes' });
    fireEvent.click(saveBtn);
    fireEvent.click(saveBtn);
    expect(mockSaveEntourage).toHaveBeenCalledTimes(1);

    const savedItem = {
      id: MEMBER_1_ID,
      name: 'Sam Taylor',
      role: 'Groomsman',
      photo_media_id: null,
    };
    await act(async () => {
      pending.resolve({ ok: true, items: [savedItem] });
    });

    // Sheet closes on success, summary updates, focus returns to Add member trigger
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Sam Taylor')).toBeTruthy();
    expect(screen.getByText('Groomsman')).toBeTruthy();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Add member' }),
      );
    });
  });

  it('keeps focus on a reorder handle reached immediately after closing the sheet', async () => {
    const member = {
      id: MEMBER_1_ID,
      name: 'Sam Taylor',
      role: 'Groomsman',
      photo_media_id: null,
    };
    render(
      <StorageProvider full={false} images={[]}>
        <EntourageSection media={media} entourage={[member]} />
      </StorageProvider>,
    );
    const button = (name: string) => screen.getByRole('button', { name });
    const handle = button('Reorder Sam Taylor');
    const add = button('Add member');
    add.focus();
    fireEvent.click(add);
    fireEvent.click(button('Cancel'));
    handle.focus();
    await new Promise(requestAnimationFrame);
    expect(document.activeElement).toBe(handle);
  });

  it('confirms discard of modified input and closes immediately when unmodified', () => {
    render(
      <StorageProvider full={false} images={[]}>
        <EntourageSection media={media} entourage={[]} />
      </StorageProvider>,
    );

    // Clean cancel closes immediately without AlertDialog
    fireEvent.click(screen.getByRole('button', { name: 'Add member' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();

    // Dirty cancel opens discard AlertDialog
    fireEvent.click(screen.getByRole('button', { name: 'Add member' }));
    fireEvent.change(screen.getByLabelText(/Name/), {
      target: { value: 'Unsaved Person' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    const alert = screen.getByRole('alertdialog');
    expect(within(alert).getByText('Discard unsaved changes?')).toBeTruthy();

    // Keep editing preserves draft
    fireEvent.click(
      within(alert).getByRole('button', { name: 'Keep editing' }),
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect((screen.getByLabelText(/Name/) as HTMLInputElement).value).toBe(
      'Unsaved Person',
    );

    // Discard changes closes sheet
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Discard changes',
      }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Entourage and Love Story persistence and recovery (#119)', () => {
  it('retains draft on stale-write conflict and allows loading latest or overwriting', async () => {
    const original = {
      id: STORY_1_ID,
      date_label: 'May 2021',
      title: 'First Coffee',
      story: 'Met at a cafe.',
      photo_media_id: null,
    };
    const latestFromServer = {
      ...original,
      title: 'First Coffee in Bali',
    };
    mockSaveLoveStory
      .mockResolvedValueOnce({
        ok: false,
        code: 'conflict',
        message: 'This entry was updated elsewhere. Your draft is still here.',
        items: [latestFromServer],
        latest: latestFromServer,
      })
      .mockResolvedValueOnce({
        ok: true,
        items: [{ ...original, title: 'My Local Title' }],
      });

    render(
      <StorageProvider full={false} images={[PHOTO_2]}>
        <LoveStorySection media={media} items={[original]} />
      </StorageProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Love Story' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit First Coffee' }));

    const sheet = screen.getByRole('dialog');
    fireEvent.change(within(sheet).getByLabelText(/Title/), {
      target: { value: 'My Local Title' },
    });
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Save changes' }),
    );

    // Stale conflict keeps sheet open with draft intact
    expect(
      await within(sheet).findByText(/This entry was updated elsewhere/i),
    ).toBeTruthy();
    expect(
      (within(sheet).getByLabelText(/Title/) as HTMLInputElement).value,
    ).toBe('My Local Title');

    // Overwrite retries with latestFromServer as expected snapshot
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Overwrite with my changes' }),
    );
    await vi.waitFor(() => {
      expect(mockSaveLoveStory).toHaveBeenLastCalledWith(
        WEDDING_ID,
        expect.objectContaining({ id: STORY_1_ID, title: 'My Local Title' }),
        latestFromServer,
      );
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(screen.getByText('My Local Title')).toBeTruthy();
  });

  it('confirms destructive removal and preserves sibling entries', async () => {
    const first = {
      id: MEMBER_1_ID,
      name: 'Alex Rivera',
      role: 'Best Man',
      photo_media_id: null,
    };
    const second = {
      id: MEMBER_2_ID,
      name: 'Jordan Lee',
      role: 'Maid of Honor',
      photo_media_id: null,
    };
    mockDeleteEntourage.mockResolvedValueOnce({ ok: true, items: [second] });

    render(
      <StorageProvider full={false} images={[]}>
        <EntourageSection media={media} entourage={[first, second]} />
      </StorageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Remove Alex Rivera' }));
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText('Remove Alex Rivera?')).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));

    await vi.waitFor(() => {
      expect(mockDeleteEntourage).toHaveBeenCalledWith(
        WEDDING_ID,
        MEMBER_1_ID,
        first,
      );
      expect(screen.queryByText('Alex Rivera')).toBeNull();
    });
    expect(screen.getByText('Jordan Lee')).toBeTruthy();
  });

  it('retains draft and shows error on failed save, and supports photo selection without premature save', async () => {
    mockSaveEntourage
      .mockResolvedValueOnce({
        ok: false,
        code: 'error',
        message:
          'Unable to save right now. Check your connection and try again.',
      })
      .mockResolvedValueOnce({
        ok: true,
        items: [
          {
            id: MEMBER_1_ID,
            name: 'Morgan',
            role: 'Bridesmaid',
            photo_media_id: PHOTO_1.id,
          },
        ],
      });

    render(
      <StorageProvider full={false} images={[PHOTO_1]}>
        <EntourageSection media={media} entourage={[]} />
      </StorageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add member' }));
    const sheet = screen.getByRole('dialog');
    fireEvent.change(within(sheet).getByLabelText(/Name/), {
      target: { value: 'Morgan' },
    });
    fireEvent.change(within(sheet).getByLabelText(/Role/), {
      target: { value: 'Bridesmaid' },
    });

    fireEvent.click(
      within(sheet).getByRole('button', {
        name: 'Choose or upload member photo',
      }),
    );
    fireEvent.click(
      within(sheet).getByRole('button', { name: /Alex portrait/i }),
    );
    fireEvent.click(within(sheet).getByRole('button', { name: 'Use image' }));
    expect(mockSaveEntourage).not.toHaveBeenCalled();

    expect(
      within(sheet)
        .getByRole('img', { name: 'member photo' })
        .getAttribute('src'),
    ).toBe(PHOTO_1.url);
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Remove member photo' }),
    );
    expect(within(sheet).queryByRole('img')).toBeNull();
    fireEvent.click(
      within(sheet).getByRole('button', {
        name: 'Choose or upload member photo',
      }),
    );
    fireEvent.click(
      within(sheet).getByRole('button', { name: /Alex portrait/i }),
    );
    fireEvent.click(within(sheet).getByRole('button', { name: 'Use image' }));

    // First save fails -> keeps sheet open with draft intact
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Save changes' }),
    );
    expect(
      await within(sheet).findByText(/Unable to save right now/i),
    ).toBeTruthy();
    expect(
      (within(sheet).getByLabelText(/Name/) as HTMLInputElement).value,
    ).toBe('Morgan');

    // Retry succeeds with selected photo
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Save changes' }),
    );
    await vi.waitFor(() => {
      expect(mockSaveEntourage).toHaveBeenLastCalledWith(
        WEDDING_ID,
        expect.objectContaining({
          name: 'Morgan',
          role: 'Bridesmaid',
          photo_media_id: PHOTO_1.id,
        }),
        null,
      );
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('persists reorder and restores previous order on failure', async () => {
    const first = {
      id: MEMBER_1_ID,
      name: 'Alex Rivera',
      role: 'Best Man',
      photo_media_id: null,
    };
    const second = {
      id: MEMBER_2_ID,
      name: 'Jordan Lee',
      role: 'Maid of Honor',
      photo_media_id: null,
    };
    mockReorderEntourage.mockResolvedValueOnce({
      ok: false,
      code: 'error',
      message:
        'Unable to save order right now. Your previous order was restored.',
    });

    render(
      <StorageProvider full={false} images={[]}>
        <EntourageSection media={media} entourage={[first, second]} />
      </StorageProvider>,
    );

    const button = (name: string) => screen.getByRole('button', { name });
    const move = button('Move Jordan Lee up');
    move.focus();
    fireEvent.click(move);
    expect(button('Move Jordan Lee down').getAttribute('aria-disabled')).toBe(
      'true',
    );
    expect(button('Reorder Jordan Lee').getAttribute('aria-disabled')).toBe(
      'true',
    );
    expect(button('Edit Jordan Lee')).toHaveProperty('disabled', true);
    expect(button('Remove Jordan Lee')).toHaveProperty('disabled', true);
    fireEvent.click(button('Move Jordan Lee down'));
    for (const key of [' ', 'ArrowDown', ' ']) {
      fireEvent.keyDown(button('Reorder Jordan Lee'), { key });
    }
    expect(screen.getByText('New order: Jordan Lee, Alex Rivera')).toBeTruthy();
    expect(document.activeElement).toBe(move);
    expect(
      await screen.findByText(/Unable to save order right now/i),
    ).toBeTruthy();
    expect(mockReorderEntourage).toHaveBeenCalledWith(WEDDING_ID, [
      MEMBER_2_ID,
      MEMBER_1_ID,
    ]);
    // Restored: Move Alex Rivera up is disabled again (back at index 0)
    expect(
      screen
        .getByRole('button', { name: 'Move Alex Rivera up' })
        .getAttribute('aria-disabled'),
    ).toBe('true');
  });

  it('exposes named controls for agents', () => {
    render(
      <StorageProvider full={false} images={[PHOTO_1]}>
        <EntourageSection
          media={media}
          entourage={[
            {
              id: MEMBER_1_ID,
              name: 'Alex Rivera',
              role: 'Best Man',
              photo_media_id: PHOTO_1.id,
            },
          ]}
        />
      </StorageProvider>,
    );
    const agent = createAgent();
    const names = expectNamedControls(agent);
    expect(names).toContain('Add member');
    expect(names).toContain('Open Alex Rivera, position 1');
    expect(names).toContain('Edit Alex Rivera');
    expect(names).toContain('Remove Alex Rivera');
  });
});

it('renumbers the Love Story timeline with its photos and named controls after moving a milestone', async () => {
  const coffee = {
    id: STORY_1_ID,
    date_label: 'May 2021',
    title: 'Coffee',
    story: 'Met in Bali.',
    photo_media_id: PHOTO_2.id,
  };
  const walk = {
    id: '66666666-6666-4666-8666-666666666666',
    date_label: 'June',
    title: 'Walk',
    story: 'Under the stars.',
    photo_media_id: null,
  };
  mockReorderLoveStory.mockResolvedValueOnce({
    ok: true,
    items: [coffee, walk],
  });
  render(
    <StorageProvider full={false} images={[PHOTO_2]}>
      <LoveStorySection media={media} items={[walk, coffee]} />
    </StorageProvider>,
  );
  const list = within(
    screen.getByRole('list', { name: 'Love story milestones' }),
  );
  expect(list.getByText('02').closest('li')?.textContent).toContain('Coffee');
  const names = expectNamedControls(createAgent());
  expect(names).toEqual(
    expect.arrayContaining(['Add milestone', 'Edit Coffee', 'Delete Coffee']),
  );
  fireEvent.click(list.getByRole('button', { name: 'Move Coffee up' }));
  await screen.findByText('Order saved');
  expect(mockReorderLoveStory).toHaveBeenCalledWith(WEDDING_ID, [
    coffee.id,
    walk.id,
  ]);
  const first = within(list.getAllByRole('listitem')[0]);
  expect(first.getByText('01')).toBeTruthy();
  expect(first.getByText('May 2021')).toBeTruthy();
  expect(first.getByText('Met in Bali.')).toBeTruthy();
  expect(first.getByRole('img', { name: 'Coffee' }).getAttribute('src')).toBe(
    PHOTO_2.url,
  );
});
