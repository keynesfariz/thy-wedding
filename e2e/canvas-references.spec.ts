import { expect, type Page } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { seedJourney2Wedding, seedUserSession } from './journey2-fixture';
import { seedOwnerSession, stubExternalNetwork } from './slice5-fixture';
import { test } from './runtime';
import { toastTitle } from './toast';

const db = createSupabaseAdminClient();
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const references = (page: Page) =>
  page.getByRole('button', { name: /^(?:References|Referensi)/ });

async function upload(page: Page, id = false) {
  const confirmation = Promise.withResolvers<void>();
  await page.route(
    '**/api/media/confirm',
    async (route) => {
      await confirmation.promise;
      await route.continue();
    },
    { times: 1 },
  );
  const choose = page.waitForEvent('filechooser');
  await button(page, id ? 'Tambah referensi' : 'Add reference').click();
  const response = page.waitForResponse('**/api/media/confirm');
  await (
    await choose
  ).setFiles({
    name: 'private.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWNQMnYBAAEUAJqWLdUCAAAAAElFTkSuQmCC',
      'base64',
    ),
  });
  try {
    await expect(
      page.getByRole('button', { name: /^Generate \(/ }),
    ).toBeDisabled({ timeout: 3000 });
  } finally {
    confirmation.resolve();
  }
  const result = await response;
  expect(result.status()).toBe(200);
  const image = page.getByRole('img', {
    name: id ? 'Referensi 1' : 'Reference 1',
  });
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
  const prompt = page.getByRole('region', { name: 'AI Prompt' });
  expect(
    await prompt.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath('private-reference.png'),
  });
  await test.info().attach('Private references', {
    path: test.info().outputPath('private-reference.png'),
    contentType: 'image/png',
  });
  return (await result.json()).id as string;
}
async function generate(page: Page, prompt: string, ids: string[]) {
  await page.getByLabel('Creative prompt').fill(prompt);
  const pending = page.waitForResponse('**/generate');
  await page.getByRole('button', { name: /^Generate \(/ }).press('Enter');
  const response = await pending;
  expect(response.status()).toBe(200);
  expect(response.request().postDataJSON().referenceIds).toEqual(ids);
  const body = await response.text();
  return JSON.parse(body.trim().split('\n').at(-1)!);
}
async function remove(page: Page, id = false) {
  page.once('dialog', (dialog) => dialog.accept());
  await button(page, id ? 'Hapus referensi 1' : 'Delete reference 1').click();
  await expect(
    page.getByRole('img', { name: id ? 'Referensi 1' : 'Reference 1' }),
  ).toHaveCount(0);
}

test.describe('Wedding private references', () => {
  test.use({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    locale: 'id-ID',
  });
  test('reuse one upload after a failure and detach without deleting it', async ({
    page,
    baseURL,
  }) => {
    await stubExternalNetwork(page);
    const owner = await seedOwnerSession(page, baseURL!);
    const wedding = await seedJourney2Wedding(owner);
    const { weddingId, designId } = wedding;
    try {
      await db
        .from('weddings')
        .update({ starter_credits_remaining: 1, locale: 'id' })
        .eq('id', weddingId)
        .throwOnError();
      await page.goto(
        '/dashboard/weddings/' + weddingId + '/designs/' + designId,
      );
      await button(page, 'Edit Design').tap();
      await references(page).tap();
      const id = await upload(page, true);
      const stored = () =>
        db
          .from('media_assets')
          .select('id,size_bytes')
          .eq('wedding_id', weddingId)
          .eq('status', 'ready')
          .throwOnError();
      const before = (await stored()).data;
      expect(before).toEqual([{ id, size_bytes: expect.any(Number) }]);
      await expect(references(page)).toHaveText('Referensi (1/3)');
      await button(page, 'Close controls').tap();
      await button(page, 'Edit Design').tap();
      await button(page, 'Lepas referensi 1').tap();
      expect(await generate(page, 'Unusable CSS', [])).toMatchObject({
        phase: 'failed',
        refunded: true,
      });
      await button(page, 'Pilih referensi 1').tap();
      expect(await generate(page, 'Unusable CSS', [id])).toMatchObject({
        phase: 'failed',
        refunded: true,
      });
      await expect(page.getByLabel('Creative prompt')).toHaveValue(
        'Unusable CSS',
      );
      await expect(button(page, 'Lepas referensi 1')).toBeVisible();
      expect(await generate(page, 'Navy border', [id])).toMatchObject({
        phase: 'completed',
      });
      expect((await stored()).data).toEqual(before);
      await expect(
        page.locator('iframe[title="Invitation preview"]'),
      ).not.toHaveAttribute('srcdoc', new RegExp(id + '|design-references'));
      await page.reload();
      await button(page, 'Edit Design').tap();
      await references(page).tap();
      await button(page, 'Pilih referensi 1').tap();
      await remove(page, true);
      expect((await stored()).data).toEqual([]);
    } finally {
      await wedding.cleanup();
      await db.auth.admin.deleteUser(owner);
    }
  });
});

test('Studio Canvas uses private references with keyboard controls and no Wedding quota', async ({
  browser,
  baseURL,
  request,
}) => {
  const admin = await seedUserSession(browser, baseURL!, {
    prefix: 'studio-ref',
    displayName: 'Studio',
    isSaasAdmin: true,
  });
  const { page } = admin;
  const name = 'Reference ' + crypto.randomUUID().slice(0, 8);
  let id = '';
  try {
    await stubExternalNetwork(page);
    await page.goto('/admin/studio-designs');
    await button(page, 'Create Studio Design').click();
    const dialog = page.getByRole('dialog', { name: 'Create Studio Design' });
    await dialog.getByLabel('Design Name').fill(name);
    await dialog.getByRole('button', { name: 'Create Studio Design' }).click();
    await page
      .locator('tr', { hasText: name })
      .getByRole('link', { name: 'Open Canvas' })
      .click();
    await expect(page).toHaveURL(/\/admin\/studio-designs\/[a-f0-9-]{36}$/);
    id = page.url().split('/').at(-1)!;
    await references(page).press('Enter');
    const ref = await upload(page);
    await expect(page.getByText(/50 MB used/)).toHaveCount(0);
    await button(page, 'Detach reference 1').press('Space');
    await expect(button(page, 'Select reference 1')).toBeFocused();
    await page.reload();
    await references(page).press('Enter');
    await button(page, 'Select reference 1').press('Space');
    expect(await generate(page, 'Navy border', [ref])).toMatchObject({
      phase: 'completed',
    });
    const privateImage = new RegExp(ref + '|design-references|/references/');
    await page
      .context()
      .grantPermissions(['clipboard-read', 'clipboard-write']);
    await button(page, 'Advanced CSS & External AI').click();
    await page.getByRole('button', { name: /^Copy prompt/i }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('#tw-hero');
    expect(copied).not.toMatch(privateImage);
    await button(page, 'Publish v2').click();
    await expect(toastTitle(page, 'Published Studio v2')).toBeVisible();
    const gallery = await request.get('/preview/gallery/' + id + '?page=home');
    expect(gallery.status()).toBe(200);
    expect(await gallery.text()).not.toMatch(privateImage);
    await verifyRemix(id, admin.userId, privateImage);
    await remove(page);
  } finally {
    if (id) await db.from('designs').delete().eq('id', id).throwOnError();
    await admin.cleanup();
  }
});

async function verifyRemix(
  designId: string,
  actor: string,
  privateImage: RegExp,
) {
  const wedding = await seedJourney2Wedding(actor);
  try {
    const { data: remix } = await db
      .rpc('create_remix_design', {
        p_source_design_id: designId,
        p_target_wedding_id: wedding.weddingId,
        p_actor_user_id: actor,
      })
      .single()
      .throwOnError();
    const { data: snapshot } = await db
      .from('design_versions')
      .select('*')
      .eq('id', remix.design_version_id)
      .single()
      .throwOnError();
    expect(JSON.stringify(snapshot)).not.toMatch(privateImage);
    const { data } = await db
      .from('media_assets')
      .select('id')
      .eq('wedding_id', wedding.weddingId)
      .throwOnError();
    expect(data).toEqual([]);
  } finally {
    await wedding.cleanup();
  }
}
