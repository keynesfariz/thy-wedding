import { afterEach, expect, it, vi } from 'vitest';
import { cacheTags } from '@/lib/cache/tags';
import { saveContent } from '@/lib/content/actions';

const weddingId = crypto.randomUUID();
const slug = 'ari-and-lee';

const { mockGetWedding, mockCreateClient, mockInvalidate } = vi.hoisted(() => ({
  mockGetWedding: vi.fn(),
  mockCreateClient: vi.fn(),
  mockInvalidate: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({ getWedding: mockGetWedding }));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: mockCreateClient,
}));
vi.mock('@/lib/cache/tags', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/cache/tags')>(
      '@/lib/cache/tags',
    );
  return { ...actual, invalidateImmediate: mockInvalidate };
});

function makeDb(assets: { id: string; category: string; mime_type: string }[]) {
  const update = vi.fn(() => ({
    eq: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn().mockResolvedValue({ data: { id: weddingId } }),
      })),
    })),
  }));
  const from = vi.fn((table: string) => {
    if (table === 'media_assets') {
      return {
        select: vi.fn(() => ({
          eq: vi.fn().mockReturnThis(),
          in: vi.fn((_col: string, ids: string[]) =>
            Promise.resolve({
              data: assets.filter((asset) => ids.includes(asset.id)),
            }),
          ),
        })),
      };
    }
    return { update };
  });
  return { from, update };
}

afterEach(() => {
  vi.clearAllMocks();
});

it('rejects private AI references and SVG logos for Hero, social preview, and Gallery saves', async () => {
  mockGetWedding.mockResolvedValue({
    wedding: { id: weddingId, slug },
    role: 'owner',
  });
  const aiRefId = crypto.randomUUID();
  const svgLogoId = crypto.randomUUID();
  const db = makeDb([
    { id: aiRefId, category: 'ai_reference', mime_type: 'image/png' },
    { id: svgLogoId, category: 'logo', mime_type: 'image/svg+xml' },
  ]);
  mockCreateClient.mockResolvedValue(db);

  for (const payload of [
    {
      quote: null,
      logo_adapt_monochrome: false,
      hero_media_id: aiRefId,
      og_image_media_id: null,
    },
    {
      quote: null,
      logo_adapt_monochrome: false,
      hero_media_id: null,
      og_image_media_id: svgLogoId,
    },
    {
      gallery_items: [{ id: crypto.randomUUID(), media_id: aiRefId }],
    },
    {
      gallery_items: [{ id: crypto.randomUUID(), media_id: svgLogoId }],
    },
  ]) {
    const error = await saveContent(weddingId, payload);
    expect(error).toBe('An image is unavailable. Refresh and select another.');
  }

  expect(db.update).not.toHaveBeenCalled();
  expect(mockInvalidate).not.toHaveBeenCalled();
});

it('invalidates wedding and slug cache tags after saving Hero, sharing, and Gallery placements', async () => {
  mockGetWedding.mockResolvedValue({
    wedding: { id: weddingId, slug },
    role: 'owner',
  });
  const heroId = crypto.randomUUID();
  const ogId = crypto.randomUUID();
  const galleryId = crypto.randomUUID();
  const db = makeDb([
    { id: heroId, category: 'hero', mime_type: 'image/jpeg' },
    { id: ogId, category: 'og_image', mime_type: 'image/png' },
    { id: galleryId, category: 'gallery', mime_type: 'image/webp' },
  ]);
  mockCreateClient.mockResolvedValue(db);

  expect(
    await saveContent(weddingId, {
      quote: null,
      logo_adapt_monochrome: false,
      hero_media_id: heroId,
      og_image_media_id: ogId,
    }),
  ).toBeNull();

  expect(
    await saveContent(weddingId, {
      gallery_items: [
        { id: crypto.randomUUID(), media_id: galleryId, caption: 'Garden' },
      ],
    }),
  ).toBeNull();

  expect(mockInvalidate).toHaveBeenCalledTimes(2);
  expect(mockInvalidate).toHaveBeenNthCalledWith(1, [
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(slug),
  ]);
  expect(mockInvalidate).toHaveBeenNthCalledWith(2, [
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(slug),
  ]);
});
