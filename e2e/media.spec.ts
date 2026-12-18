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
  const hostile = await page.request.post('/api/media/logo', {
    multipart: {
      weddingId: page.url().split('/').at(-2)!,
      file: {
        name: 'bad.svg',
        mimeType: 'image/svg+xml',
        buffer: Buffer.from('<svg><script/></svg>'),
      },
    },
  });
  expect(hostile.status()).toBe(400);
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
        bucket_id: 'wedding-media',
        category: 'gallery',
        storage_path: id + '/' + i,
        mime_type: 'image/png',
        size_bytes: 5242880,
      })),
    )
    .throwOnError();
  await page.goto(page.url() + '/media');
  await expect(page.locator('aside').getByRole('alert')).toContainText(
    'gallery · 50.0 MB',
  );
  await expect(
    page.getByRole('button', { name: 'Upload logo' }),
  ).toBeDisabled();
});
