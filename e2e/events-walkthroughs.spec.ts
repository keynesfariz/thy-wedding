import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

async function blockMapTiles(page: Page) {
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 204 }),
  );
}

async function samplePng() {
  return sharp(randomBytes(256 * 256 * 3), {
    raw: { width: 256, height: 256, channels: 3 },
  })
    .png()
    .toBuffer();
}

test('Tabs & return paths walkthrough (#143)', async ({ page, baseURL }) => {
  await blockMapTiles(page);
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const weddingId = page.url().split('/').at(-1)!;
  const db = createSupabaseAdminClient();

  const { data: existingEvents } = await db
    .from('occasions')
    .select('id')
    .eq('wedding_id', weddingId)
    .throwOnError();
  const receptionId = existingEvents[0].id;
  await db
    .from('occasions')
    .update({
      title: 'Reception',
      start_at: '2027-06-12T12:00:00Z',
      timezone: 'Asia/Jakarta',
    })
    .eq('id', receptionId)
    .throwOnError();

  const { data: afterParty } = await db
    .from('occasions')
    .insert({
      wedding_id: weddingId,
      title: 'After party',
      visibility: 'public',
      start_at: '2027-06-12T16:00:00Z',
      timezone: 'Asia/Jakarta',
      sort_order: 1,
    })
    .select('id')
    .single()
    .throwOnError();

  await db
    .from('wedding_features')
    .update({ enabled: true })
    .eq('wedding_id', weddingId)
    .eq('feature_key', 'smart_rsvp')
    .throwOnError();

  const { data: alice } = await db
    .from('guests')
    .insert({
      wedding_id: weddingId,
      display_name: 'Alice Tan',
      rsvp_token: crypto.randomUUID().replaceAll('-', '').slice(0, 12),
    })
    .select('id')
    .single()
    .throwOnError();

  const { data: budi } = await db
    .from('guests')
    .insert({
      wedding_id: weddingId,
      display_name: 'Budi Santoso',
      rsvp_token: crypto.randomUUID().replaceAll('-', '').slice(0, 12),
    })
    .select('id')
    .single()
    .throwOnError();

  await db
    .from('guest_occasion_rsvps')
    .insert([
      {
        wedding_id: weddingId,
        guest_id: alice.id,
        occasion_id: receptionId,
        max_pax: 2,
      },
      {
        wedding_id: weddingId,
        guest_id: budi.id,
        occasion_id: afterParty.id,
        max_pax: 2,
      },
    ])
    .throwOnError();

  await page.goto(`/dashboard/weddings/${weddingId}/events`);
  await page
    .getByRole('button', { name: 'Edit Reception', exact: true })
    .click();

  const detailsTab = page.getByRole('tab', { name: /Details & Venue/ });
  const rundownTab = page.getByRole('tab', { name: /^Rundown/ });
  const beforeDetailsBox = await detailsTab.boundingBox();
  const beforeRundownBox = await rundownTab.boundingBox();

  await page.getByLabel('Subtitle').fill('Evening celebration');

  await expect(
    page.getByRole('status').filter({ hasText: 'Unsaved' }).first(),
  ).toBeVisible();
  await expect(detailsTab).toContainText('Unsaved');

  const afterDetailsBox = await detailsTab.boundingBox();
  const afterRundownBox = await rundownTab.boundingBox();
  expect(
    Math.abs(afterDetailsBox!.x - beforeDetailsBox!.x),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(afterDetailsBox!.y - beforeDetailsBox!.y),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(afterRundownBox!.x - beforeRundownBox!.x),
  ).toBeLessThanOrEqual(1);

  await page.getByRole('tab', { name: 'Guest Information' }).click();

  // Open View RSVP in a new tab, filter, reload, and clear while retaining search
  const newTabPromise = page.context().waitForEvent('page');
  await page.getByRole('link', { name: 'View RSVP' }).click();
  const rsvpPage = await newTabPromise;
  await rsvpPage.waitForLoadState('domcontentloaded');
  await expect(rsvpPage).toHaveURL(
    new RegExp(
      `/dashboard/weddings/${weddingId}/guests\\?occasionId=${receptionId}`,
    ),
  );
  await expect(
    rsvpPage.getByText('Alice Tan').filter({ visible: true }).first(),
  ).toBeVisible();

  const guestSearch = rsvpPage.getByRole('textbox', {
    name: 'Search guests by name or phone',
  });
  await guestSearch.fill('Alice');
  await rsvpPage.getByRole('combobox', { name: 'Filter by Occasion' }).click();
  await rsvpPage.getByRole('option', { name: 'After party' }).click();
  await expect(rsvpPage).toHaveURL(new RegExp(`occasionId=${afterParty.id}`));
  await expect(rsvpPage).toHaveURL(/query=Alice/);

  await rsvpPage.reload();
  await expect(guestSearch).toHaveValue('Alice');
  await expect(
    rsvpPage.getByRole('combobox', { name: 'Filter by Occasion' }),
  ).toContainText('After party');

  // Clear Occasion filter while retaining search
  await rsvpPage.getByRole('combobox', { name: 'Filter by Occasion' }).click();
  await rsvpPage.getByRole('option', { name: 'All Occasions' }).click();
  await expect(rsvpPage).not.toHaveURL(/occasionId=/);
  await expect(rsvpPage).toHaveURL(/query=Alice/);
  await expect(
    rsvpPage.getByText('Alice Tan').filter({ visible: true }).first(),
  ).toBeVisible();
  await rsvpPage.close();

  // Original draft survives in the Events editor tab
  await expect(detailsTab).toContainText('Unsaved');

  // Follow View guest list and return via Guest Information to originating link focus
  const viewGuestListBtn = page.getByRole('button', {
    name: 'View guest list',
  });
  await viewGuestListBtn.click();
  await expect(
    page.getByRole('heading', { name: 'Guest list', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Alice Tan')).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Breadcrumb' })
    .getByRole('link', { name: 'Guest Information', exact: true })
    .click();
  await expect(viewGuestListBtn).toBeFocused();

  // Cancel discard keeps us on the editor with the unsaved draft
  page.once('dialog', (dialog) => dialog.dismiss());
  await page
    .getByRole('navigation', { name: 'Breadcrumb' })
    .getByRole('link', { name: 'Events', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Reception', level: 1 }),
  ).toBeVisible();
  await expect(detailsTab).toContainText('Unsaved');

  // Mobile width: reach Dress Code via arrow keys without vertical tab-row scrolling
  await page.setViewportSize({ width: 390, height: 844 });
  const tablist = page.getByRole('tablist', { name: 'Event sections' });
  const activeTab = tablist.locator('[role="tab"][aria-selected="true"]');
  await activeTab.focus();

  const dressTab = page.getByRole('tab', { name: /Dress Code/ });
  for (let i = 0; i < 6; i++) {
    if ((await dressTab.getAttribute('aria-selected')) === 'true') break;
    await page.keyboard.press('ArrowRight');
  }
  await expect(dressTab).toHaveAttribute('aria-selected', 'true');

  const metrics = await tablist.evaluate((el) => {
    const selected = el.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]',
    );
    const listRect = el.getBoundingClientRect();
    const tabRect = selected?.getBoundingClientRect();
    return {
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      tabLeft: tabRect?.left ?? 0,
      tabRight: tabRect?.right ?? 0,
      listLeft: listRect.left,
      listRight: listRect.right,
    };
  });
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 1);
  expect(metrics.tabRight).toBeLessThanOrEqual(metrics.listRight + 2);
  expect(metrics.tabLeft).toBeGreaterThanOrEqual(metrics.listLeft - 2);
});

test('Overnight chronology & inheritance walkthrough (#143)', async ({
  page,
  baseURL,
}) => {
  await blockMapTiles(page);
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const weddingId = page.url().split('/').at(-1)!;
  const db = createSupabaseAdminClient();

  await db
    .from('weddings')
    .update({ locale: 'id', default_timezone: 'Asia/Jakarta' })
    .eq('id', weddingId)
    .throwOnError();

  const { data: existingEvents } = await db
    .from('occasions')
    .select('id')
    .eq('wedding_id', weddingId)
    .throwOnError();
  const receptionId = existingEvents[0].id;
  await db
    .from('occasions')
    .update({
      title: 'Reception',
      start_at: '2027-06-12T12:00:00Z', // 19:00 Asia/Jakarta
      timezone: 'Asia/Jakarta',
    })
    .eq('id', receptionId)
    .throwOnError();

  await db
    .from('occasions')
    .insert({
      wedding_id: weddingId,
      title: 'After party',
      visibility: 'public',
      start_at: '2027-06-12T15:30:00Z', // 22:30 Asia/Jakarta
      timezone: 'Asia/Jakarta',
      sort_order: 1,
    })
    .throwOnError();

  await page.goto(`/dashboard/weddings/${weddingId}/events`);
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 8000 });
  const backToEvents = () =>
    page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Events', exact: true })
      .click({ timeout: 8000 });

  // Reception is pinned by default from wedding creation
  const receptionRow = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: 'Edit Reception', exact: true }),
  });
  await expect(
    receptionRow.getByRole('button', { name: /Clear countdown/i }),
  ).toBeVisible();

  // Add Dancing on 12 June 2027 23:40 Asia/Jakarta ending 13 June 01:20
  await click('Add event');
  await page.getByLabel(/^Event title/).fill('Dancing');
  await page.getByLabel(/^Start date/).fill('2027-06-12');
  await page.getByLabel(/^Start time/).fill('23:40');
  await page.getByLabel(/^Ends/).selectOption('later_date');
  await page.getByLabel(/^End date/).fill('2027-06-13');
  await page.getByLabel(/^End time/).fill('01:20');
  await click('Create event');
  await expect(page.getByText('Dancing created.')).toBeVisible();

  // Add two Rundown activities on Dancing
  await page.getByRole('tab', { name: 'Rundown' }).click();
  for (const [title, start] of [
    ['First Dance', '23:45'],
    ['DJ Set', '00:15'],
  ]) {
    await click('Add rundown item');
    const sheet = page.getByRole('dialog');
    await sheet.getByLabel(/^Title/).fill(title);
    await sheet.getByLabel(/^Start time/).fill(start);
    await sheet.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`${title} saved.`)).toBeVisible();
  }

  // Switch zone to Asia/Tokyo retaining local times (23:40 JST = 14:40Z, ahead of After party 15:30Z)
  await page.getByRole('tab', { name: /Details & Venue/ }).click();
  await page.getByLabel(/Time zone/i).selectOption('Asia/Tokyo');
  await expect(page.getByLabel(/^Start time/)).toHaveValue('23:40');
  await expect(page.getByLabel(/^End time/)).toHaveValue('01:20');
  await click('Save details');
  await expect(page.getByText('Dancing saved.')).toBeVisible();

  await backToEvents();

  // Dancing moves ahead of After party while Reception stays pinned
  const listTitles = await page
    .getByRole('list', { name: 'Wedding events' })
    .getByRole('listitem')
    .evaluateAll((items) =>
      items.map((el) =>
        el.querySelector('p.font-heading')?.textContent?.trim(),
      ),
    );
  expect(listTitles).toEqual(['Reception', 'Dancing', 'After party']);
  await expect(
    receptionRow.getByRole('button', { name: /Clear countdown/i }),
  ).toBeVisible();

  // Open Dancing: Rundown intact & unsaved subtitle survives Rundown reorder
  await page.getByRole('button', { name: 'Edit Dancing', exact: true }).click();
  await page.getByLabel('Subtitle').fill('Midnight floor');
  await page.getByRole('tab', { name: 'Rundown' }).click();
  await expect(
    page.getByRole('list', { name: 'Rundown' }).getByText('First Dance'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Move First Dance down' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Order saved' }),
  ).toBeVisible();
  await page.getByRole('tab', { name: /Details & Venue/ }).click();
  await expect(page.getByLabel('Subtitle')).toHaveValue('Midnight floor');
  await click('Save details');
  await expect(page.getByText('Dancing saved.')).toBeVisible();

  // Customize Dancing Dress Code
  await page.getByRole('tab', { name: 'Dress Code' }).click();
  await click('Customize for this event');
  await page.getByLabel(/^Dress code title/).fill('Sparkle Night');
  await click('Save dress code');
  await expect(page.getByText('Dancing dress code saved.')).toBeVisible();

  // Update shared default Dress Code in General Settings & verify affected names + photo groups
  await backToEvents();
  await click('General Settings');
  // Clearing Venue in Indonesian previews Lokasi
  await page.getByLabel('Venue', { exact: true }).fill('');
  await expect(page.getByText('Lokasi', { exact: true })).toBeVisible();

  await page.getByRole('tab', { name: 'Default dress code' }).click();
  await expect(
    page
      .getByText(
        'Applies to Reception, After party. Custom event dress codes stay unchanged.',
      )
      .first(),
  ).toBeVisible();

  await page.getByLabel(/^Dress code title/).fill('Garden Pastel');
  const png = await samplePng();
  for (const group of ['For Women', 'For Men']) {
    await click(`Add photos · ${group}`);
    const picker = page.getByRole('dialog');
    await picker.getByRole('tab', { name: 'Upload' }).click();
    const chooser = page.waitForEvent('filechooser');
    await picker.getByRole('button', { name: 'Upload images' }).click();
    await (
      await chooser
    ).setFiles({
      name: `${group.toLowerCase().replaceAll(' ', '-')}.png`,
      mimeType: 'image/png',
      buffer: png,
    });
    await picker
      .getByRole('button', { name: 'Use image', exact: true })
      .click();
    await expect(page.getByAltText(`${group} inspiration 1`)).toBeVisible();
  }
  await click('Save dress code');
  await expect(page.getByText('Default dress code saved.')).toBeVisible();

  // Restore inheritance on Dancing and verify shared default now applies to all three events
  await backToEvents();
  await page.getByRole('button', { name: 'Edit Dancing', exact: true }).click();
  await page.getByRole('tab', { name: 'Dress Code' }).click();
  await click('Use default dress code');
  await click('Restore default dress code');
  await expect(
    page.getByText('Dancing now uses the default dress code.'),
  ).toBeVisible();
  await expect(page.getByText('Garden Pastel')).toBeVisible();

  await backToEvents();
  await click('General Settings');
  await page.getByRole('tab', { name: 'Default dress code' }).click();
  await expect(
    page.getByText('Applies to Reception, Dancing, After party.').first(),
  ).toBeVisible();
});
