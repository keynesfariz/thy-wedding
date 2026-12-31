// @vitest-environment jsdom
import { Activity } from 'react';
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
import { StorageProvider } from '@/components/media-upload';
import { HeroBrandingSection } from '@/components/content/stories';
import { PhotoGallerySection } from '@/components/content/sections';
import { gallery, maxGalleryPhotos } from '@/lib/content/schema';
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
const jpgPhoto: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/hero.jpg',
  label: 'sunset.jpg',
  category: 'hero',
  mime_type: 'image/jpeg',
  uses: [],
};
const pngPhoto: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/garden.png',
  label: 'garden.png',
  category: 'gallery',
  mime_type: 'image/png',
  uses: [],
};
const webpLogo: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/crest.webp',
  label: 'crest.webp',
  category: 'logo',
  mime_type: 'image/webp',
  uses: [],
};
const svgLogo: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/mark.svg',
  label: 'mark.svg',
  category: 'logo',
  mime_type: 'image/svg+xml',
  uses: [],
};
const aiRef: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/private.png',
  label: 'moodboard.png',
  category: 'ai_reference',
  mime_type: 'image/png',
  uses: [],
};
const allImages = [jpgPhoto, pngPhoto, webpLogo, svgLogo, aiRef];

it('lets Hero and social sharing reuse photo-compatible images, defers save, and keeps cancelled uploads reusable', async () => {
  mockSaveContent.mockResolvedValue(null);
  const uploadedId = crypto.randomUUID();
  vi.spyOn(client, 'uploadMedia').mockResolvedValueOnce({
    id: uploadedId,
    url: '/beach.webp',
    remaining_bytes: 50000,
  });

  render(
    <StorageProvider full={false} images={allImages}>
      <HeroBrandingSection
        media={{
          weddingId,
          urls: { [jpgPhoto.id]: jpgPhoto.url },
        }}
        data={{
          quote: null,
          hero_media_id: jpgPhoto.id,
          og_image_media_id: null,
          logo_media_id: null,
          logo_adapt_monochrome: false,
        }}
      />
    </StorageProvider>,
  );

  // Hero has thumbnail + Replace + Remove; social preview has empty upload target.
  expect(
    screen.getByRole('button', { name: 'Replace hero photo' }),
  ).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Remove hero photo' }),
  ).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Choose or upload social preview' }),
  ).toBeTruthy();

  // Open Replace hero photo: excludes current hero, SVG logo, and private AI reference.
  fireEvent.click(screen.getByRole('button', { name: 'Replace hero photo' }));
  const dialog = screen.getByRole('dialog', { name: 'Select hero photo' });
  expect(
    within(dialog).queryByRole('button', { name: /sunset\.jpg/i }),
  ).toBeNull();
  expect(
    within(dialog).queryByRole('button', { name: /mark\.svg/i }),
  ).toBeNull();
  expect(
    within(dialog).queryByRole('button', { name: /moodboard\.png/i }),
  ).toBeNull();
  expect(
    within(dialog).getByRole('button', { name: /garden\.png/i }),
  ).toBeTruthy();
  expect(
    within(dialog).getByRole('button', { name: /crest\.webp/i }),
  ).toBeTruthy();

  // Upload a new photo then Cancel — hero draft unchanged, file stays reusable in library.
  fireEvent.click(within(dialog).getByRole('tab', { name: 'Upload' }));
  const input = dialog.querySelector('input[type="file"]')!;
  fireEvent.change(input, {
    target: {
      files: [new File(['x'], 'beach.webp', { type: 'image/webp' })],
    },
  });
  await within(dialog).findByRole('button', { name: /beach\.webp/i });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(mockSaveContent).not.toHaveBeenCalled();

  // Reopen for social preview: newly uploaded beach.webp is reusable.
  fireEvent.click(
    screen.getByRole('button', { name: 'Choose or upload social preview' }),
  );
  const ogDialog = screen.getByRole('dialog', {
    name: 'Select social preview',
  });
  fireEvent.click(
    within(ogDialog).getByRole('button', { name: /beach\.webp/i }),
  );
  fireEvent.click(within(ogDialog).getByRole('button', { name: 'Use image' }));
  expect(mockSaveContent).not.toHaveBeenCalled();

  // Save Cover & quote persists hero and social preview together.
  fireEvent.click(screen.getByRole('button', { name: 'Save Cover & quote' }));
  await screen.findByText('Cover & quote saved');
  expect(mockSaveContent).toHaveBeenCalledWith(
    weddingId,
    expect.objectContaining({
      hero_media_id: jpgPhoto.id,
      og_image_media_id: uploadedId,
    }),
  );
});

function confirmRemoval() {
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Remove',
    }),
  );
}

it.each([
  ['Open full-size preview', 'dialog'],
  ['Remove photo 1', 'alertdialog'],
])('closes %s when navigation hides the gallery', (name, role) => {
  const galleryItems = [
    { id: crypto.randomUUID(), media_id: jpgPhoto.id, caption: 'Initial' },
  ];
  const view = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <StorageProvider full images={allImages}>
        <PhotoGallerySection
          media={{ weddingId, urls: { [jpgPhoto.id]: jpgPhoto.url } }}
          galleryItems={galleryItems}
        />
      </StorageProvider>
    </Activity>
  );
  const { rerender } = render(view('visible'));
  fireEvent.click(screen.getByRole('button', { name }));
  expect(screen.getByRole(role)).toBeTruthy();
  rerender(view('hidden'));
  rerender(view('visible'));
  expect(screen.queryByRole(role)).toBeNull();
  expect(screen.getByLabelText('Caption')).toHaveProperty('value', 'Initial');
});

it('supports Photo Gallery multi-select, excludes duplicates, preserves order and pending captions, and frees slots on Remove', async () => {
  mockSaveContent.mockResolvedValue(null);
  const firstItemId = crypto.randomUUID();

  render(
    <StorageProvider full images={allImages}>
      <PhotoGallerySection
        media={{
          weddingId,
          urls: {
            [jpgPhoto.id]: jpgPhoto.url,
            [pngPhoto.id]: pngPhoto.url,
            [webpLogo.id]: webpLogo.url,
          },
        }}
        galleryItems={[
          { id: firstItemId, media_id: jpgPhoto.id, caption: 'Initial' },
        ]}
      />
    </StorageProvider>,
  );

  // Edit pending caption before opening picker — choosing photos must NOT save or overwrite it.
  const captionInput = screen.getByLabelText('Caption');
  fireEvent.change(captionInput, { target: { value: 'Pending sunset' } });
  expect(screen.getByText(`1 of ${maxGalleryPhotos} photos`)).toBeTruthy();

  // Open picker at full 50 MB quota: compatible saved images remain reusable, duplicates/SVG/AI refs excluded.
  fireEvent.click(screen.getByRole('button', { name: 'Add gallery photos' }));
  const dialog = screen.getByRole('dialog');
  expect(
    within(dialog).getByText(`${maxGalleryPhotos - 1} slots remaining`),
  ).toBeTruthy();
  expect(
    within(dialog).queryByRole('button', { name: /sunset\.jpg/i }),
  ).toBeNull();
  expect(
    within(dialog).queryByRole('button', { name: /mark\.svg/i }),
  ).toBeNull();
  expect(
    within(dialog).queryByRole('button', { name: /moodboard\.png/i }),
  ).toBeNull();

  // Select two images: checkmarks, count, and matching Use 2 images button.
  const gardenTile = within(dialog).getByRole('button', {
    name: /garden\.png/i,
  });
  const crestTile = within(dialog).getByRole('button', {
    name: /crest\.webp/i,
  });
  fireEvent.click(gardenTile);
  fireEvent.click(crestTile);
  expect(gardenTile.getAttribute('aria-pressed')).toBe('true');
  expect(crestTile.getAttribute('aria-pressed')).toBe('true');
  expect(
    within(dialog).getByText(`2 of ${maxGalleryPhotos - 1} slots selected`),
  ).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Use 2 images' }));

  // Must NOT auto-save; order and pending caption are preserved.
  expect(mockSaveContent).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Caption')).toHaveProperty(
    'value',
    'Pending sunset',
  );
  expect(screen.getByLabelText('Caption')).toHaveProperty('rows', 3);
  expect(expectNamedControls(createAgent())).toContain('Move photo later');
  fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));
  expect(screen.getByLabelText('Caption')).toHaveProperty('value', '');

  // Remove photo 2 detaches only that placement without calling deleteMedia and frees a slot.
  const del = vi.spyOn(client, 'deleteMedia');
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 2' }));
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Cancel',
    }),
  );
  expect(screen.getByText('3 of 20 photos')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 2' }));
  confirmRemoval();
  expect(del).not.toHaveBeenCalled();
  expect(screen.getByText(`2 of ${maxGalleryPhotos} photos`)).toBeTruthy();

  // Save Gallery submits remaining items in order with pending caption intact.
  fireEvent.click(screen.getByRole('button', { name: 'Save Gallery' }));
  await screen.findByText('Gallery saved');
  expect(mockSaveContent).toHaveBeenCalledWith(weddingId, {
    gallery_items: [
      { id: firstItemId, media_id: jpgPhoto.id, caption: 'Pending sunset' },
      expect.objectContaining({ media_id: webpLogo.id }),
    ],
  });
});

it('enforces Photo Gallery capacity limit and frees a slot when a photo is removed', () => {
  const filled = Array.from({ length: maxGalleryPhotos }, () => ({
    id: crypto.randomUUID(),
    media_id: crypto.randomUUID(),
  }));

  render(
    <StorageProvider full={false} images={[jpgPhoto, pngPhoto]}>
      <PhotoGallerySection
        media={{ weddingId, urls: {} }}
        galleryItems={filled}
      />
    </StorageProvider>,
  );

  const addButton = screen.getByRole('button', { name: 'Add gallery photos' });
  expect(addButton.hasAttribute('disabled')).toBe(true);
  expect(screen.getByText(/Gallery full/i)).toBeTruthy();

  // Removing one photo frees 1 slot.
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
  confirmRemoval();
  expect(addButton.hasAttribute('disabled')).toBe(false);

  fireEvent.click(addButton);
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('1 slot remaining')).toBeTruthy();

  const firstTile = within(dialog).getByRole('button', {
    name: /sunset\.jpg/i,
  });
  const secondTile = within(dialog).getByRole('button', {
    name: /garden\.png/i,
  });
  fireEvent.click(firstTile);
  expect(within(dialog).getByText('1 of 1 slot selected')).toBeTruthy();
  expect(secondTile.hasAttribute('disabled')).toBe(true);
});

it('rejects invalid formats in the picker Upload tab without calling uploadMedia', () => {
  const upload = vi.spyOn(client, 'uploadMedia');
  render(
    <StorageProvider full={false} images={[]}>
      <PhotoGallerySection media={{ weddingId, urls: {} }} galleryItems={[]} />
    </StorageProvider>,
  );

  fireEvent.click(
    screen.getByRole('button', { name: 'Choose or upload gallery photos' }),
  );
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByRole('tab', { name: 'Upload' }));
  const input = dialog.querySelector('input[type="file"]')!;
  fireEvent.change(input, {
    target: {
      files: [new File(['<svg/>'], 'bad.svg', { type: 'image/svg+xml' })],
    },
  });

  expect(upload).not.toHaveBeenCalled();
  expect(
    within(dialog).getByText('Use JPG, PNG, or WebP up to 5 MB.'),
  ).toBeTruthy();
});

it('keeps multi-file upload progress on the Upload tab and stops if storage fills mid-batch', async () => {
  const firstId = crypto.randomUUID();
  const upload = vi.spyOn(client, 'uploadMedia').mockResolvedValueOnce({
    id: firstId,
    url: '/first.png',
    remaining_bytes: 0,
  });

  render(
    <StorageProvider full={false} images={[]}>
      <PhotoGallerySection media={{ weddingId, urls: {} }} galleryItems={[]} />
    </StorageProvider>,
  );

  fireEvent.click(
    screen.getByRole('button', { name: 'Choose or upload gallery photos' }),
  );
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByRole('tab', { name: 'Upload' }));
  const input = dialog.querySelector('input[type="file"]')!;
  fireEvent.change(input, {
    target: {
      files: [
        new File(['a'], 'a.png', { type: 'image/png' }),
        new File(['b'], 'b.png', { type: 'image/png' }),
      ],
    },
  });

  await within(dialog).findByText('Storage full');
  expect(upload).toHaveBeenCalledTimes(1);
  // First uploaded photo is already selected and ready to use.
  expect(
    within(dialog)
      .getByRole('button', { name: 'Use image' })
      .hasAttribute('disabled'),
  ).toBe(false);
});

it('enforces maxGalleryPhotos in the gallery Zod schema', () => {
  const overLimit = Array.from({ length: maxGalleryPhotos + 1 }, () => ({
    id: crypto.randomUUID(),
    media_id: crypto.randomUUID(),
  }));
  expect(gallery.safeParse(overLimit).success).toBe(false);
  expect(gallery.safeParse(overLimit.slice(0, maxGalleryPhotos)).success).toBe(
    true,
  );
});

it('exposes named accessible controls for agents in Photo Gallery', () => {
  render(
    <StorageProvider full={false} images={[jpgPhoto]}>
      <PhotoGallerySection media={{ weddingId, urls: {} }} galleryItems={[]} />
    </StorageProvider>,
  );
  const agent = createAgent();
  const names = expectNamedControls(agent);
  expect(names).toContain('Choose or upload gallery photos');
  expect(names).toContain('Save Gallery');
});
