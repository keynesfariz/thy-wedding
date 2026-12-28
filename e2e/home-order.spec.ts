import { expect, type Page } from '@playwright/test';
import { test } from './runtime';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { createWedding, seedSession, sessionClient } from './setup';

const WALKTHROUGH_ORDER = [
  'couple_intro',
  'occasions',
  'countdown',
  'entourage',
  'love_story',
  'photo_gallery',
  'video_embed',
  'wishes',
];

async function seedWalkthroughState(weddingId: string) {
  const admin = createSupabaseAdminClient();
  await admin
    .rpc('reorder_home', {
      p_wedding_id: weddingId,
      p_keys: WALKTHROUGH_ORDER,
    })
    .throwOnError();
  await admin
    .from('wedding_features')
    .update({ enabled: false })
    .eq('wedding_id', weddingId)
    .in('feature_key', ['entourage', 'video_embed', 'cash_fund_registry'])
    .throwOnError();
  await admin
    .from('wedding_features')
    .update({ enabled: true, billing_status: 'paid' })
    .eq('wedding_id', weddingId)
    .in('feature_key', ['love_story', 'smart_rsvp'])
    .throwOnError();
  await admin
    .from('wedding_features')
    .update({ enabled: true, billing_status: 'pending_verification' })
    .eq('wedding_id', weddingId)
    .eq('feature_key', 'photo_gallery')
    .throwOnError();
}

async function movableNames(page: Page) {
  return page
    .getByRole('list', { name: 'Home sections' })
    .getByRole('listitem')
    .evaluateAll((rows) =>
      rows.map(
        (row) =>
          row
            .querySelector('button[aria-label^="Reorder "]')
            ?.getAttribute('aria-label')
            ?.replace(/^Reorder /, '') ?? '',
      ),
    );
}

test('Home Order walkthrough: Compact landing slot, keyboard, Undo, Escape, failure recovery and paid confirmation', async ({
  page,
  baseURL,
  runtime,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const weddingId = page.url().split('/').at(-1)!;
  await seedWalkthroughState(weddingId);

  await page.goto(page.url() + '/layout');
  await expect(page.getByLabel('Fixed position')).toHaveCount(3);
  await expect(
    page.getByRole('heading', { name: 'Dedicated pages', level: 2 }),
  ).toBeVisible();

  // Keyboard walkthrough: Events (2nd) -> past hidden Entourage -> Position 4 of 8 -> Undo
  const handle = page.getByRole('button', { name: 'Reorder Events' });
  await handle.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');

  const moving = page
    .getByRole('list', { name: 'Home sections' })
    .locator('li[data-moving]');
  await expect(moving).toHaveAttribute('data-landing', 'Position 4 of 8');

  const orderStatus = page
    .locator('[data-home-order-status]')
    .getByRole('status');
  await page.keyboard.press('Enter');
  await expect(orderStatus).toHaveText('Order saved');
  expect(await movableNames(page)).toEqual([
    'Couple introduction',
    'Countdown',
    'Entourage',
    'Events',
    'Love Story',
    'Photo Gallery',
    'Video Embed',
    'Wishes',
  ]);
  await expect(
    page.getByRole('switch', { name: 'Show Entourage' }),
  ).not.toBeChecked();

  // Undo restores Events to second place
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(orderStatus).toHaveText('Move undone');
  expect((await movableNames(page))[1]).toBe('Events');

  // Escape cancels without writing
  let actionPosts = 0;
  const onRequest = (req: import('@playwright/test').Request) => {
    if (req.headers()['next-action']) actionPosts += 1;
  };
  page.on('request', onRequest);
  await handle.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  expect((await movableNames(page))[1]).toBe('Events');
  expect(actionPosts).toBe(0);
  page.off('request', onRequest);

  // Pointer drag Events below Entourage (wait for Escape layout transition to settle)
  await page.evaluate(() =>
    Promise.all(
      document.getAnimations().map((animation) => animation.finished),
    ),
  );
  const entourageHandle = page.getByRole('button', {
    name: 'Reorder Entourage',
  });
  const fromBox = (await handle.boundingBox())!;
  const toBox = (await entourageHandle.boundingBox())!;
  await page.mouse.move(
    fromBox.x + fromBox.width / 2,
    fromBox.y + fromBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    toBox.x + toBox.width / 2,
    toBox.y + toBox.height + 10,
    { steps: 12 },
  );
  await expect(
    page
      .getByRole('list', { name: 'Home sections' })
      .locator('li[data-dragging]'),
  ).toHaveAttribute('data-landing', 'Position 4 of 8');
  await page.mouse.up();
  await expect(orderStatus).toHaveText('Order saved');
  expect((await movableNames(page))[3]).toBe('Events');

  // Reload confirms persistence
  await page.reload();
  expect((await movableNames(page))[3]).toBe('Events');
  await expect(
    page.getByRole('switch', { name: 'Show Entourage' }),
  ).not.toBeChecked();

  // Paid feature confirmation AlertDialog
  const loveStorySwitch = page.getByRole('switch', { name: 'Show Love Story' });
  await loveStorySwitch.click();
  await expect(
    page.getByRole('heading', { name: 'Disable Love Story?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(loveStorySwitch).toBeChecked();

  // Failed persistence restores last saved order
  runtime.abortSlugCheck(page);
  await page.route('**/layout', async (route) => {
    if (route.request().headers()['next-action']) {
      await route.abort();
      return;
    }
    await route.continue();
  });
  await page.getByRole('button', { name: 'Move Events up' }).click();
  await expect(orderStatus).toHaveText(
    'Save failed. Last saved order restored.',
  );
  expect((await movableNames(page))[3]).toBe('Events');
});

test('Home Order keeps switch-locked rows movable for collaborators and in-review features', async ({
  page,
  baseURL,
  browser,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const weddingUrl = page.url();
  const weddingId = weddingUrl.split('/').at(-1)!;
  await seedWalkthroughState(weddingId);

  const collaborator = await browser.newPage();
  await seedSession(collaborator, baseURL!);
  const user = (await sessionClient(collaborator).auth.getUser()).data.user!;
  await createSupabaseAdminClient()
    .from('wedding_collaborators')
    .insert({ wedding_id: weddingId, user_id: user.id, role: 'editor' })
    .throwOnError();

  await collaborator.goto(weddingUrl + '/layout');
  await expect(
    collaborator.getByRole('switch', { name: 'Show Love Story' }),
  ).toBeDisabled();
  await expect(
    collaborator.getByRole('switch', { name: 'Show Photo Gallery' }),
  ).toBeDisabled();
  await expect(collaborator.getByText('In review')).toBeVisible();

  await collaborator
    .getByRole('button', { name: 'Move Photo Gallery up' })
    .click();
  await expect(
    collaborator.locator('[data-home-order-status]').getByRole('status'),
  ).toHaveText('Order saved');
  expect((await movableNames(collaborator))[4]).toBe('Photo Gallery');
  await collaborator.close();
});
