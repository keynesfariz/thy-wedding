import sharp from 'sharp';
import { randomBytes } from 'node:crypto';
import { expect } from '@playwright/test';
import { test } from './runtime';
import { seedSession, createWedding } from './setup';
test('saves a video, wishlist and scoped FAQs', async ({ page, baseURL }) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/content');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const field = (name: string) => page.getByLabel(name, { exact: true });
  async function save(label: string) {
    await button('Save ' + label).click();
    await expect(
      page.getByText(label + ' saved', { exact: true }),
    ).toBeVisible();
  }
  await field('Video URL').fill('bad link');
  await button('Save Video').click();
  await expect(
    page.getByText('Enter an HTTPS link to a YouTube or Vimeo video.'),
  ).toBeVisible();
  await field('Video URL').fill('https://vimeo.com/123');
  await field('Placement').selectOption('both');
  await save('Video');
  await button('Add account').click();
  await field('Bank or e-wallet').fill('Cash');
  await field('Account holder').fill('Sam');
  await field('Account number').fill('00123');
  await button('Add gift').click();
  await field('Gift category').fill('Kitchen');
  await field('Item name').fill('Pot');
  await field('Gift URL').fill('https://shop.test/pot');
  await save('Gifts');
  await button('Add question').click();
  await field('Question').fill('What time?');
  await field('Answer').fill('At noon');
  const [occasion] = await field('Audience').selectOption({ index: 1 });
  await save('FAQ');
  await page.reload();
  await expect(field('Audience')).toHaveValue(occasion);
  await page.getByText('Kitchen · Pot · Edit').click();
  await expect(field('Item name')).toHaveValue('Pot');
  await expect(field('Video URL')).toHaveValue(
    'https://player.vimeo.com/video/123',
  );
  await expect(field('Placement')).toHaveValue('both');
  await expect(field('Account number')).toHaveValue('00123');
  await button('Clear video').click();
  await save('Video');
  await button('Remove question').click();
  await save('FAQ');
  await page.reload();
  await expect(field('Video URL')).toHaveValue('');
  await expect(field('Question')).toHaveCount(0);
});

test('resizes multiple gallery photos, saves order and reclaims quota immediately', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/content');
  const image = await sharp(randomBytes(2200 * 180 * 3), {
    raw: { width: 2200, height: 180, channels: 3 },
  })
    .png()
    .toBuffer();
  const choose = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Upload gallery photos' }).click();
  await (
    await choose
  ).setFiles(
    ['a.png', 'b.png'].map((name) => ({
      name,
      mimeType: 'image/png',
      buffer: image,
    })),
  );
  const captions = page.getByLabel('Caption', { exact: true });
  await expect(captions).toHaveCount(2);
  await captions.first().fill('Beach');
  await captions.last().fill('Mountain');
  await page.getByRole('button', { name: 'Move Mountain up' }).click();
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
    page.once('dialog', (dialog) => dialog.accept());
    await page
      .getByRole('button', { name: 'Delete photo 1', exact: true })
      .click();
    await expect(captions).toHaveCount(count);
  }
  await expect(meter).toContainText('0.0 / 50 MB');
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Save Gallery' }),
  ).toBeVisible();
  await expect(captions).toHaveCount(0);
});
