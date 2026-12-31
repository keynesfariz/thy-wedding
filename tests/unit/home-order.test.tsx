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

const { mockSaveContent, mockRefresh } = vi.hoisted(() => ({
  mockSaveContent: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('@/lib/content/actions', () => ({
  saveContent: (...args: unknown[]) => mockSaveContent(...args),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

import { Features } from '@/components/content/features';
import { CompactReorder } from '@/components/compact-reorder';

const WEDDING_ID = '00000000-0000-4000-8000-000000000015';

function makeFeature(
  feature_key: string,
  sort_order: number,
  overrides: Partial<Tables<'wedding_features'>> = {},
): Tables<'wedding_features'> {
  return {
    id: `feat-${feature_key}`,
    wedding_id: WEDDING_ID,
    feature_key,
    is_paid_feature: [
      'love_story',
      'photo_gallery',
      'video_embed',
      'smart_rsvp',
      'cash_fund_registry',
      'wishes',
    ].includes(feature_key),
    enabled: true,
    billing_status: 'free',
    sort_order,
    display_title: '',
    subtitle: '',
    nav_label: '',
    banner_media_id: null,
    show_banner: false,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeWalkthroughItems(): Tables<'wedding_features'>[] {
  return [
    makeFeature('opening_cover', 0),
    makeFeature('hero', 1),
    makeFeature('couple_intro', 2),
    makeFeature('occasions', 3),
    makeFeature('countdown', 4),
    makeFeature('entourage', 5, { enabled: false }),
    makeFeature('love_story', 6, { billing_status: 'paid' }),
    makeFeature('photo_gallery', 7, { billing_status: 'pending_verification' }),
    makeFeature('video_embed', 8, {
      enabled: false,
      billing_status: 'unpaid',
    }),
    makeFeature('wishes', 9, { billing_status: 'unpaid' }),
    makeFeature('footer', 10),
    makeFeature('smart_rsvp', 11, { billing_status: 'paid' }),
    makeFeature('cash_fund_registry', 12, {
      enabled: false,
      billing_status: 'unpaid',
    }),
    makeFeature('faq', 13),
  ];
}

function listOrder() {
  const list = screen.getByRole('list', { name: 'Home sections' });
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.getAttribute('data-landing'));
}

function listNames() {
  const list = screen.getByRole('list', { name: 'Home sections' });
  return within(list)
    .getAllByRole('listitem')
    .map((item) => {
      const handle = within(item).getByRole('button', { name: /^Reorder / });
      return handle.getAttribute('aria-label')!.replace(/^Reorder /, '');
    });
}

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

beforeEach(() => {
  mockSaveContent.mockReset();
  mockSaveContent.mockResolvedValue(null);
});

afterEach(cleanup);

describe('Home Order & Features (#115)', () => {
  it('completes the reviewed walkthrough with keyboard: moves Events past hidden Entourage to Position 4 of 8 and Undo restores second place', async () => {
    render(
      <Features
        items={makeWalkthroughItems()}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    expect(listNames()).toEqual([
      'Couple introduction',
      'Events',
      'Countdown',
      'Entourage',
      'Love Story',
      'Photo Gallery',
      'Video Embed',
      'Wishes',
    ]);
    expect(listOrder()).toEqual([
      'Position 1 of 8',
      'Position 2 of 8',
      'Position 3 of 8',
      'Position 4 of 8',
      'Position 5 of 8',
      'Position 6 of 8',
      'Position 7 of 8',
      'Position 8 of 8',
    ]);

    const handle = screen.getByRole('button', { name: 'Reorder Events' });
    handle.focus();

    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });

    const list = screen.getByRole('list', { name: 'Home sections' });
    const movingRow = within(list)
      .getAllByRole('listitem')
      .find((item) => item.hasAttribute('data-moving'));
    expect(movingRow?.getAttribute('data-landing')).toBe('Position 4 of 8');
    expect(mockSaveContent).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.keyDown(handle, { key: 'Enter' });
    });

    expect(listNames()).toEqual([
      'Couple introduction',
      'Countdown',
      'Entourage',
      'Events',
      'Love Story',
      'Photo Gallery',
      'Video Embed',
      'Wishes',
    ]);
    expect(
      screen
        .getByRole('switch', { name: 'Show Entourage' })
        .getAttribute('aria-checked'),
    ).toBe('false');
    expect(mockSaveContent).toHaveBeenCalledTimes(1);
    expect(mockSaveContent).toHaveBeenCalledWith(WEDDING_ID, {
      order: [
        'couple_intro',
        'countdown',
        'entourage',
        'occasions',
        'love_story',
        'photo_gallery',
        'video_embed',
        'wishes',
      ],
    });
    expect(screen.getByRole('status').textContent).toBe('Order saved');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    });

    expect(listNames()[1]).toBe('Events');
    expect(mockSaveContent).toHaveBeenCalledTimes(2);
    expect(mockSaveContent).toHaveBeenLastCalledWith(WEDDING_ID, {
      order: [
        'couple_intro',
        'occasions',
        'countdown',
        'entourage',
        'love_story',
        'photo_gallery',
        'video_embed',
        'wishes',
      ],
    });
    expect(screen.getByRole('status').textContent).toBe('Move undone');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('names all visible controls for agents', () => {
    render(
      <Features
        items={makeWalkthroughItems()}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );
    const agent = createAgent();
    const names = expectNamedControls(agent);
    expect(names).toContain('Reorder Events');
    expect(names).toContain('Move Events up');
    expect(names).toContain('Move Events down');
    expect(names).toContain('Show Love Story');
  });

  it('performs no write on Escape cancel or unchanged drop', async () => {
    render(
      <Features
        items={makeWalkthroughItems()}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    const handle = screen.getByRole('button', { name: 'Reorder Events' });
    handle.focus();

    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    fireEvent.keyDown(handle, { key: 'Escape' });

    expect(listNames()[1]).toBe('Events');
    expect(mockSaveContent).not.toHaveBeenCalled();

    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    await act(async () => {
      fireEvent.keyDown(handle, { key: 'Enter' });
    });

    expect(listNames()[1]).toBe('Events');
    expect(mockSaveContent).not.toHaveBeenCalled();
  });

  it('restores last saved order and announces recovery when persistence fails', async () => {
    mockSaveContent.mockResolvedValueOnce(
      'Unable to save. Refresh and check your permissions and images.',
    );

    render(
      <Features
        items={makeWalkthroughItems()}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    const down = screen.getByRole('button', { name: 'Move Events down' });
    await act(async () => {
      fireEvent.click(down);
    });

    expect(mockSaveContent).toHaveBeenCalledTimes(1);
    expect(listNames()[1]).toBe('Events');
    expect(screen.getByRole('status').textContent).toBe(
      'Save failed. Last saved order restored.',
    );
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('serializes rapid moves so the second save waits for the first to resolve', async () => {
    const firstSave = Promise.withResolvers<string | null>();
    const secondSave = Promise.withResolvers<string | null>();
    mockSaveContent
      .mockReturnValueOnce(firstSave.promise)
      .mockReturnValueOnce(secondSave.promise);

    render(
      <Features
        items={makeWalkthroughItems()}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move Events down' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move Events down' }));

    expect(listNames()[3]).toBe('Events');
    expect(screen.getByRole('status').textContent).toBe('Saving…');
    expect(mockSaveContent).toHaveBeenCalledTimes(1);
    expect(mockSaveContent).toHaveBeenNthCalledWith(1, WEDDING_ID, {
      order: [
        'couple_intro',
        'countdown',
        'occasions',
        'entourage',
        'love_story',
        'photo_gallery',
        'video_embed',
        'wishes',
      ],
    });

    await act(async () => {
      firstSave.resolve(null);
      await firstSave.promise;
    });

    expect(mockSaveContent).toHaveBeenCalledTimes(2);
    expect(mockSaveContent).toHaveBeenNthCalledWith(2, WEDDING_ID, {
      order: [
        'couple_intro',
        'countdown',
        'entourage',
        'occasions',
        'love_story',
        'photo_gallery',
        'video_embed',
        'wishes',
      ],
    });

    await act(async () => {
      secondSave.resolve(null);
      await secondSave.promise;
    });

    expect(screen.getByRole('status').textContent).toBe('Order saved');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
  });

  it('preserves focus when a move button reaches the top boundary', async () => {
    render(
      <Features
        items={makeWalkthroughItems()}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    const moveUp = screen.getByRole('button', { name: 'Move Events up' });
    moveUp.focus();
    await act(async () => {
      fireEvent.click(moveUp);
    });

    expect(listNames()[0]).toBe('Events');
    expect(document.activeElement).toBe(moveUp);
    expect(moveUp.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('Home Order visibility locks & shared CompactReorder (#115)', () => {
  it('renders fixed rows with locks and separates Dedicated pages', () => {
    render(
      <Features
        items={makeWalkthroughItems()}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    expect(screen.getAllByLabelText('Fixed position')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: 'Reorder Hero' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reorder Footer' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Save Home order' }),
    ).toBeNull();

    const dedicatedHeading = screen.getByRole('heading', {
      name: 'Dedicated pages',
      level: 2,
    });
    const dedicatedSection = dedicatedHeading.closest('section')!;
    expect(
      within(dedicatedSection).getByRole('switch', { name: 'Show Smart RSVP' }),
    ).toBeTruthy();
    expect(
      within(dedicatedSection).getByRole('switch', {
        name: 'Show Cash Fund & Registry',
      }),
    ).toBeTruthy();
    expect(
      within(dedicatedSection).getByRole('switch', { name: 'Show FAQ' }),
    ).toBeTruthy();
    expect(
      within(dedicatedSection).queryByLabelText('Fixed position'),
    ).toBeNull();
  });

  it('keeps switch-locked rows movable for collaborators and pending verification features', async () => {
    render(
      <Features
        items={makeWalkthroughItems()}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner={false}
      />,
    );

    const loveStorySwitch = screen.getByRole('switch', {
      name: 'Show Love Story',
    });
    const gallerySwitch = screen.getByRole('switch', {
      name: 'Show Photo Gallery',
    });
    expect(loveStorySwitch.getAttribute('aria-disabled')).toBe('true');
    expect(gallerySwitch.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText('In review')).toBeTruthy();
    expect(screen.getAllByText('Owner only').length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Move Photo Gallery up' }),
      );
    });

    expect(listNames()[4]).toBe('Photo Gallery');
    expect(mockSaveContent).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Move Love Story down' }),
      );
    });

    expect(mockSaveContent).toHaveBeenCalledTimes(2);
  });

  it('requires AlertDialog confirmation before hiding a paid feature', async () => {
    render(
      <Features
        items={makeWalkthroughItems()}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    const toggle = screen.getByRole('switch', { name: 'Show Love Story' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(toggle);
    expect(
      screen.getByRole('heading', { name: 'Disable Love Story?' }),
    ).toBeTruthy();
    expect(mockSaveContent).not.toHaveBeenCalled();
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockSaveContent).not.toHaveBeenCalled();
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(toggle);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Disable Feature (No Refund)' }),
      );
    });

    expect(mockSaveContent).toHaveBeenCalledTimes(1);
    expect(mockSaveContent).toHaveBeenCalledWith(WEDDING_ID, {
      feature: 'love_story',
      enabled: false,
    });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
  });

  it('shares Compact landing slot feedback in CompactReorder', () => {
    const onChange = vi.fn();
    render(
      <CompactReorder
        title="Milestones"
        items={[
          { id: 'm1', title: 'First meeting' },
          { id: 'm2', title: 'Proposal' },
        ]}
        label={(item) => item.title}
        onChange={onChange}>
        {({ item, handle, arrows }) => (
          <>
            {handle}
            <span>{item.title} body</span>
            {arrows}
          </>
        )}
      </CompactReorder>,
    );

    const list = screen.getByRole('list', { name: 'Milestones' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('data-landing'))).toEqual([
      'Position 1 of 2',
      'Position 2 of 2',
    ]);

    const handle = screen.getByRole('button', {
      name: 'Reorder First meeting',
    });
    handle.focus();
    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });

    const moving = within(list)
      .getAllByRole('listitem')
      .find((row) => row.hasAttribute('data-moving'));
    expect(moving?.getAttribute('data-landing')).toBe('Position 2 of 2');

    fireEvent.keyDown(handle, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith([
      { id: 'm2', title: 'Proposal' },
      { id: 'm1', title: 'First meeting' },
    ]);
  });
});
