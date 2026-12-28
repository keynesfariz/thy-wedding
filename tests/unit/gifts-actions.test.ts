import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockGetWedding,
  mockCreateClient,
  mockVerifyMedia,
  mockInvalidateImmediate,
  mockRpc,
  mockSingle,
} = vi.hoisted(() => ({
  mockGetWedding: vi.fn(),
  mockCreateClient: vi.fn(),
  mockVerifyMedia: vi.fn(),
  mockInvalidateImmediate: vi.fn(),
  mockRpc: vi.fn(),
  mockSingle: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: mockGetWedding,
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: mockCreateClient,
}));

vi.mock('@/lib/content/server', () => ({
  verifyMedia: mockVerifyMedia,
}));

vi.mock('@/lib/cache/tags', () => ({
  cacheTags: {
    wedding: (id: string) => `wedding:${id}`,
    weddingSlug: (slug: string) => `wedding-slug:${slug}`,
  },
  invalidateImmediate: mockInvalidateImmediate,
}));

import {
  removeGiftAccountAction,
  removeWishlistItemAction,
  saveGiftAccountAction,
  saveQrisMediaAction,
  saveShippingAddressAction,
  saveWishlistItemAction,
} from '@/lib/content/gifts-actions';

const weddingId = '11111111-1111-4111-8111-111111111111';
const accountId = '22222222-2222-4222-8222-222222222222';
const itemId = '33333333-3333-4333-8333-333333333333';
const mediaId = '44444444-4444-4444-8444-444444444444';

beforeEach(() => {
  vi.clearAllMocks();
  mockGetWedding.mockResolvedValue({
    wedding: { id: weddingId, slug: 'rina-dimas' },
    role: 'editor',
  });
  mockVerifyMedia.mockResolvedValue(true);
  mockSingle.mockResolvedValue({
    data: {
      gifts_config: {
        accounts: [
          {
            id: accountId,
            provider: 'BCA',
            account_holder: 'Rina Updated',
            account_number: '9999',
          },
        ],
        wishlist_items: [],
        qris_media_id: null,
        shipping_address: null,
      },
    },
    error: null,
  });
  mockCreateClient.mockResolvedValue({
    rpc: mockRpc,
    from: () => ({
      select: () => ({
        eq: () => ({
          single: mockSingle,
        }),
      }),
    }),
  });
});

describe('gifts single-item server actions', () => {
  it('saves a single Cash Fund account and invalidates wedding cache tags', async () => {
    const account = {
      id: accountId,
      provider: '  BCA  ',
      account_holder: '  Rina  ',
      account_number: '  123456  ',
    };
    const nextConfig = {
      accounts: [
        {
          id: accountId,
          provider: 'BCA',
          account_holder: 'Rina',
          account_number: '123456',
        },
      ],
      qris_media_id: mediaId,
      shipping_address: {
        recipient_name: 'Dimas',
        phone: '0812',
        address: 'Jl. Mawar',
      },
      wishlist_items: [],
    };
    mockRpc.mockResolvedValue({ data: nextConfig, error: null });

    const result = await saveGiftAccountAction(weddingId, {
      item: account,
      expected: null,
    });

    expect(result).toEqual({ ok: true, config: nextConfig });
    expect(mockRpc).toHaveBeenCalledWith('save_gift_collection_item', {
      p_wedding_id: weddingId,
      p_collection: 'accounts',
      p_item_id: accountId,
      p_expected: null,
      p_item: {
        id: accountId,
        provider: 'BCA',
        account_holder: 'Rina',
        account_number: '123456',
      },
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `wedding:${weddingId}`,
      'wedding-slug:rina-dimas',
    ]);
  });

  it('returns field validation errors without calling RPC when account fields are missing', async () => {
    const result = await saveGiftAccountAction(weddingId, {
      item: {
        id: accountId,
        provider: '   ',
        account_holder: 'Rina',
        account_number: '',
      },
      expected: null,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('validation');
      expect(result.fieldErrors?.provider).toBeTruthy();
      expect(result.fieldErrors?.account_number).toBeTruthy();
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('returns stale conflict with latestConfig when another editor changed the account', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'Gift item changed' },
    });

    const result = await saveGiftAccountAction(weddingId, {
      item: {
        id: accountId,
        provider: 'BCA',
        account_holder: 'Rina Local',
        account_number: '123456',
      },
      expected: {
        id: accountId,
        provider: 'BCA',
        account_holder: 'Rina',
        account_number: '123456',
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('stale');
      expect(result.latestConfig?.accounts[0]?.account_holder).toBe(
        'Rina Updated',
      );
    }
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('removes a single account with expected snapshot check', async () => {
    const expected = {
      id: accountId,
      provider: 'BCA',
      account_holder: 'Rina',
      account_number: '123456',
    };
    const nextConfig = {
      accounts: [],
      qris_media_id: null,
      shipping_address: null,
      wishlist_items: [],
    };
    mockRpc.mockResolvedValue({ data: nextConfig, error: null });

    const result = await removeGiftAccountAction(weddingId, {
      itemId: accountId,
      expected,
    });

    expect(result).toEqual({ ok: true, config: nextConfig });
    expect(mockRpc).toHaveBeenCalledWith('save_gift_collection_item', {
      p_wedding_id: weddingId,
      p_collection: 'accounts',
      p_item_id: accountId,
      p_expected: expected,
      p_item: null,
    });
  });

  it('verifies wishlist photo media before saving a Gift Registry item', async () => {
    mockVerifyMedia.mockResolvedValue(false);

    const result = await saveWishlistItemAction(weddingId, {
      item: {
        id: itemId,
        category: 'Kitchen',
        item_name: 'Espresso Maker',
        url: 'https://shop.test/espresso',
        photo_media_id: mediaId,
      },
      expected: null,
    });

    expect(result).toMatchObject({ ok: false, code: 'media' });
    expect(mockVerifyMedia).toHaveBeenCalledWith(
      expect.anything(),
      weddingId,
      'wishlist',
      [mediaId],
    );
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('rejects non-HTTPS wishlist URLs with a field error', async () => {
    const result = await saveWishlistItemAction(weddingId, {
      item: {
        id: itemId,
        category: 'Kitchen',
        item_name: 'Pot',
        url: 'http://shop.test/pot',
      },
      expected: null,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('validation');
      expect(result.fieldErrors?.url).toBeTruthy();
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('removes a single wishlist item via RPC', async () => {
    const expected = {
      id: itemId,
      category: 'Kitchen',
      item_name: 'Pot',
      url: 'https://shop.test/pot',
    };
    const nextConfig = {
      accounts: [],
      qris_media_id: null,
      shipping_address: null,
      wishlist_items: [],
    };
    mockRpc.mockResolvedValue({ data: nextConfig, error: null });

    const result = await removeWishlistItemAction(weddingId, {
      itemId,
      expected,
    });

    expect(result).toEqual({ ok: true, config: nextConfig });
    expect(mockRpc).toHaveBeenCalledWith('save_gift_collection_item', {
      p_wedding_id: weddingId,
      p_collection: 'wishlist_items',
      p_item_id: itemId,
      p_expected: expected,
      p_item: null,
    });
  });

  it('saves shipping address independently without touching accounts or wishlist', async () => {
    const address = {
      recipient_name: 'Rina',
      phone: '081234',
      address: 'Jl. Merdeka 1',
    };
    const nextConfig = {
      accounts: [],
      qris_media_id: null,
      shipping_address: address,
      wishlist_items: [],
    };
    mockRpc.mockResolvedValue({ data: nextConfig, error: null });

    const result = await saveShippingAddressAction(weddingId, {
      address,
      expected: null,
    });

    expect(result).toEqual({ ok: true, config: nextConfig });
    expect(mockRpc).toHaveBeenCalledWith('save_gift_field', {
      p_wedding_id: weddingId,
      p_field: 'shipping_address',
      p_expected: null,
      p_value: address,
    });
  });

  it('saves QRIS media independently after verifying image compatibility', async () => {
    const nextConfig = {
      accounts: [],
      qris_media_id: mediaId,
      shipping_address: null,
      wishlist_items: [],
    };
    mockRpc.mockResolvedValue({ data: nextConfig, error: null });

    const result = await saveQrisMediaAction(weddingId, {
      qrisMediaId: mediaId,
      expected: null,
    });

    expect(result).toEqual({ ok: true, config: nextConfig });
    expect(mockVerifyMedia).toHaveBeenCalledWith(
      expect.anything(),
      weddingId,
      'qris',
      [mediaId],
    );
    expect(mockRpc).toHaveBeenCalledWith('save_gift_field', {
      p_wedding_id: weddingId,
      p_field: 'qris_media_id',
      p_expected: null,
      p_value: mediaId,
    });
  });
});
