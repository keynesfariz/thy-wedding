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

      const newDesignBtn = main.getByRole('button', { name: 'New Design' });
      const galleryLink = main.getByRole('link', { name: 'Shared Gallery' });
      await expect(galleryLink).toHaveAttribute('href', '/gallery');

      const [newBox, galleryBox] = await Promise.all([
        newDesignBtn.boundingBox(),
        galleryLink.boundingBox(),
      ]);
      expect(newBox).not.toBeNull();
      expect(galleryBox).not.toBeNull();
      expect(Math.abs(newBox!.height - galleryBox!.height)).toBeLessThanOrEqual(
        2,
      );
      if (width <= 390) {
        expect(galleryBox!.y).toBeGreaterThan(newBox!.y + newBox!.height - 2);
      }

      await newDesignBtn.click();
      await expect(main.getByText('1 / 10 Designs')).toBeVisible();
      await expect(main.getByText('Working v1').first()).toBeVisible();
      await expect(
        main.getByRole('link', { name: /Open Canvas/ }),
      ).toHaveAttribute('href', new RegExp(path + '/[a-f0-9-]{36}$'));
      await expect(main.getByRole('link', { name: /Preview/ })).toHaveCount(0);

      const card = main.locator('[data-slot="card"]').first();
      await expect(card.locator('iframe[sandbox=""]')).toBeVisible({
        timeout: 5000,
      });

      // Rename via named More menu
      await card.getByRole('button', { name: /More actions/ }).click();
      await expect(
        page.getByRole('menuitem', { name: 'Copy preview link' }),
      ).toHaveCount(0);
      await page.getByRole('menuitem', { name: 'Rename' }).click();
      const title = 'Garden' + 's'.repeat(94);
      const renameDialog = page.getByRole('dialog', { name: 'Rename Design' });
      await renameDialog
        .getByRole('textbox', { name: 'Design name' })
        .fill(title);
      await renameDialog
        .getByRole('button', { name: 'Save', exact: true })
        .click();
      await expect(main.getByRole('heading', { name: title })).toBeVisible();

      // Open and close Gallery settings sheet
      await card.getByRole('button', { name: /More actions/ }).click();
      await page.getByRole('menuitem', { name: 'Gallery settings' }).click();
      const sheet = page.getByRole('dialog', { name: 'Gallery settings' });
      await expect(sheet).toBeVisible();
      await sheet.getByRole('button', { name: 'Done' }).click();
      await expect(sheet).toBeHidden();

      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      ).toBe(true);

      // Delete requires typing the exact Design name
      await card.getByRole('button', { name: /More actions/ }).click();
      await page.getByRole('menuitem', { name: 'Delete', exact: true }).click();
      const alert = page.getByRole('alertdialog');
      await expect(
        alert.getByRole('button', { name: 'Delete Design' }),
      ).toBeDisabled();
      await alert.getByRole('button', { name: 'Cancel' }).click();

      await card.getByRole('button', { name: /More actions/ }).click();
      await page.getByRole('menuitem', { name: 'Delete', exact: true }).click();
      await alert.getByRole('textbox', { name: 'Design name' }).fill(title);
      await expect(
        alert.getByRole('button', { name: 'Delete Design' }),
      ).toBeEnabled();
      await alert.getByRole('button', { name: 'Delete Design' }).click();
      await expect(empty).toBeVisible();
    } finally {
      await fixture.cleanup();
    }
  });
}

test('A full Wedding keeps an earlier published version protected while offline and guards private thumbnails', async ({
  page,
  request,
  baseURL,
  runtime,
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
      .update({ status: 'draft', published_design_version_id: published })
      .eq('id', weddingId)
      .throwOnError();

    // Unauthenticated request to private thumbnail endpoint is rejected
    const anonThumb = await request.get(`/api/designs/${working}/thumb`);
    expect(anonThumb.status()).toBe(401);
    expect(anonThumb.headers()['cache-control']).toBe('private, no-store');

    // Simulate a broken thumbnail response to verify fallback UI
    runtime.expectHttpError(page, `/api/designs/${working}/thumb`, 500);
    await page.route('**/api/designs/*/thumb', (route) =>
      route.fulfill({ status: 500, body: 'Error' }),
    );

    await page.goto('/dashboard/weddings/' + weddingId + '/designs');
    const main = page.getByRole('main');
    await expect(main.getByText('10 / 10 Designs')).toBeVisible();
    await expect(
      main.getByText(/Delete an unused Design to make room/i),
    ).toBeVisible();
    await expect(
      main.getByRole('button', { name: 'New Design' }),
    ).toBeDisabled();

    const live = main
      .locator('[data-slot="card"]')
      .filter({ hasText: /Published v1/i });
    await live.scrollIntoViewIfNeeded();
    await expect(live.getByText('Working v2').first()).toBeVisible();
    await expect(live.getByText('Preview unavailable')).toBeVisible();
    await expect(live.getByRole('link', { name: /Preview/ })).toHaveCount(0);

    await live.getByRole('button', { name: /More actions/ }).click();
    await expect(page.getByRole('menuitem', { name: /Delete/ })).toBeDisabled();
    await expect(
      page.getByRole('menuitem', { name: 'Copy preview link' }),
    ).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});
