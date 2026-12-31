import { createSupabaseAdminClient } from '../lib/supabase/admin';
import sharp from 'sharp';
import { randomBytes } from 'node:crypto';
import { expect } from '@playwright/test';
import { test } from './runtime';
import { seedSession, createWedding } from './setup';
test('saves a video, wishlist and scoped FAQs', async ({ page, baseURL }) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const field = (name: string) =>
    page.getByLabel(name, { exact: true }).filter({ visible: true });
  async function save(label: string) {
    await button('Save ' + label).click();
    await expect(
      page.getByText(label + ' saved', { exact: true }),
    ).toBeVisible();
  }
  await page.goto(wedding + '/video');
  await field('Video URL').fill('bad link');
  await button('Save Video').click();
  await expect(
    page.getByText('Enter an HTTPS link to a YouTube or Vimeo video.'),
  ).toBeVisible();
  await field('Video URL').fill('  https://vimeo.com/123/ab12cd34ef  ');
  await field('Placement').selectOption('both');
  await save('Video');
  await page.reload();
  await expect(field('Video URL')).toHaveValue(
    'https://player.vimeo.com/video/123?h=ab12cd34ef',
  );
  await expect(field('Placement')).toHaveValue('both');
  await button('Clear video').click();
  await expect(page.getByText('Video cleared', { exact: true })).toBeVisible();
  await page.reload();
  await expect(field('Video URL')).toHaveValue('');

  await page.goto(wedding + '/gifts');
  await button('Add account').click();
  const giftSheet = page.getByRole('dialog');
  await giftSheet.getByLabel(/Bank or e-wallet/).fill('Cash');
  await giftSheet.getByLabel(/Account holder/).fill('Sam');
  await giftSheet.getByLabel(/Account number/).fill('00123');
  await giftSheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(giftSheet).toBeHidden();
  await page.getByRole('tab', { name: 'Gift Registry' }).click();
  await button('Add gift').click();
  await giftSheet.getByLabel(/Gift category/).fill('Kitchen');
  await giftSheet.getByLabel(/Item name/).fill('Pot');
  await giftSheet.getByLabel(/Gift URL/).fill('https://shop.test/pot');
  await giftSheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(giftSheet).toBeHidden();
  await page.reload();
  await expect(page.getByText('Sam · 00123')).toBeVisible();
  await page.getByRole('tab', { name: 'Gift Registry' }).click();
  await page.getByRole('button', { name: 'Edit Pot' }).click();
  await expect(giftSheet.getByLabel(/Item name/)).toHaveValue('Pot');
  await giftSheet.getByRole('button', { name: 'Cancel' }).click();
  await expect(giftSheet).toBeHidden();

  await page.goto(wedding + '/faqs');
  await button('Add question').click();
  await field('Question').fill('What time?');
  await field('Answer').fill('At noon');
  const [occasion] = await field('Audience').selectOption({ index: 1 });
  await button('Save changes').click();
  await expect(
    page.getByRole('heading', { name: 'Add question' }),
  ).toBeHidden();
  await expect(page.getByText('What time?')).toBeVisible();
  await page.reload();
  await button('Edit What time?').click();
  await expect(field('Audience')).toHaveValue(occasion);
  await button('Cancel').click();
  await button('Delete What time?').click();
  const deleteDialog = page.getByRole('alertdialog');
  await deleteDialog.getByRole('button', { name: 'Delete question' }).click();
  await expect(deleteDialog).toBeHidden();
  await expect(page.getByRole('main').getByText('What time?')).toBeHidden();
  await page.reload();
  await expect(page.getByText('What time?')).toHaveCount(0);
});

test('resizes multiple gallery photos, saves order and keeps detached files', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/gallery');
  const image = await sharp(randomBytes(2200 * 180 * 3), {
    raw: { width: 2200, height: 180, channels: 3 },
  })
    .png()
    .toBuffer();
  await page
    .getByRole('button', { name: 'Choose or upload gallery photos' })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Upload' }).click();
  const choose = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Upload images' }).click();
  await (
    await choose
  ).setFiles(
    ['a.png', 'b.png'].map((name) => ({
      name,
      mimeType: 'image/png',
      buffer: image,
    })),
  );
  await expect(dialog.getByText('2 of 20 slots selected')).toBeVisible();
  await dialog.getByRole('button', { name: 'Use 2 images' }).click();
  const captions = page.getByLabel('Caption', { exact: true });
  await captions.fill('Beach');
  await page.getByRole('button', { name: 'Select photo 2' }).click();
  await captions.fill('Mountain');
  await page.getByRole('button', { name: 'Move photo earlier' }).click();
  await page.getByRole('button', { name: 'Save Gallery' }).click();
  await expect(page.getByText('Gallery saved', { exact: true })).toBeVisible();
  await page.reload();
  const preview = page.getByRole('img', { name: 'View photo 1' });
  await preview.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      preview.evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBe(2000);
  await expect(captions.first()).toHaveValue('Mountain');
  const meter = page.locator('aside');
  await expect(meter).not.toContainText('0.0 / 50 MB');
  for (let count = 1; count >= 0; count--) {
    await page
      .getByRole('button', { name: 'Remove photo 1', exact: true })
      .click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Remove' })
      .click();
    await expect(page.getByText(`${count} of 20 photos`)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Save Gallery' }).click();
  await expect(page.getByText('Gallery saved', { exact: true })).toBeVisible();
  await expect(meter).not.toContainText('0.0 / 50 MB');
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Save Gallery' }),
  ).toBeVisible();
  await expect(captions).toHaveCount(0);
});

async function upload(page: import('@playwright/test').Page, label: string) {
  await page
    .getByRole('button', { name: 'Choose or upload ' + label, exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Upload' }).click();
  const choose = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Upload image' }).click();
  await (
    await choose
  ).setFiles({
    name: 'portrait.png',
    mimeType: 'image/png',
    buffer: await sharp({
      create: { width: 10, height: 10, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer(),
  });
  await dialog.getByRole('button', { name: 'Use image' }).click();
  await expect(
    page.getByRole('button', { name: 'Remove ' + label, exact: true }),
  ).toBeVisible();
}
test('discarding a new entourage member keeps their unused portrait', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/entourage');
  await page.getByRole('button', { name: 'Add member' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Choose member photo' }).click();
  await sheet.getByRole('tab', { name: 'Upload' }).click();
  const choose = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: 'Upload image' }).click();
  await (
    await choose
  ).setFiles({
    name: 'portrait.png',
    mimeType: 'image/png',
    buffer: await sharp({
      create: { width: 10, height: 10, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer(),
  });
  await sheet.getByRole('button', { name: 'Use image' }).click();
  await expect(
    sheet.getByRole('button', { name: 'Remove member photo' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  const discardDialog = page.getByRole('alertdialog');
  await discardDialog.getByRole('button', { name: 'Discard changes' }).click();
  await expect(sheet).toBeHidden();
  await page
    .locator('aside')
    .getByRole('link', { name: /Storage/i })
    .click();
  await expect(page.getByRole('article')).toContainText('Unused');
});
test('saving Cover after detaching a photo sends no delete', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/hero');
  await upload(page, 'hero photo');
  const save = page.getByRole('button', { name: 'Save Cover & quote' });
  await save.click();
  await expect(page.getByText('Cover & quote saved')).toBeVisible();
  await page.reload();
  const button = page.getByRole('button', { name: 'Remove hero photo' });
  await expect(button).toBeVisible();
  const deletes: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/api/media/delete')) deletes.push(r.url());
  });
  await button.click();
  await expect(button).toBeHidden();
  await save.click();
  await expect(page.getByText('Cover & quote saved')).toBeVisible({
    timeout: 5000,
  });
  await page.reload();
  await expect(save).toBeVisible();
  await expect(button).toBeHidden();
  expect(deletes).toEqual([]);
});
test('gallery shows file progress and stops when the first confirmation fills storage', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const id = page.url().split('/').at(-1)!;
  await page.goto(page.url() + '/gallery');
  let reservations = 0;
  await page.route('**/api/media/reserve', async (route) => {
    if (++reservations === 1) {
      const { sizeBytes } = JSON.parse(route.request().postData()!);
      await createSupabaseAdminClient()
        .from('media_assets')
        .insert(
          Array.from({ length: 10 }, (_, index) => ({
            wedding_id: id,
            bucket_id: 'wedding-media',
            category: 'gallery',
            storage_path: id + '/' + index,
            mime_type: 'image/png',
            size_bytes: index === 0 ? 5242880 - sizeBytes : 5242880,
          })),
        )
        .throwOnError();
    }
    await route.continue();
  });
  const pending = Promise.withResolvers<void>();
  await page.route('**/api/media/confirm', async (route) => {
    await pending.promise;
    await route.continue();
  });
  await page
    .getByRole('button', { name: 'Choose or upload gallery photos' })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Upload' }).click();
  const choose = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Upload images' }).click();
  const buffer = await sharp({
    create: { width: 10, height: 10, channels: 3, background: 'red' },
  })
    .png()
    .toBuffer();
  await (
    await choose
  ).setFiles(
    ['a.png', 'b.png'].map((name) => ({ name, mimeType: 'image/png', buffer })),
  );
  await expect(page.getByText('Uploading 1 of 2 · 100%')).toBeVisible({
    timeout: 5000,
  });
  pending.resolve();
  await expect(
    page.locator('aside').getByRole('link', { name: /Storage/i }),
  ).toContainText('50.0 / 50 MB');
  expect(reservations).toBe(1);
});

test('Hero & Branding separates visual assets from section visibility', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/hero');
  await expect(
    page.getByRole('tab', { name: 'Branding & Quote', selected: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Choose or upload social preview' }),
  ).toBeVisible();
  const sections = page.getByRole('tab', { name: 'Sections & Copy' });
  await sections.click();
  await expect(
    page.getByRole('button', { name: 'Save Cover & quote' }),
  ).toBeHidden();
  const panel = page.getByRole('tabpanel', { name: 'Sections & Copy' });
  await expect(panel.getByRole('switch')).toHaveCount(4);
  await expect(panel.getByText('free', { exact: true })).toHaveCount(0);
  const cover = panel.getByRole('switch', { name: 'Show Opening cover' });
  await expect(cover).toBeChecked();
  await cover.press('Space');
  await expect(cover).not.toBeChecked();
  await expect(cover).toBeEnabled();
  await page.reload();
  await sections.click();
  await expect(cover).not.toBeChecked();
});

test('Hero copy saves independently and Cancel discards edits', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/hero');
  const sections = page.getByRole('tab', { name: 'Sections & Copy' });
  await sections.click();
  const edit = page.getByRole('button', { name: 'Edit Hero' });
  await edit.click();
  const dialog = page.getByRole('dialog', { name: 'Edit Hero' });
  await dialog.getByLabel('Display title').fill('Our story');
  await dialog.getByLabel('Subtitle').fill('Together');
  await dialog.getByLabel('Home navigation label').fill('Welcome');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Our story', { exact: true })).toBeVisible();
  await page.reload();
  await sections.click();
  await edit.click();
  await expect(dialog.getByLabel('Subtitle')).toHaveValue('Together');
  await expect(dialog.getByLabel('Home navigation label')).toHaveValue(
    'Welcome',
  );
  await dialog.getByLabel('Display title').fill('Discard');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(edit).toBeFocused();
  await edit.click();
  await expect(dialog.getByLabel('Display title')).toHaveValue('Our story');
});
