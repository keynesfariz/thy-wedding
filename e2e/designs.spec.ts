import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { expect } from '@playwright/test';
import { test } from './runtime';
import { seedOwnerSession, seedSlice5Wedding } from './slice5-fixture';

for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test('Manage draft Designs at ' + width + 'px', async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height });
    const ownerUserId = await seedOwnerSession(page, baseURL!);
    const fixture = await seedSlice5Wedding({ ownerUserId });
    try {
      const path = '/dashboard/weddings/' + fixture.weddingId + '/designs';
      await page.goto(path);
      const main = page.getByRole('main');
      const empty = main.getByText('0 / 10 Designs');
      await expect(empty).toBeVisible({ timeout: 5000 });
      await expect(
        main.getByRole('link', { name: /Shared Gallery/ }),
      ).toHaveAttribute('href', '/gallery');
      await main
        .getByRole('button', { name: 'New Design from Scratch' })
        .click();
      await expect(main.getByText('1 / 10 Designs')).toBeVisible();
      await expect(main.getByText('Working v1')).toBeVisible();
      await expect(
        main.getByRole('link', { name: 'Open AI Design Canvas' }),
      ).toHaveAttribute('href', new RegExp(path + '/[a-f0-9-]{36}$'));
      await main.getByRole('button', { name: 'Rename' }).click();
      const title = 'Garden' + 's'.repeat(94);
      await main.getByRole('textbox', { name: 'Design name' }).fill(title);
      await main.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(main.getByRole('heading', { name: title })).toBeVisible();
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      ).toBe(true);
      const remove = main.getByRole('button', { name: 'Delete', exact: true });
      await remove.click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Cancel' })
        .click();
      await remove.click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Delete Design' })
        .click();
      await expect(empty).toBeVisible();
    } finally {
      await fixture.cleanup();
    }
  });
}

test('A full Wedding keeps an earlier published version protected', async ({
  page,
  baseURL,
}) => {
  const ownerUserId = await seedOwnerSession(page, baseURL!);
  const fixture = await seedSlice5Wedding({ ownerUserId });
  const weddingId = fixture.weddingId;
  const db = createSupabaseAdminClient();
  try {
    const { data: designs } = await db
      .from('designs')
      .insert(
        Array.from({ length: 10 }, (_, i) => ({
          kind: 'community',
          name: 'Garden ' + i,
          wedding_id: weddingId,
        })),
      )
      .select('id')
      .throwOnError();
    const [published, working] = [crypto.randomUUID(), crypto.randomUUID()];
    const designId = designs[0].id;
    await db
      .from('design_versions')
      .insert(
        [published, working].map((id, i) => ({
          id,
          design_id: designId,
          version_number: i + 1,
          source: 'manual',
          tokens_json: {},
          sanitized_css: '#tw-hero{color:red}',
          sanitizer_version: 'test',
        })),
      )
      .throwOnError();
    await db
      .from('designs')
      .update({ current_version_id: working })
      .eq('id', designId)
      .throwOnError();
    await db
      .from('weddings')
      .update({ published_design_version_id: published })
      .eq('id', weddingId)
      .throwOnError();
    await page.goto('/dashboard/weddings/' + weddingId + '/designs');
    const main = page.getByRole('main');
    await expect(main.getByText('10 / 10 Designs')).toBeVisible();
    await expect(
      main.getByRole('button', { name: 'New Design from Scratch' }),
    ).toBeDisabled();
    const live = main
      .locator('[data-slot=card]')
      .filter({ hasText: 'Published v1' });
    await expect(live.getByText('Working v2')).toBeVisible();
    await expect(live.getByRole('button', { name: 'Delete' })).toHaveCount(0);
    await expect(main.getByRole('button', { name: 'Delete' })).toHaveCount(9);
  } finally {
    await fixture.cleanup();
  }
});
