import sharp from 'sharp';
import { expect } from '@playwright/test';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

async function pngBuffer(background: string) {
  return sharp({
    create: { width: 48, height: 48, channels: 3, background },
  })
    .png()
    .toBuffer();
}

test('chooses Hero, sharing, and multi-select Photo Gallery images with cancel safety and pending caption preservation', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const weddingUrl = page.url();

  // Upload three photos into the Wedding Media Library first.
  await page.goto(weddingUrl + '/media');
  await page.getByRole('tab', { name: 'Upload Media' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page
    .getByRole('button', { name: 'Upload images', exact: true })
    .click();
  await (
    await chooser
  ).setFiles([
    {
      name: 'ceremony.png',
      mimeType: 'image/png',
      buffer: await pngBuffer('navy'),
    },
    {
      name: 'reception.png',
      mimeType: 'image/png',
      buffer: await pngBuffer('teal'),
    },
    {
      name: 'portraits.png',
      mimeType: 'image/png',
      buffer: await pngBuffer('maroon'),
    },
  ]);
  await page.getByRole('tab', { name: /^Saved Images/ }).click();
  await expect(page.getByRole('article')).toHaveCount(3);

  // Hero & Branding: pick Hero and Social preview, upload a new image and cancel — file remains reusable.
  await page.goto(weddingUrl + '/hero');
  await page
    .getByRole('button', { name: 'Choose or upload hero photo' })
    .click();
  const heroDialog = page.getByRole('dialog', { name: 'Select hero photo' });
  await heroDialog.getByRole('button', { name: /gallery 1/i }).click();
  await heroDialog.getByRole('button', { name: 'Use image' }).click();
  await expect(
    page.getByRole('button', { name: 'Replace hero photo' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Replace hero photo' }).click();
  const cancelDialog = page.getByRole('dialog', { name: 'Select hero photo' });
  await cancelDialog.getByRole('tab', { name: 'Upload' }).click();
  const altChooser = page.waitForEvent('filechooser');
  await cancelDialog.getByRole('button', { name: 'Upload image' }).click();
  await (
    await altChooser
  ).setFiles({
    name: 'sunset.png',
    mimeType: 'image/png',
    buffer: await pngBuffer('orange'),
  });
  await expect(
    cancelDialog.getByRole('button', { name: /sunset\.png/i }),
  ).toBeVisible();
  await cancelDialog.getByRole('button', { name: 'Cancel' }).click();

  // Use the cancelled upload for social preview without losing it.
  await page
    .getByRole('button', { name: 'Choose or upload social preview' })
    .click();
  const ogDialog = page.getByRole('dialog', { name: 'Select social preview' });
  await ogDialog.getByRole('button', { name: /sunset\.png|hero \d+/i }).click();
  await ogDialog.getByRole('button', { name: 'Use image' }).click();

  await page.getByRole('button', { name: 'Save Cover & quote' }).click();
  await expect(page.getByText('Cover & quote saved')).toBeVisible();

  // Photo Gallery: pick one photo, write a pending caption, then multi-select two more without saving captions.
  await page.goto(weddingUrl + '/gallery');
  await page
    .getByRole('button', { name: 'Choose or upload gallery photos' })
    .click();
  const firstGalleryDialog = page.getByRole('dialog', {
    name: 'Select gallery photos',
  });
  await expect(
    firstGalleryDialog.getByText('20 slots remaining'),
  ).toBeVisible();
  await firstGalleryDialog.getByRole('button', { name: /gallery 1/i }).click();
  await firstGalleryDialog.getByRole('button', { name: 'Use image' }).click();

  const captions = page.getByLabel('Caption', { exact: true });
  await expect(captions).toHaveCount(1);
  await captions.first().fill('First look');

  await page.getByRole('button', { name: 'Add gallery photos' }).click();
  const multiDialog = page.getByRole('dialog', {
    name: 'Select gallery photos',
  });
  await expect(multiDialog.getByText('19 slots remaining')).toBeVisible();
  // Already-placed photo is excluded as a duplicate.
  await expect(
    multiDialog.getByRole('button', { name: /gallery 1/i }),
  ).toHaveCount(0);
  await multiDialog.getByRole('button', { name: /gallery 2/i }).click();
  await multiDialog.getByRole('button', { name: /gallery 3/i }).click();
  await expect(multiDialog.getByText('2 of 19 slots selected')).toBeVisible();
  await multiDialog.getByRole('button', { name: 'Use 2 images' }).click();

  // Pending caption and order preserved without premature save.
  await expect(captions).toHaveValue('First look');
  const grid = page.getByRole('region', { name: 'Gallery photos' });
  const inspector = page.getByRole('region', { name: 'Photo inspector' });
  await expect(inspector).toHaveCSS('position', 'sticky');
  await expect(inspector).toHaveCSS('top', '80px');
  await expect(inspector).toHaveCSS('width', '304px');
  await expect(grid).toHaveCSS('grid-template-columns', /^(\S+px ){3}\S+px$/);
  const first = grid.getByRole('button', { name: 'Select photo 1' });
  const third = grid.getByRole('button', { name: 'Select photo 3' });
  await expect(first).toHaveCSS('aspect-ratio', '1 / 1');
  await expect(first.getByTitle('First look')).toBeVisible();
  const preview = inspector.getByRole('button', {
    name: 'Open full-size preview',
  });
  await expect(preview).toHaveCSS('aspect-ratio', '4 / 3');
  await preview.click();
  const lightbox = page.getByRole('dialog', { name: 'Photo 1 preview' });
  await expect(lightbox.getByRole('img', { name: 'First look' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(preview).toBeFocused();

  await first.dragTo(third);
  await expect(third).toHaveAttribute('aria-pressed', 'true');
  await expect(captions).toHaveValue('First look');
  await inspector.getByRole('button', { name: 'Previous photo' }).click();
  await inspector.getByRole('button', { name: 'Remove photo 2' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Remove' })
    .click();
  await expect(page.getByText('2 of 20 photos')).toBeVisible();
  await expect(page.getByText('18 slots remaining')).toBeVisible();

  await page.getByRole('button', { name: 'Save Gallery' }).click();
  await expect(page.getByText('Gallery saved')).toBeVisible();
  await page.reload();
  await expect(page.getByText('2 of 20 photos')).toBeVisible();
  await expect(captions).toHaveValue('');
  await inspector.getByRole('button', { name: 'Next photo' }).click();
  await expect(captions).toHaveValue('First look');

  // Check zero horizontal overflow on narrow mobile viewport.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(inspector).toHaveCSS('position', 'static');
  await first.press('Enter');
  await expect(captions).toHaveValue('');
  await inspector
    .getByRole('button', { name: 'Move photo later' })
    .press('Enter');
  await expect(first.getByTitle('First look')).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
