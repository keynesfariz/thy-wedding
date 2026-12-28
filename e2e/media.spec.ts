import { recordApiResponse } from './diagnostics';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { expect } from '@playwright/test';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

test('defers logo replacement until save, keeps cancelled uploads reusable, and deletes permanently with impact warning', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page
    .locator('aside')
    .getByRole('link', { name: /Storage/i })
    .click({ timeout: 5000 });
  const hostile = await page.request
    .post('/api/media/logo', {
      multipart: {
        weddingId: page.url().split('/').at(-2)!,
        file: {
          name: 'bad.svg',
          mimeType: 'image/svg+xml',
          buffer: Buffer.from('<svg><script/></svg>'),
        },
      },
    })
    .then(recordApiResponse);
  expect(hostile.status()).toBe(400);

  // Upload first logo in Media Library — counts toward quota immediately, does NOT assign active logo yet.
  await page.getByRole('tab', { name: 'Upload Media' }).click();
  const choose = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Upload logo' }).click();
  await (
    await choose
  ).setFiles({
    name: 'mark.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg><path d="M0 0' + 'h1v1'.repeat(20000) + 'Z"/></svg>',
    ),
  });
  const meter = page.locator('aside');
  await expect(meter).toContainText('0.1 / 50 MB');
  await page.getByRole('tab', { name: /^Saved Images/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Wedding Logo' }),
  ).toBeVisible();
  await expect(page.getByRole('article')).toContainText('Unused');

  // Open editor: logo is still unassigned until chosen and saved.
  await page.getByRole('link', { name: 'Hero & Branding' }).click();
  await page
    .getByRole('button', { name: 'Choose or upload hero photo' })
    .click();
  await expect(page.getByText(/No compatible images available/)).toBeVisible();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel' })
    .click();

  await page.getByRole('button', { name: 'Choose or upload logo' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /logo 1/i }).click();
  await expect(dialog.getByText('1 selected')).toBeVisible();
  await dialog.getByRole('button', { name: 'Use image' }).click();
  await page.getByRole('button', { name: 'Save Cover & quote' }).click();
  await expect(page.getByText('Cover & quote saved')).toBeVisible();

  // Replace logo via picker Upload tab, then cancel — old logo stays active and new file stays in library.
  await page.getByRole('button', { name: 'Replace logo' }).click();
  const replaceDialog = page.getByRole('dialog');
  await replaceDialog.getByRole('tab', { name: 'Upload' }).click();
  const chooseSecond = page.waitForEvent('filechooser');
  await replaceDialog.getByRole('button', { name: 'Upload logo' }).click();
  await (
    await chooseSecond
  ).setFiles({
    name: 'alt.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg><circle cx="4" cy="4" r="3"/></svg>'),
  });
  await expect(
    replaceDialog.getByRole('button', { name: /alt\.svg/i }),
  ).toBeVisible();
  await replaceDialog.getByRole('button', { name: 'Cancel' }).click();

  // Remove detaches only this placement on save; file remains in library.
  await page.getByRole('button', { name: 'Remove logo' }).click();
  await page.getByRole('button', { name: 'Save Cover & quote' }).click();
  await expect(page.getByText('Cover & quote saved')).toBeVisible();

  await page
    .locator('aside')
    .getByRole('link', { name: /Storage/i })
    .click();
  await page.getByRole('tab', { name: /^Saved Images/ }).click();
  await expect(page.getByRole('article')).toHaveCount(2);

  // Permanently delete both logos via AlertDialog and verify quota release.
  for (const name of [
    'Delete logo 1 permanently',
    'Delete logo 2 permanently',
  ]) {
    await page.getByRole('button', { name }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete permanently' })
      .click();
  }
  await expect(meter).toContainText('0.0 / 50 MB');
});

test('full storage blocks uploads, groups private AI references separately, and allows saved image reuse', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const id = page.url().split('/').at(-1)!;
  const admin = createSupabaseAdminClient();
  await admin
    .from('media_assets')
    .insert(
      Array.from({ length: 10 }, (_, i) => ({
        wedding_id: id,
        bucket_id: i === 1 ? 'design-references' : 'wedding-media',
        category: i === 1 ? 'ai_reference' : 'gallery',
        status: i < 2 ? 'ready' : 'pending',
        storage_path: id + '/' + i,
        mime_type: 'image/png',
        size_bytes: 5242880,
      })),
    )
    .throwOnError();
  await page.goto(page.url() + '/media');
  await expect(
    page.locator('aside').getByRole('link', { name: /Storage/i }),
  ).toContainText('50.0 / 50 MB');
  await expect(
    page.getByRole('heading', { name: 'Gallery Images' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Private AI References' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('article')
      .filter({ hasText: 'private AI reference' })
      .getByRole('link'),
  ).toHaveCount(0);
  await page.getByRole('tab', { name: 'Upload Media' }).click();
  await expect(
    page.getByRole('button', { name: 'Upload logo' }),
  ).toBeDisabled();
  await page.goto(page.url().replace('/media', '/hero'));
  await page
    .getByRole('button', { name: 'Choose or upload hero photo' })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('button', { name: /^gallery [0-9]+ Unused$/i }),
  ).toBeEnabled();
  await expect(dialog.locator('img')).toHaveCount(1);
});

test('reuses one image across sections and confirms every placement before permanent deletion', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const url = page.url();
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await page.goto(url + '/media');
  await page.getByRole('tab', { name: 'Upload Media' }).click();
  const chooser = page.waitForEvent('filechooser');
  await button('Upload images').click();
  const { default: sharp } = await import('sharp');
  const buffer = await sharp({
    create: { width: 32, height: 32, channels: 3, background: 'green' },
  })
    .png()
    .toBuffer();
  await (
    await chooser
  ).setFiles({ name: 'green.png', mimeType: 'image/png', buffer });
  await page.getByRole('tab', { name: /^Saved Images/ }).click();
  await expect(page.getByRole('article')).toContainText('Unused');
  await page.getByRole('link', { name: 'Hero & Branding' }).click();
  for (const field of ['hero photo', 'social preview']) {
    await button('Choose or upload ' + field).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: /gallery 1/i }).click();
    await dialog.getByRole('button', { name: 'Use image' }).click();
    await expect(button('Remove ' + field)).toBeVisible();
  }
  await button('Save Cover & quote').click();
  await expect(page.getByText('Cover & quote saved')).toBeVisible();

  const quote = page.getByLabel('Quote', { exact: true });
  await quote.fill('Unfinished draft');
  await page
    .locator('aside')
    .getByRole('link', { name: /Storage/i })
    .click();
  const card = page.getByRole('article');
  await expect(card).toContainText('Used in 2 places');
  await expect(card.getByRole('listitem')).toHaveText([
    'Hero photo',
    'Social preview',
  ]);

  // Cancel permanent delete after inspecting affected placements.
  await button('Delete gallery 1 permanently').click();
  const alert = page.getByRole('alertdialog');
  await expect(alert).toContainText('Hero photo');
  await expect(alert).toContainText('Social preview');
  await alert.getByRole('button', { name: 'Cancel' }).click();
  await expect(card).toBeVisible();

  // Confirm permanent delete.
  await button('Delete gallery 1 permanently').click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete permanently' })
    .click();
  await expect(page.getByText('Saved images (0)')).toBeVisible();
  await page.getByRole('link', { name: 'Hero & Branding' }).click();
  await expect(button('Save Cover & quote')).toBeVisible();
  await expect(button('Remove hero photo')).toBeHidden();
  await expect(button('Remove social preview')).toBeHidden();
  await expect(quote).toHaveValue('Unfinished draft');
});
