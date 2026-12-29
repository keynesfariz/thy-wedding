import { expect } from '@playwright/test';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

test('author a private occasion and place its venue pin explicitly', async ({
  page,
  baseURL,
}) => {
  let searches = 0;
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route('https://nominatim.openstreetmap.org/**', (route) => {
    searches++;
    return route.fulfill({ json: [{ lat: '-6.2', lon: '106.8' }] });
  });
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/events');
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 8000 });
  const backToEvents = () =>
    page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Events', exact: true })
      .click({ timeout: 8000 });

  await click('Add event');
  await page.getByLabel(/Event title/).fill('After party');
  await page.getByLabel(/^Start date/).fill('2031-02-03');
  await page.getByLabel(/^Start time/).fill('19:30');
  await page.getByRole('radio', { name: 'Private' }).click();
  await page.getByLabel('Address').fill('Jakarta');
  expect(searches).toBe(0);
  await click('Find on Map');
  await expect(page.getByLabel('Coordinates')).toHaveValue('-6.2, 106.8');
  expect(searches).toBe(1);
  await click('Create event');
  await expect(page.getByText('After party created.')).toBeVisible();
  await expect(
    page.getByRole('tab', { name: 'Details & Venue' }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByText('Private', { exact: true }).first(),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('button', { name: /Move After party (up|down)/i }),
  ).toHaveCount(0);
  const party = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: 'Edit After party', exact: true }),
  });
  await party.getByRole('button', { name: 'Pin countdown' }).click();
  await expect(
    party.getByRole('button', { name: 'Clear countdown' }),
  ).toBeVisible();

  await click('Edit After party');
  await expect(page.getByLabel('Coordinates')).toHaveValue('-6.2, 106.8');
  const map = page.getByLabel('Venue map');
  await map.click({ position: { x: 132, y: 110 } });
  await expect(page.getByLabel('Coordinates')).not.toHaveValue('-6.2, 106.8');
  const placed = await page.getByLabel('Coordinates').inputValue();
  await page
    .getByTitle('Venue pin')
    .dragTo(map, { targetPosition: { x: 154, y: 120 } });
  await expect(page.getByLabel('Coordinates')).not.toHaveValue(placed);
  await click('Clear pin');
  await click('Save details');
  await expect(page.getByText('After party saved.')).toBeVisible();

  await backToEvents();
  page.once('dialog', (dialog) => dialog.accept());
  await party.getByRole('button', { name: 'Delete' }).click();
  await expect(party).toHaveCount(0);
});

test('edit occasion sections and general settings with independent drafts', async ({
  page,
  baseURL,
}) => {
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 204 }),
  );
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/events');
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 5000 });
  const tab = (name: string | RegExp) =>
    page.getByRole('tab', { name }).click({ timeout: 8000 });
  const fill = (label: string | RegExp, value: string) =>
    page
      .getByLabel(label)
      .filter({ visible: true })
      .first()
      .fill(value, { timeout: 4000 });
  const backToEvents = () =>
    page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Events', exact: true })
      .click({ timeout: 8000 });

  await click('General Settings');
  await fill(/^Venue$/, 'Place');
  await click('Save labels');
  await expect(page.getByText('Labels saved for all events.')).toBeVisible();
  await backToEvents();

  await page
    .getByRole('button', { name: /^Edit / })
    .first()
    .click({ timeout: 8000 });

  await expect(page.getByRole('tab')).toHaveText([
    'Details & Venue',
    'Rundown',
    'Guest Information',
    'Travel',
    'Meal Options',
    'Dress Code',
  ]);

  await tab('Rundown');
  await click('Add rundown item');
  const rundownSheet = page.getByRole('dialog');
  await rundownSheet.getByLabel(/^Title/).fill('Toast');
  await rundownSheet.getByLabel(/^Start time/).fill('18:00');
  await rundownSheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Toast saved.')).toBeVisible();

  await tab('Guest Information');
  await expect(
    page.getByText(/Information shown on the invitation for /i),
  ).toBeVisible();
  await click('Add guest information');
  await fill(/^Title/, 'Access');
  await fill(/^Body/, 'Lift');
  await fill('Lucide icon', 'info');
  await page.getByRole('button', { name: 'Info', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Clear Info', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Clear Info', exact: true }).click();
  await page.getByRole('button', { name: 'Info', exact: true }).click();
  await click('Save changes');
  await expect(page.getByText(/guest information saved\./i)).toBeVisible();
  await expect(page.locator('[data-lucide-icon="Info"]')).toBeVisible();

  await tab('Travel');
  await click('Add travel tip');
  await fill(/^Category/, 'Parking');
  await fill(/^Title/, 'Valet');
  await fill(/^Description/, 'At the entrance');
  await fill('Lucide icon', 'car');
  await page.getByRole('button', { name: 'Car', exact: true }).click();
  await click('Save changes');
  await expect(page.getByText(/travel tip saved\./i)).toBeVisible();
  await expect(page.locator('[data-lucide-icon="Car"]')).toBeVisible();

  await tab('Meal Options');
  await fill(/^Label/, 'Vegan');
  await click('Add meal');
  await expect(page.getByText(/Meal option saved/)).toBeVisible();

  await tab('Dress Code');
  await page
    .getByRole('checkbox', { name: 'Customize for this Event' })
    .check({ timeout: 4000 });
  await click('Add color');
  await fill('Hex color 1', '#123456');
  await page.getByLabel('Hex color 1').blur();
  await click('Save dress code');
  await expect(page.getByText(/dress code saved\./)).toBeVisible();

  await page.reload();
  await click('General Settings');
  await expect(page.getByLabel('Venue', { exact: true })).toHaveValue('Place');
  await backToEvents();

  await page
    .getByRole('button', { name: /^Edit / })
    .first()
    .click({ timeout: 8000 });
  await tab('Guest Information');
  await expect(page.getByText('Access', { exact: true })).toBeVisible();
  await expect(page.locator('[data-lucide-icon="Info"]')).toBeVisible();

  await tab('Travel');
  await expect(page.getByText('Valet', { exact: true })).toBeVisible();
  await expect(page.locator('[data-lucide-icon="Car"]')).toBeVisible();

  await tab('Meal Options');
  await expect(
    page
      .getByLabel(/^Label/)
      .filter({ visible: true })
      .first(),
  ).toHaveValue('Vegan', { timeout: 2500 });
  await tab('Rundown');
  await expect(
    page.getByRole('list', { name: 'Rundown' }).getByText('Toast'),
  ).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Rundown' }).getByText('18:00'),
  ).toBeVisible();
  await tab('Dress Code');
  await expect(page.getByLabel('Hex color 1')).toHaveValue('#123456');
  await expect(
    page.getByRole('button', { name: 'Remove color' }),
  ).toBeVisible();
});

test('detaching dress inspiration keeps the library file', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/events');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await button('General Settings').click();
  await page.getByRole('tab', { name: 'Default dress code' }).click();
  const chooser = page.waitForEvent('filechooser');
  await button('Photo For Men').click();
  const { default: sharp } = await import('sharp');
  const { randomBytes } = await import('node:crypto');
  const buffer = await sharp(randomBytes(512 * 512 * 3), {
    raw: { width: 512, height: 512, channels: 3 },
  })
    .png()
    .toBuffer();
  await (
    await chooser
  ).setFiles({ name: 'suit.png', mimeType: 'image/png', buffer });
  await expect(page.getByAltText('For Men inspiration 1')).toBeVisible();
  await button('Save dress code').click();
  await expect(page.getByText('Default dress code saved.')).toBeVisible();
  const meter = page.locator('aside');
  await expect(meter).not.toContainText('0.0 / 50 MB');
  await page.reload();
  await button('General Settings').click();
  await page.getByRole('tab', { name: 'Default dress code' }).click();
  await button('Detach photo').click();
  await button('Save dress code').click();
  await expect(page.getByText('Default dress code saved.')).toBeVisible();
  await expect(page.getByAltText('For Men inspiration 1')).toBeHidden();
  await expect(meter).not.toContainText('0.0 / 50 MB');
});

test('reorder rundown activities with Undo while preserving unsaved event draft (#125)', async ({
  page,
  baseURL,
}) => {
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 204 }),
  );
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/events');

  await page
    .getByRole('button', { name: /^Edit / })
    .first()
    .click({ timeout: 8000 });

  await page.getByLabel('Subtitle').fill('Unsaved subtitle draft');

  await page.getByRole('tab', { name: 'Rundown' }).click();
  for (const [title, start, end] of [
    ['Doors Open', '17:00', '17:30'],
    ['Dinner Service', '18:00', ''],
  ]) {
    await page.getByRole('button', { name: 'Add rundown item' }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByLabel(/^Title/).fill(title);
    await sheet.getByLabel(/^Start time/).fill(start);
    if (end) await sheet.getByLabel(/^End time/).fill(end);
    await sheet.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`${title} saved.`)).toBeVisible();
  }

  const list = page.getByRole('list', { name: 'Rundown' });
  await page.getByRole('button', { name: 'Move Doors Open down' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Order saved' }),
  ).toBeVisible();
  await expect(list.getByRole('listitem').first()).toContainText(
    'Dinner Service',
  );

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Move undone' }),
  ).toBeVisible();
  await expect(list.getByRole('listitem').first()).toContainText('Doors Open');

  await page.getByRole('button', { name: 'Move Doors Open down' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Order saved' }),
  ).toBeVisible();

  await page.getByRole('tab', { name: /Details & Venue/ }).click();
  await expect(page.getByLabel('Subtitle')).toHaveValue(
    'Unsaved subtitle draft',
  );

  page.once('dialog', (dialog) => dialog.accept());
  await page.reload();
  await page
    .getByRole('button', { name: /^Edit / })
    .first()
    .click({ timeout: 8000 });
  await page.getByRole('tab', { name: 'Rundown' }).click();
  await expect(
    page.getByRole('list', { name: 'Rundown' }).getByRole('listitem').first(),
  ).toContainText('Dinner Service');
});
