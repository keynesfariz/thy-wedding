// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';

const actionMocks = vi.hoisted(() => ({
  updateWishSettings: vi.fn(),
  moderateWish: vi.fn(),
  deleteWish: vi.fn(),
  saveCoupleReply: vi.fn(),
}));

vi.mock('@/lib/wishes/actions', () => actionMocks);
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

import { WishesWorkspace } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/wishes/wishes-workspace';
import type { DashboardWish } from '@/lib/wishes/moderation';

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

const WEDDING_ID = '019c0000-0000-7000-8000-000000000010';

function sampleWishes(): DashboardWish[] {
  return [
    {
      id: '019c0000-0000-7000-8000-000000000101',
      author_name: 'Ayu Pratama',
      message: 'Wishing you a lifetime of love!',
      moderation_status: 'approved',
      couple_reply: null,
      couple_replied_at: null,
      created_at: '2026-12-20T10:00:00Z',
      guest_id: '019c0000-0000-7000-8000-000000000901',
      guest_display_name: 'Ayu Pratama',
    },
    {
      id: '019c0000-0000-7000-8000-000000000102',
      author_name: 'Budi Santoso',
      message: 'Congrats on your wedding day!',
      moderation_status: 'pending',
      couple_reply: null,
      couple_replied_at: null,
      created_at: '2026-12-20T11:00:00Z',
      guest_id: null,
      guest_display_name: null,
    },
    {
      id: '019c0000-0000-7000-8000-000000000103',
      author_name: 'Hidden Guest',
      message: 'Duplicate note',
      moderation_status: 'hidden',
      couple_reply: 'Thanks!',
      couple_replied_at: '2026-12-20T12:00:00Z',
      created_at: '2026-12-20T09:00:00Z',
      guest_id: null,
      guest_display_name: null,
    },
  ];
}

describe('WishesWorkspace UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    actionMocks.updateWishSettings.mockResolvedValue({ ok: true });
    actionMocks.moderateWish.mockResolvedValue({ ok: true });
    actionMocks.deleteWish.mockResolvedValue({ ok: true });
    actionMocks.saveCoupleReply.mockResolvedValue({
      ok: true,
      coupleReply: 'Thank you so much!',
      coupleRepliedAt: '2026-12-21T08:00:00Z',
    });
  });

  afterEach(cleanup);

  it('shows the burst-quarantine alert banner when pre-moderation is off and pending wishes exist, and hides it after approving', async () => {
    render(
      <WishesWorkspace
        weddingId={WEDDING_ID}
        timezone="Asia/Jakarta"
        smartRsvpEnabled={true}
        initialSettings={{
          wishes_require_approval: false,
          wishes_token_only: false,
        }}
        initialWishes={sampleWishes()}
      />,
    );

    expect(
      screen.getByText(/held in the pending queue for review/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /review pending/i }));
    expect(screen.getByText('Budi Santoso')).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^approve$/i }));
    });

    expect(actionMocks.moderateWish).toHaveBeenCalledWith(WEDDING_ID, {
      wishId: '019c0000-0000-7000-8000-000000000102',
      status: 'approved',
    });
    expect(
      screen.queryByText(/held in the pending queue for review/i),
    ).toBeNull();
  });

  it('disables wishes_token_only toggle with explanation when Smart RSVP is disabled', () => {
    render(
      <WishesWorkspace
        weddingId={WEDDING_ID}
        timezone="Asia/Jakarta"
        smartRsvpEnabled={false}
        initialSettings={{
          wishes_require_approval: false,
          wishes_token_only: false,
        }}
        initialWishes={sampleWishes()}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: /moderation settings/i }));
    const tokenOnlySwitch = screen.getByRole('switch', {
      name: /rsvp token/i,
    });
    expect(tokenOnlySwitch.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(/enable smart rsvp/i)).toBeTruthy();
  });

  it('supports inline couple reply composer and delete confirmation dialog', async () => {
    render(
      <WishesWorkspace
        weddingId={WEDDING_ID}
        timezone="Asia/Jakarta"
        smartRsvpEnabled={true}
        initialSettings={{
          wishes_require_approval: true,
          wishes_token_only: false,
        }}
        initialWishes={sampleWishes()}
      />,
    );

    // Reply to published wish
    fireEvent.click(screen.getByRole('button', { name: /reply/i }));
    const textarea = screen.getByLabelText(/couple reply/i);
    fireEvent.change(textarea, { target: { value: 'Thank you so much!' } });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /save reply/i }));
    });

    expect(actionMocks.saveCoupleReply).toHaveBeenCalledWith(WEDDING_ID, {
      wishId: '019c0000-0000-7000-8000-000000000101',
      reply: 'Thank you so much!',
    });
    expect(screen.getByText('Thank you so much!')).toBeTruthy();

    // Delete with confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /delete wish/i }));
    });

    expect(actionMocks.deleteWish).toHaveBeenCalledWith(WEDDING_ID, {
      wishId: '019c0000-0000-7000-8000-000000000101',
    });
    expect(screen.queryByText('Ayu Pratama')).toBeNull();
  });

  it('hides a published wish, enables approval queue from banner, and rolls back failed setting updates', async () => {
    render(
      <WishesWorkspace
        weddingId={WEDDING_ID}
        timezone="Asia/Jakarta"
        smartRsvpEnabled={true}
        initialSettings={{
          wishes_require_approval: false,
          wishes_token_only: false,
        }}
        initialWishes={sampleWishes()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^hide$/i }));
    });
    expect(actionMocks.moderateWish).toHaveBeenCalledWith(WEDDING_ID, {
      wishId: '019c0000-0000-7000-8000-000000000101',
      status: 'hidden',
    });

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: /enable approval queue/i }),
      );
    });
    expect(actionMocks.updateWishSettings).toHaveBeenCalledWith(WEDDING_ID, {
      wishes_require_approval: true,
    });
    expect(
      screen.queryByText(/held in the pending queue for review/i),
    ).toBeNull();

    actionMocks.updateWishSettings.mockResolvedValueOnce({
      ok: false,
      error: 'Could not update.',
    });
    fireEvent.click(screen.getByRole('tab', { name: /moderation settings/i }));
    const tokenSwitch = screen.getByRole('switch', { name: /rsvp token/i });
    await act(async () => {
      fireEvent.click(tokenSwitch);
    });
    expect(tokenSwitch.getAttribute('aria-checked')).toBe('false');
  });

  it('exposes accessible names for all interactive controls via ui-sdk agent', () => {
    render(
      <WishesWorkspace
        weddingId={WEDDING_ID}
        timezone="Asia/Jakarta"
        smartRsvpEnabled={true}
        initialSettings={{
          wishes_require_approval: false,
          wishes_token_only: false,
        }}
        initialWishes={sampleWishes()}
      />,
    );

    const agent = createAgent();
    const controls = agent
      .snapshot()
      .filter(
        (entry) =>
          !entry.offPage &&
          entry.component !== 'more' &&
          entry.component !== 'closed',
      );
    expect(
      controls.filter((entry) => !entry.label).map((entry) => entry.component),
    ).toEqual([]);
  });
});
