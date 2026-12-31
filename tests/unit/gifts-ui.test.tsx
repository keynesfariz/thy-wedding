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

const {
  mockSaveAccount,
  mockRemoveAccount,
  mockSaveWishlist,
  mockRemoveWishlist,
  mockSaveShipping,
  mockSaveQris,
} = vi.hoisted(() => ({
  mockSaveAccount: vi.fn(),
  mockRemoveAccount: vi.fn(),
  mockSaveWishlist: vi.fn(),
  mockRemoveWishlist: vi.fn(),
  mockSaveShipping: vi.fn(),
  mockSaveQris: vi.fn(),
}));

vi.mock('@/lib/content/gifts-actions', () => ({
  saveGiftAccountAction: mockSaveAccount,
  removeGiftAccountAction: mockRemoveAccount,
  saveWishlistItemAction: mockSaveWishlist,
  removeWishlistItemAction: mockRemoveWishlist,
  saveShippingAddressAction: mockSaveShipping,
  saveQrisMediaAction: mockSaveQris,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

import { Gifts } from '@/components/content/gifts';
import type { GiftConfig } from '@/lib/content/gifts-schema';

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

const weddingId = '11111111-1111-4111-8111-111111111111';
const account1Id = '22222222-2222-4222-8222-222222222222';
const account2Id = '22222222-2222-4222-8222-222222222223';
const item1Id = '33333333-3333-4333-8333-333333333333';
const photoId = '44444444-4444-4444-8444-444444444444';

const baseConfig: GiftConfig = {
  accounts: [
    {
      id: account1Id,
      provider: 'BCA',
      account_holder: 'Rina',
      account_number: '111-222',
    },
  ],
  qris_media_id: null,
  shipping_address: {
    recipient_name: 'Dimas',
    phone: '0812',
    address: 'Jl. Mawar 1',
  },
  wishlist_items: [
    {
      id: item1Id,
      category: 'Kitchen',
      item_name: 'Coffee Grinder',
      url: 'https://shop.test/grinder',
      price_hint: 'IDR 900k',
      photo_media_id: photoId,
    },
  ],
};

const media = {
  weddingId,
  urls: {
    [photoId]: 'https://cdn.test/grinder.png',
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(cleanup);

function openRegistry() {
  fireEvent.click(screen.getByRole('tab', { name: 'Gift Registry' }));
}

describe('Gifts single-item editor', () => {
  it('renders compact summary rows with thumbnails, details and named actions', () => {
    render(<Gifts initial={baseConfig} media={media} />);

    expect(screen.getByText('BCA')).toBeTruthy();
    expect(screen.getByText('Rina · 111-222')).toBeTruthy();
    const agent = createAgent();
    const cashNames = expectNamedControls(agent);
    expect(cashNames).toContain('Add account');
    expect(cashNames).toContain('Edit BCA');
    expect(cashNames).toContain('Remove BCA');
    expect(screen.queryByRole('button', { name: 'Add gift' })).toBeNull();
    openRegistry();
    expect(screen.getByText('Coffee Grinder')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Kitchen' })).toBeTruthy();
    expect(screen.getByText(/shop\.test · IDR 900k/)).toBeTruthy();

    const thumb = screen.getByRole('img', { name: 'Coffee Grinder' });
    expect(thumb.getAttribute('src')).toBe('https://cdn.test/grinder.png');

    const names = expectNamedControls(agent);
    expect(names).toContain('Add gift');
    expect(names).toContain('Edit Coffee Grinder');
    expect(names).toContain('Remove Coffee Grinder');
  });

  it('groups gifts alphabetically and filters by category, name or store', () => {
    const item = {
      id: crypto.randomUUID(),
      item_name: 'Cotton sheets',
      category: 'Bedding',
      url: 'https://linen.test/sheets',
    };
    render(
      <Gifts
        initial={{
          ...baseConfig,
          wishlist_items: [...baseConfig.wishlist_items, item],
        }}
        media={media}
      />,
    );
    openRegistry();
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent),
    ).toEqual(['Bedding', 'Kitchen']);
    const search = screen.getByRole('searchbox', {
      name: 'Search gift registry items',
    });
    for (const value of ['  BEDding ', 'sheets', 'linen.test']) {
      fireEvent.change(search, { target: { value } });
      expect(
        screen.queryByRole('button', { name: 'Edit Coffee Grinder' }),
      ).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Edit Cotton sheets' }),
      ).toBeTruthy();
    }
    fireEvent.change(search, { target: { value: 'xylophone' } });
    expect(screen.getByText('No matching gifts')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to Kitchen' }));
    expect(screen.getByLabelText(/Gift category/)).toHaveProperty(
      'value',
      'Kitchen',
    );
  });

  it('saves a single edited account once, prevents duplicate submit, closes and restores focus', async () => {
    const pending =
      Promise.withResolvers<Awaited<ReturnType<typeof mockSaveAccount>>>();
    mockSaveAccount.mockReturnValueOnce(pending.promise);

    render(<Gifts initial={baseConfig} media={media} />);

    const editButton = screen.getByRole('button', { name: 'Edit BCA' });
    editButton.focus();
    fireEvent.click(editButton);

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Edit Cash Fund account' }),
    ).toBeTruthy();

    fireEvent.change(within(dialog).getByLabelText(/Account number/), {
      target: { value: '999-888' },
    });

    const saveButton = within(dialog).getByRole('button', {
      name: 'Save changes',
    });
    fireEvent.click(saveButton);
    fireEvent.click(saveButton);

    expect(mockSaveAccount).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve({
        ok: true,
        config: {
          ...baseConfig,
          accounts: [
            {
              id: account1Id,
              provider: 'BCA',
              account_holder: 'Rina',
              account_number: '999-888',
            },
          ],
        },
      });
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(screen.getByText('Rina · 999-888')).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Edit BCA' }),
      );
    });
  });

  it('keeps sheet open, preserves input, updates siblings and focuses error on stale write conflict', async () => {
    const serverLatest: GiftConfig = {
      ...baseConfig,
      accounts: [
        {
          id: account1Id,
          provider: 'BCA',
          account_holder: 'Rina Server',
          account_number: '555-555',
        },
        {
          id: account2Id,
          provider: 'Mandiri',
          account_holder: 'Dimas',
          account_number: '777-777',
        },
      ],
    };

    mockSaveAccount
      .mockResolvedValueOnce({
        ok: false,
        code: 'stale',
        error:
          'This account was changed by someone else. Review the latest saved details or overwrite with your changes.',
        latestConfig: serverLatest,
      })
      .mockResolvedValueOnce({
        ok: true,
        config: {
          ...serverLatest,
          accounts: [
            {
              id: account1Id,
              provider: 'BCA',
              account_holder: 'Rina Local Draft',
              account_number: '111-222',
            },
            serverLatest.accounts[1],
          ],
        },
      });

    render(<Gifts initial={baseConfig} media={media} />);

    fireEvent.click(screen.getByRole('button', { name: 'Edit BCA' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Account holder/), {
      target: { value: 'Rina Local Draft' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Save changes' }),
    );

    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('changed by someone else');
    expect(document.activeElement).toBe(alert);
    expect(
      (within(dialog).getByLabelText(/Account holder/) as HTMLInputElement)
        .value,
    ).toBe('Rina Local Draft');
    // Concurrent sibling account from latestConfig is preserved in background list
    expect(screen.getByText('Mandiri')).toBeTruthy();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Overwrite with my changes' }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(mockSaveAccount).toHaveBeenNthCalledWith(2, weddingId, {
      item: {
        id: account1Id,
        provider: 'BCA',
        account_holder: 'Rina Local Draft',
        account_number: '111-222',
      },
      expected: serverLatest.accounts[0],
    });
    expect(screen.getByText('Rina Local Draft · 111-222')).toBeTruthy();
  });

  it('confirms discarding unsaved changes and restores trigger focus', async () => {
    render(<Gifts initial={baseConfig} media={media} />);

    const addButton = screen.getByRole('button', { name: 'Add account' });
    addButton.focus();
    fireEvent.click(addButton);

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Bank or e-wallet/), {
      target: { value: 'BNI' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    const confirmDialog = await screen.findByRole('alertdialog');
    expect(confirmDialog.textContent).toContain('Discard unsaved changes');

    fireEvent.click(
      within(confirmDialog).getByRole('button', { name: 'Discard changes' }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(addButton);
    });
  });

  it('confirms permanent removal of a wishlist item before calling remove action', async () => {
    mockRemoveWishlist.mockResolvedValueOnce({
      ok: true,
      config: { ...baseConfig, wishlist_items: [] },
    });

    render(<Gifts initial={baseConfig} media={media} />);
    openRegistry();

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Coffee Grinder' }),
    );
    const confirmDialog = await screen.findByRole('alertdialog');
    expect(confirmDialog.textContent).toContain('Coffee Grinder');
    expect(mockRemoveWishlist).not.toHaveBeenCalled();

    fireEvent.click(
      within(confirmDialog).getByRole('button', { name: 'Remove gift' }),
    );

    await waitFor(() => {
      expect(mockRemoveWishlist).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText('Coffee Grinder')).toBeNull();
  });

  it('saves shipping address independently without calling account or wishlist actions', async () => {
    const updatedAddress = {
      recipient_name: 'Rina & Dimas',
      phone: '081299',
      address: 'Jl. Melati 9',
    };
    mockSaveShipping.mockResolvedValueOnce({
      ok: true,
      config: { ...baseConfig, shipping_address: updatedAddress },
    });

    render(<Gifts initial={baseConfig} media={media} />);
    openRegistry();

    fireEvent.change(screen.getByLabelText(/Recipient name/), {
      target: { value: 'Rina & Dimas' },
    });
    fireEvent.change(screen.getByLabelText(/Phone/), {
      target: { value: '081299' },
    });
    fireEvent.change(screen.getByLabelText(/Address/), {
      target: { value: 'Jl. Melati 9' },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Cash Fund' }));
    openRegistry();
    fireEvent.click(
      screen.getByRole('button', { name: 'Save shipping address' }),
    );

    await waitFor(() => {
      expect(mockSaveShipping).toHaveBeenCalledWith(weddingId, {
        address: updatedAddress,
        expected: baseConfig.shipping_address,
      });
    });
    expect(mockSaveAccount).not.toHaveBeenCalled();
    expect(mockSaveWishlist).not.toHaveBeenCalled();
    expect(screen.getByText('Shipping address saved')).toBeTruthy();
  });

  it('focuses the first invalid field with aria-invalid and retains input on validation error', async () => {
    render(<Gifts initial={baseConfig} media={media} />);

    openRegistry();
    fireEvent.click(screen.getByRole('button', { name: 'Add gift' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Gift URL/), {
      target: { value: 'http://insecure.test' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Save changes' }),
    );

    const categoryInput = within(dialog).getByLabelText(/Gift category/);
    expect(categoryInput.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(categoryInput);
    expect(
      (within(dialog).getByLabelText(/Gift URL/) as HTMLInputElement).value,
    ).toBe('http://insecure.test');
    expect(mockSaveWishlist).not.toHaveBeenCalled();
  });

  it('lets the user load the latest server version after a stale conflict', async () => {
    const serverLatest: GiftConfig = {
      ...baseConfig,
      accounts: [
        {
          id: account1Id,
          provider: 'BCA Priority',
          account_holder: 'Rina Latest',
          account_number: '888-999',
        },
      ],
    };
    mockSaveAccount.mockResolvedValueOnce({
      ok: false,
      code: 'stale',
      error: 'This account was changed by someone else.',
      latestConfig: serverLatest,
    });

    render(<Gifts initial={baseConfig} media={media} />);

    fireEvent.click(screen.getByRole('button', { name: 'Edit BCA' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Account holder/), {
      target: { value: 'Stale Draft' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Save changes' }),
    );

    await within(dialog).findByRole('alert');
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Load latest' }),
    );

    expect(
      (within(dialog).getByLabelText(/Bank or e-wallet/) as HTMLInputElement)
        .value,
    ).toBe('BCA Priority');
    expect(
      (within(dialog).getByLabelText(/Account holder/) as HTMLInputElement)
        .value,
    ).toBe('Rina Latest');
    expect(within(dialog).queryByRole('alert')).toBeNull();
  });

  it('saves QRIS independently without calling account or wishlist actions', async () => {
    mockSaveQris.mockResolvedValueOnce({
      ok: true,
      config: { ...baseConfig, qris_media_id: null },
    });

    render(<Gifts initial={baseConfig} media={media} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save QRIS' }));

    await waitFor(() => {
      expect(mockSaveQris).toHaveBeenCalledWith(weddingId, {
        qrisMediaId: null,
        expected: null,
      });
    });
    expect(mockSaveAccount).not.toHaveBeenCalled();
    expect(mockSaveWishlist).not.toHaveBeenCalled();
    expect(screen.getByText('QRIS saved')).toBeTruthy();
  });
});
