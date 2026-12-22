import { recordApiResponse } from './diagnostics';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { expect } from '@playwright/test';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';
test('storage tracks uploaded and removed wedding logos', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page
    .getByRole('link', { name: 'Manage media' })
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
  await page.getByRole('link', { name: 'Content & Layout' }).click();
  await page.getByRole('button', { name: 'Detach logo' }).click();
  await expect(page.getByRole('button', { name: 'Detach logo' })).toBeHidden();
  await page
    .getByRole('button', { name: 'Choose hero photo from library' })
    .click();
  await expect(page.getByText(/No compatible images available/)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Choose logo from library' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /logo 1/i })
    .click();
  await expect(page.getByRole('button', { name: 'Detach logo' })).toBeVisible();
  await page.getByRole('link', { name: 'Manage media' }).click();
  await page.getByRole('tab', { name: /^Saved Images/ }).click();
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Wedding logo' }),
  ).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete logo' }).click();
  await expect(meter).toContainText('0.0 / 50 MB');
});
test('full storage blocks uploads and shows category totals', async ({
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
  await expect(page.locator('aside').getByRole('alert')).toContainText(
    'gallery · 45.0 MB',
  );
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
  await page.goto(page.url().replace('/media', '/content'));
  await page
    .getByRole('button', { name: 'Choose hero photo from library' })
    .click();
  await expect(
    page
      .getByRole('dialog')
      .getByRole('button', { name: /^gallery [0-9]+ Unused$/i }),
  ).toBeEnabled();
  await expect(page.getByRole('dialog').locator('img')).toHaveCount(1);
});
test('reuses one image across sections and confirms every placement before deleting', async ({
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
  await page.getByRole('link', { name: 'Content & Layout' }).click();
  for (const field of ['hero photo', 'social preview']) {
    await button('Choose ' + field + ' from library').click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /gallery 1/i })
      .click();
    await expect(button('Detach ' + field)).toBeVisible();
  }
  await button('Save Cover & quote').click();
  await expect(page.getByText('Cover & quote saved')).toBeVisible();
  const quote = page.getByLabel('Quote', { exact: true });
  await quote.fill('Unfinished draft');
  await page.getByRole('link', { name: 'Manage media' }).click();
  const card = page.getByRole('article');
  await expect(card).toContainText('Used in 2 places');
  await expect(card.getByRole('listitem')).toHaveText([
    'Hero photo',
    'Social preview',
  ]);
  let message = '';
  page.once('dialog', async (d) => {
    message = d.message();
    await d.dismiss();
  });
  await button('Delete gallery 1').click();
  expect(message).toContain('Hero photo, Social preview');
  await expect(card).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await button('Delete gallery 1').click();
  await expect(page.getByText('Saved images (0)')).toBeVisible();
  await page.getByRole('link', { name: 'Content & Layout' }).click();
  await expect(button('Save Cover & quote')).toBeVisible();
  await expect(button('Detach hero photo')).toBeHidden();
  await expect(button('Detach social preview')).toBeHidden();
  await expect(quote).toHaveValue('Unfinished draft');
});
