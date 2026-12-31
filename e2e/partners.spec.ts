import { expect } from '@playwright/test';
import { test } from './runtime';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { createWedding, seedSession } from './setup';

async function pngBuffer(color: string) {
  const { default: sharp } = await import('sharp');
  return sharp({
    create: { width: 32, height: 32, channels: 3, background: color },
  })
    .png()
    .toBuffer();
}

test('edits Partners by role, disambiguates identical roles, validates required fields, and selects portraits at full quota', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const weddingUrl = page.url();
  const weddingId = weddingUrl.split('/').at(-1)!;
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const field = (name: string) =>
    page.getByLabel(name).filter({ visible: true });

  // Upload two images into Media Library first.
  await page.goto(weddingUrl + '/media');
  await page.getByRole('tab', { name: 'Upload Media' }).click();
  const chooser = page.waitForEvent('filechooser');
  await button('Upload images').click();
  await (
    await chooser
  ).setFiles([
    {
      name: 'portrait-one.png',
      mimeType: 'image/png',
      buffer: await pngBuffer('navy'),
    },
    {
      name: 'portrait-two.png',
      mimeType: 'image/png',
      buffer: await pngBuffer('teal'),
    },
  ]);
  await page.getByRole('tab', { name: /^Saved Images/ }).click();
  await expect(page.getByRole('article')).toHaveCount(2);

  // Fill storage quota to 50 MB to verify full-quota reuse in Partners.
  await createSupabaseAdminClient()
    .from('media_assets')
    .insert(
      Array.from({ length: 10 }, (_, i) => ({
        wedding_id: weddingId,
        bucket_id: 'design-references',
        storage_path: `${weddingId}/ai_reference/${i}-${crypto.randomUUID()}.png`,
        category: 'ai_reference',
        mime_type: 'image/png',
        size_bytes: 5242880,
        status: 'ready',
      })),
    )
    .throwOnError();

  await page.goto(weddingUrl + '/partners');
  await expect(page.getByRole('main').getByText(/marked with/i)).toBeVisible();

  const cards = page
    .locator('[data-slot=card]:visible')
    .filter({ has: page.getByLabel(/full name/i) });
  const names = cards.getByRole('heading', { level: 2 });
  await expect(names).toHaveText(['Sam', 'Alex']);
  await expect(cards.locator('[data-slot=card]')).toHaveCount(0);
  const headers = cards.locator('[data-slot=card-header]');
  await expect(
    headers.locator('[data-slot=badge][data-variant=default]'),
  ).toHaveText(['Bride', 'Groom']);
  await expect(
    headers.getByRole('button', { name: /Choose or upload/ }),
  ).toHaveCount(2);

  const social = await field('Bride social handle').boundingBox();
  const parents = await field('Bride parent attribution').boundingBox();
  expect(social!.y).toEqual(parents!.y);

  // Required validation focuses first invalid field and preserves other input.
  await field('Bride full name').fill('');
  await field('Groom full name').fill('Alexander Maximilian Pendragon-Smythe');
  await button('Save Couple').click();
  await expect(field('Bride full name')).toBeFocused();
  await expect(field('Bride full name')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(field('Groom full name')).toHaveValue(
    'Alexander Maximilian Pendragon-Smythe',
  );

  // Identical roles disambiguate by nickname without numbered Partner labels.
  await field('Bride full name').fill('Samantha Elizabeth Montgomery-Clark');
  await field('Groom role').fill('Bride');
  await expect(field('Bride (Sam) full name')).toBeVisible();
  await expect(field('Bride (Alex) full name')).toBeVisible();
  await expect(page.getByText(/Partner 1|Partner 2/i)).toHaveCount(0);

  // Free text role updates labels dynamically.
  await field('Bride (Alex) role').fill('Mempelai Wanita');
  await expect(field('Mempelai Wanita full name')).toBeVisible();
  await expect(field('Bride full name')).toBeVisible();

  // Select portraits from Saved Images even at full 50 MB quota.
  await button('Choose or upload Bride portrait').click();
  const brideDialog = page.getByRole('dialog');
  await brideDialog.getByRole('button', { name: /gallery 1/i }).click();
  await brideDialog.getByRole('button', { name: 'Use image' }).click();
  await expect(button('Replace Bride portrait')).toBeVisible();

  await expect(
    headers.getByText('Choose or upload Bride portrait'),
  ).toHaveCount(0);
  await button('Swap order').click();
  await expect(names).toHaveText(['Alex', 'Sam']);
  await expect(
    cards.last().getByRole('img', { name: 'Bride portrait' }),
  ).toBeVisible();
  await button('Save Couple').click();
  await expect(page.getByText('Couple saved', { exact: true })).toBeVisible();

  // Replace portrait and edit text, then Cancel — restores saved values.
  await button('Replace Bride portrait').click();
  const replaceDialog = page.getByRole('dialog');
  await replaceDialog.getByRole('button', { name: /gallery 2/i }).click();
  await replaceDialog.getByRole('button', { name: 'Use image' }).click();
  await field('Bride full name').fill('Unsaved Draft Name');
  await button('Swap order').click();
  await button('Cancel').click();
  await expect(names).toHaveText(['Alex', 'Sam']);
  await expect(field('Bride full name')).toHaveValue(
    'Samantha Elizabeth Montgomery-Clark',
  );

  // Reopen after reload and verify persisted roles, long names, and portrait.
  await page.reload();
  await expect(names).toHaveText(['Alex', 'Sam']);
  await button('Remove Bride portrait').click();
  await expect(
    headers.getByText('Choose or upload Bride portrait'),
  ).toBeVisible();
  await button('Cancel').click();
  await expect(field('Bride full name')).toHaveValue(
    'Samantha Elizabeth Montgomery-Clark',
  );
  await expect(field('Mempelai Wanita full name')).toHaveValue(
    'Alexander Maximilian Pendragon-Smythe',
  );
  await expect(page.getByRole('img', { name: 'Bride portrait' })).toBeVisible();

  // Verify no horizontal overflow with long names.
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);

  // Verify persisted roles, names, and portrait render on the invitation preview.
  const previewHref = await page
    .getByRole('link', { name: 'Preview Draft' })
    .getAttribute('href');
  expect(previewHref).toBeTruthy();
  await page.goto(previewHref!);
  await expect(
    page.getByText('Samantha Elizabeth Montgomery-Clark'),
  ).toBeVisible();
  await expect(page.getByText('Mempelai Wanita')).toBeVisible();
  await expect(page.locator('.tw-portraits img')).toHaveCount(1);
});
