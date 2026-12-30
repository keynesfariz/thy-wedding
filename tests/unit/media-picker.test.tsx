// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';
import { MediaPickerPanel } from '@/components/media-picker';
import { DeleteMedia, StorageProvider } from '@/components/media-upload';
import { HeroBrandingSection } from '@/components/content/stories';
import * as client from '@/lib/media/client';
import type { LibraryImage } from '@/lib/media/common';

const { mockSaveContent } = vi.hoisted(() => ({
  mockSaveContent: vi.fn(),
}));
vi.mock('@/lib/content/actions', () => ({ saveContent: mockSaveContent }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  mockSaveContent.mockReset();
});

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

const weddingId = crypto.randomUUID();
const pngGallery: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/gallery.png',
  label: 'gallery 1',
  category: 'gallery',
  mime_type: 'image/png',
  uses: [{ id: 'hero', label: 'Hero photo' }],
};
const jpgHero: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/hero.jpg',
  label: 'hero 2',
  category: 'hero',
  mime_type: 'image/jpeg',
  uses: [],
};
const svgLogo: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/logo.svg',
  label: 'logo 3',
  category: 'logo',
  mime_type: 'image/svg+xml',
  uses: [{ id: 'logo', label: 'Wedding logo' }],
};
const webpLogo: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/logo.webp',
  label: 'logo 4',
  category: 'logo',
  mime_type: 'image/webp',
  uses: [],
};
const aiRef: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/private.png',
  label: 'ai reference 5',
  category: 'ai_reference',
  mime_type: 'image/png',
  uses: [],
};
const allImages = [pngGallery, jpgHero, svgLogo, webpLogo, aiRef];

it('groups compatible saved images by upload origin and enforces logo format rules', () => {
  const onConfirm = vi.fn();
  render(
    <StorageProvider full={false} images={allImages}>
      <MediaPickerPanel
        weddingId={weddingId}
        category="logo"
        images={allImages}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    </StorageProvider>,
  );

  expect(
    screen
      .getByRole('tablist', { name: 'Image source' })
      .getAttribute('data-variant'),
  ).toBe('default');
  expect(screen.getByRole('heading', { name: 'Gallery Images' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Wedding Logo' })).toBeTruthy();
  expect(
    screen.queryByRole('heading', { name: 'Private AI References' }),
  ).toBeNull();

  // PNG gallery + SVG logo + WebP logo are compatible with logo; JPEG hero and AI ref are excluded.
  expect(screen.getByRole('button', { name: /gallery 1/i })).toBeTruthy();
  expect(screen.getByRole('button', { name: /logo 3/i })).toBeTruthy();
  expect(screen.getByRole('button', { name: /logo 4/i })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /hero 2/i })).toBeNull();
  expect(screen.queryByRole('button', { name: /ai reference 5/i })).toBeNull();

  const tile = screen.getByRole('button', { name: /logo 3/i });
  expect(tile.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(tile);
  expect(tile.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('1 selected')).toBeTruthy();

  const useButton = screen.getByRole('button', { name: 'Use image' });
  expect(useButton.hasAttribute('disabled')).toBe(false);
  fireEvent.click(useButton);
  expect(onConfirm).toHaveBeenCalledWith([svgLogo]);
});

it('excludes SVG logos for photo targets and supports multi-select within remaining slots even at full quota', () => {
  const onConfirm = vi.fn();
  render(
    <StorageProvider full images={allImages}>
      <MediaPickerPanel
        weddingId={weddingId}
        category="gallery"
        images={allImages}
        exclude={[pngGallery.id]}
        multiple
        maxSelect={2}
        full
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    </StorageProvider>,
  );

  // SVG logo excluded for photo targets; pngGallery excluded as duplicate.
  expect(screen.queryByRole('button', { name: /logo 3/i })).toBeNull();
  expect(screen.queryByRole('button', { name: /gallery 1/i })).toBeNull();

  // JPEG hero and WebP logo remain selectable even at full 50 MB quota.
  const heroTile = screen.getByRole('button', { name: /hero 2/i });
  const webpTile = screen.getByRole('button', { name: /logo 4/i });
  fireEvent.click(heroTile);
  fireEvent.click(webpTile);

  expect(screen.getByText('2 of 2 slots selected')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Use 2 images' }));
  expect(onConfirm).toHaveBeenCalledWith([jpgHero, webpLogo]);
});

it('defers logo replacement until Cover & quote save and keeps old logo on cancel', async () => {
  mockSaveContent.mockResolvedValue(null);
  const uploadedLogoId = crypto.randomUUID();
  vi.spyOn(client, 'uploadMedia').mockResolvedValueOnce({
    id: uploadedLogoId,
    url: '/uploaded-logo.svg',
    remaining_bytes: 1000,
  });

  render(
    <StorageProvider full={false} images={[svgLogo, webpLogo]}>
      <HeroBrandingSection
        media={{
          weddingId,
          urls: { [svgLogo.id]: svgLogo.url, [webpLogo.id]: webpLogo.url },
        }}
        data={{
          quote: null,
          hero_media_id: null,
          logo_media_id: svgLogo.id,
          og_image_media_id: null,
          logo_adapt_monochrome: false,
        }}
      />
    </StorageProvider>,
  );

  // Open Replace logo picker, select webpLogo, then cancel — must not save or change draft.
  fireEvent.click(screen.getByRole('button', { name: 'Replace logo' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: /logo 4/i }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(mockSaveContent).not.toHaveBeenCalled();

  // Reopen Replace logo, select webpLogo and confirm Use image — still must not save until Cover save.
  fireEvent.click(screen.getByRole('button', { name: 'Replace logo' }));
  const reopened = screen.getByRole('dialog');
  fireEvent.click(within(reopened).getByRole('button', { name: /logo 4/i }));
  fireEvent.click(within(reopened).getByRole('button', { name: 'Use image' }));
  expect(mockSaveContent).not.toHaveBeenCalled();

  // Clicking Save Cover & quote persists logo_media_id.
  fireEvent.click(screen.getByRole('button', { name: 'Save Cover & quote' }));
  await screen.findByText('Cover & quote saved');
  expect(mockSaveContent).toHaveBeenCalledWith(
    weddingId,
    expect.objectContaining({ logo_media_id: webpLogo.id }),
  );

  // Remove detaches only this placement on next save without calling deleteMedia.
  const del = vi.spyOn(client, 'deleteMedia');
  fireEvent.click(screen.getByRole('button', { name: 'Remove logo' }));
  expect(del).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save Cover & quote' }));
  await vi.waitFor(() => {
    expect(mockSaveContent).toHaveBeenLastCalledWith(
      weddingId,
      expect.objectContaining({ logo_media_id: null }),
    );
  });
});

it('shows every affected placement in Delete permanently AlertDialog before deleting', async () => {
  const del = vi.spyOn(client, 'deleteMedia').mockResolvedValueOnce(undefined);
  const uses = [
    { id: 'hero', label: 'Hero photo' },
    { id: 'og_image', label: 'Social preview' },
  ];
  render(
    <DeleteMedia
      weddingId={weddingId}
      id={pngGallery.id}
      label="gallery 1"
      uses={uses}
    />,
  );

  fireEvent.click(
    screen.getByRole('button', { name: 'Delete gallery 1 permanently' }),
  );
  const dialog = screen.getByRole('alertdialog');
  expect(within(dialog).getByText(/Hero photo/)).toBeTruthy();
  expect(within(dialog).getByText(/Social preview/)).toBeTruthy();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(del).not.toHaveBeenCalled();

  fireEvent.click(
    screen.getByRole('button', { name: 'Delete gallery 1 permanently' }),
  );
  const confirmDialog = screen.getByRole('alertdialog');
  fireEvent.click(
    within(confirmDialog).getByRole('button', { name: 'Delete permanently' }),
  );
  await vi.waitFor(() => {
    expect(del).toHaveBeenCalledWith({ weddingId }, pngGallery.id, [
      'hero',
      'og_image',
    ]);
  });
});

it('uploads in Upload tab, switches to Saved Images, and keeps the file available on cancel', async () => {
  const uploadedId = crypto.randomUUID();
  vi.spyOn(client, 'uploadMedia').mockResolvedValueOnce({
    id: uploadedId,
    url: '/new-logo.svg',
    remaining_bytes: 50000,
  });
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const { container } = render(
    <StorageProvider full={false} images={[svgLogo]}>
      <MediaPickerPanel
        weddingId={weddingId}
        category="logo"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    </StorageProvider>,
  );

  fireEvent.click(screen.getByRole('tab', { name: 'Upload' }));
  const input = container.querySelector('input[type="file"]')!;
  fireEvent.change(input, {
    target: {
      files: [new File(['<svg/>'], 'brand.svg', { type: 'image/svg+xml' })],
    },
  });

  const uploadedTile = await screen.findByRole('button', {
    name: /brand\.svg/i,
  });
  expect(uploadedTile.getAttribute('aria-pressed')).toBe('true');

  // Cancelling keeps the uploaded file available without confirming placement.
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledOnce();
  expect(onConfirm).not.toHaveBeenCalled();
});

it('exposes named accessible controls for agents in the media picker', () => {
  render(
    <StorageProvider full={false} images={allImages}>
      <MediaPickerPanel
        weddingId={weddingId}
        category="hero"
        images={allImages}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    </StorageProvider>,
  );
  const agent = createAgent();
  const names = expectNamedControls(agent);
  expect(names).toContain('Use image');
  expect(names).toContain('Cancel');
});
