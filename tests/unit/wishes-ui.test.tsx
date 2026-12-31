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
import {
  withNuqsTestingAdapter,
  type UrlUpdateEvent,
} from 'nuqs/adapters/testing';
import { expectNamedControls } from './agent-controls';
import { createAgent } from '@ui-sdk/react/agent';

const actionMocks = vi.hoisted(() => ({
  updateWishSettings: vi.fn(),
  moderateWish: vi.fn(),
  deleteWish: vi.fn(),
  saveCoupleReply: vi.fn(),
}));

vi.mock('@/lib/content/actions', () => ({ saveContent: vi.fn() }));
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

function renderWorkspace(
  options: {
    searchParams?: string;
    onUrlUpdate?: (event: UrlUpdateEvent) => void;
    smartRsvpEnabled?: boolean;
    wishesRequireApproval?: boolean;
    wishesTokenOnly?: boolean;
    wishes?: DashboardWish[];
  } = {},
) {
  const Wrapper = withNuqsTestingAdapter({
    searchParams: options.searchParams ?? '',
    onUrlUpdate: options.onUrlUpdate,
  });

  return render(
    <WishesWorkspace
      weddingId={WEDDING_ID}
      feature={{
        id: 'wishes',
        wedding_id: WEDDING_ID,
        feature_key: 'wishes',
        is_paid_feature: true,
        enabled: true,
        billing_status: 'paid',
        sort_order: 1,
        display_title: null,
        subtitle: null,
        nav_label: null,
        banner_media_id: null,
        show_banner: false,
        updated_at: '2026-01-01T00:00:00Z',
      }}
      media={{ weddingId: WEDDING_ID, urls: {} }}
      owner
      timezone="Asia/Jakarta"
      smartRsvpEnabled={options.smartRsvpEnabled ?? true}
      initialSettings={{
        wishes_require_approval: options.wishesRequireApproval ?? false,
        wishes_token_only: options.wishesTokenOnly ?? false,
      }}
      initialWishes={options.wishes ?? sampleWishes()}
    />,
    { wrapper: Wrapper },
  );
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

  it('renders only Published, Pending Approval, and Hidden as counted tabs and syncs deep-linked queues', async () => {
    const onUrlUpdate = vi.fn();
    renderWorkspace({
      searchParams: '?queue=pending&from=overview',
      onUrlUpdate,
    });

    const tablist = screen.getByRole('tablist', {
      name: 'Wish moderation queues',
    });
    expect(tablist.getAttribute('data-variant')).toBe('line');
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual([
      'Published1',
      'Pending Approval1',
      'Hidden1',
    ]);

    expect(
      screen
        .getByRole('tab', { name: /pending approval/i })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByRole('button', { name: /Budi Santoso/ })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /hidden/i }));
    expect(screen.getByRole('button', { name: /Hidden Guest/ })).toBeTruthy();
    await waitFor(() => {
      const event = onUrlUpdate.mock.calls.at(-1)?.[0] as
        UrlUpdateEvent | undefined;
      expect(event?.searchParams.get('queue')).toBe('hidden');
      expect(event?.searchParams.get('from')).toBe('overview');
    });

    cleanup();
    renderWorkspace({ searchParams: '?queue=settings' });
    expect(
      screen
        .getByRole('tab', { name: /published/i })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByRole('button', { name: /Ayu Pratama/ })).toBeTruthy();
  });

  it('steps through matching wishes and resets the detail when the selected wish is filtered out', () => {
    const [first, second] = sampleWishes();
    renderWorkspace({
      wishes: [first!, { ...second!, moderation_status: 'approved' }],
    });
    const detail = screen.getByRole('region', { name: 'Wish details' });
    expect(within(detail).getByText('Ayu Pratama')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next wish' }));
    expect(within(detail).getByText('Budi Santoso')).toBeTruthy();
    const search = screen.getByRole('searchbox', { name: 'Search queue' });
    fireEvent.change(search, { target: { value: 'LIFETIME' } });
    expect(within(detail).getByText('Ayu Pratama')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Budi Santoso/ })).toBeNull();
    fireEvent.change(search, { target: { value: 'missing' } });
    expect(screen.queryByRole('region', { name: 'Wish details' })).toBeNull();
    expect(screen.getByText('No wishes match your search.')).toBeTruthy();
  });

  it('shows the burst-quarantine alert banner when pre-moderation is off and pending wishes exist, and hides it after approving', async () => {
    renderWorkspace();

    expect(
      screen.getByText(/held in the pending queue for review/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /review pending/i }));
    expect(screen.getByRole('button', { name: /Budi Santoso/ })).toBeTruthy();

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

  it('opens Moderation Settings in a right-side sheet, enforces Smart RSVP dependency, and preserves queue, scroll position, and trigger focus', async () => {
    const scrollToSpy = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => {});
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      writable: true,
      value: 340,
    });

    renderWorkspace({
      searchParams: '?queue=pending',
      smartRsvpEnabled: false,
      wishesRequireApproval: false,
      wishesTokenOnly: false,
    });

    const settingsButton = screen.getByRole('button', {
      name: /^display & page settings$/i,
    });
    fireEvent.click(settingsButton);

    const dialog = screen.getByRole('dialog', { name: /wishes settings/i });
    expect(within(dialog).getByLabelText('Wishes display title')).toBeTruthy();
    expect(dialog.getAttribute('data-side')).toBe('right');
    expect(dialog.className).toContain('data-[side=right]:w-full');
    expect(dialog.className).toContain('motion-reduce:transition-none');

    const approvalSwitch = within(dialog).getByRole('switch', {
      name: /require approval before publishing/i,
    });
    const personalLinkSwitch = within(dialog).getByRole('switch', {
      name: /personal invitation link/i,
    });
    expect(approvalSwitch.getAttribute('aria-disabled')).not.toBe('true');
    expect(personalLinkSwitch.getAttribute('aria-disabled')).toBe('true');
    expect(within(dialog).getByText(/enable smart rsvp/i)).toBeTruthy();

    window.scrollY = 0;
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }));
    });

    expect(
      screen.queryByRole('dialog', { name: /wishes settings/i }),
    ).toBeNull();
    expect(
      screen
        .getByRole('tab', { name: /pending approval/i })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByRole('button', { name: /Budi Santoso/ })).toBeTruthy();
    expect(document.activeElement).toBe(settingsButton);
    expect(scrollToSpy).toHaveBeenCalledWith(0, 340);

    scrollToSpy.mockRestore();
  });

  it('allows disabling personal-link restriction when Smart RSVP is off', async () => {
    renderWorkspace({
      smartRsvpEnabled: false,
      wishesRequireApproval: false,
      wishesTokenOnly: true,
    });

    fireEvent.click(
      screen.getByRole('button', { name: /^display & page settings$/i }),
    );
    const dialog = screen.getByRole('dialog', { name: /wishes settings/i });
    const personalLinkSwitch = within(dialog).getByRole('switch', {
      name: /personal invitation link/i,
    });

    expect(personalLinkSwitch.getAttribute('aria-disabled')).not.toBe('true');
    expect(personalLinkSwitch.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(personalLinkSwitch);
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole('button', { name: /save settings/i }),
      );
    });

    expect(actionMocks.updateWishSettings).toHaveBeenCalledWith(WEDDING_ID, {
      wishes_token_only: false,
    });
  });

  it('retains changed moderation toggles on failed save and allows retry until success', async () => {
    actionMocks.updateWishSettings
      .mockResolvedValueOnce({
        ok: false,
        error: 'Could not save settings. Try again.',
      })
      .mockResolvedValueOnce({ ok: true });

    renderWorkspace({
      searchParams: '?queue=pending',
      smartRsvpEnabled: true,
      wishesRequireApproval: false,
      wishesTokenOnly: false,
    });

    const settingsButton = screen.getByRole('button', {
      name: /^display & page settings$/i,
    });
    fireEvent.click(settingsButton);

    const dialog = screen.getByRole('dialog', { name: /wishes settings/i });
    const approvalSwitch = within(dialog).getByRole('switch', {
      name: /require approval before publishing/i,
    });
    const personalLinkSwitch = within(dialog).getByRole('switch', {
      name: /personal invitation link/i,
    });

    fireEvent.click(approvalSwitch);
    fireEvent.click(personalLinkSwitch);

    expect(approvalSwitch.getAttribute('aria-checked')).toBe('true');
    expect(personalLinkSwitch.getAttribute('aria-checked')).toBe('true');

    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole('button', { name: /save settings/i }),
      );
    });

    // Sheet stays open, changed inputs are retained, and error is shown
    expect(
      screen.getByRole('dialog', { name: /wishes settings/i }),
    ).toBeTruthy();
    expect(approvalSwitch.getAttribute('aria-checked')).toBe('true');
    expect(personalLinkSwitch.getAttribute('aria-checked')).toBe('true');
    expect(
      within(dialog).getByText('Could not save settings. Try again.'),
    ).toBeTruthy();

    // Retry succeeds and closes sheet, returning focus to trigger and keeping queue
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole('button', { name: /retry save/i }),
      );
    });

    expect(actionMocks.updateWishSettings).toHaveBeenLastCalledWith(
      WEDDING_ID,
      {
        wishes_require_approval: true,
        wishes_token_only: true,
      },
    );
    expect(
      screen.queryByRole('dialog', { name: /wishes settings/i }),
    ).toBeNull();
    expect(
      screen
        .getByRole('tab', { name: /pending approval/i })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(document.activeElement).toBe(settingsButton);
  });

  it('supports couple reply dialog and delete confirmation dialog', async () => {
    renderWorkspace({ wishesRequireApproval: true });

    fireEvent.click(screen.getByRole('button', { name: /reply/i }));
    const composer = screen.getByRole('dialog', {
      name: /reply to ayu pratama/i,
    });
    expectNamedControls(createAgent());
    const textarea = within(composer).getByRole('textbox', {
      name: /couple reply/i,
    });
    fireEvent.change(textarea, { target: { value: 'Thank you so much!' } });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /save reply/i }));
    });

    expect(actionMocks.saveCoupleReply).toHaveBeenCalledWith(WEDDING_ID, {
      wishId: '019c0000-0000-7000-8000-000000000101',
      reply: 'Thank you so much!',
    });
    expect(screen.getByText('Thank you so much!')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^delete wish$/i }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();

    await act(async () => {
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: /delete wish/i,
        }),
      );
    });

    expect(actionMocks.deleteWish).toHaveBeenCalledWith(WEDDING_ID, {
      wishId: '019c0000-0000-7000-8000-000000000101',
    });
    expect(screen.queryByText('Ayu Pratama')).toBeNull();
  });

  it('keeps the reply draft and allows retry after a connection error', async () => {
    actionMocks.saveCoupleReply.mockRejectedValueOnce(
      new Error('Disconnected'),
    );
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
    const composer = within(
      screen.getByRole('dialog', { name: 'Reply to Ayu Pratama' }),
    );
    const reply = composer.getByRole('textbox', { name: 'Couple reply' });
    fireEvent.change(reply, { target: { value: 'Thank you so much!' } });
    await act(async () => {
      fireEvent.click(composer.getByRole('button', { name: 'Save reply' }));
    });
    expect(composer.getByRole('alert').textContent).toMatch(/try again/i);
    expect(reply).toHaveProperty('value', 'Thank you so much!');
    await act(async () => {
      fireEvent.click(composer.getByRole('button', { name: 'Save reply' }));
    });
    expect(screen.getByRole('note').textContent).toContain(
      'Thank you so much!',
    );
  });

  it('hides a published wish and enables approval queue from burst banner', async () => {
    renderWorkspace();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^hide wish$/i }));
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
  });

  it('exposes accessible names for all interactive controls in workspace and settings sheet via ui-sdk agent', () => {
    renderWorkspace();

    const agent = createAgent();
    expectNamedControls(agent);

    fireEvent.click(
      screen.getByRole('button', { name: /^display & page settings$/i }),
    );
    expectNamedControls(agent);
  });
});
