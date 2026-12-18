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
  await click('Add event');
  await page.getByLabel('Title', { exact: true }).fill('After party');
  await page.getByLabel('Start', { exact: true }).fill('2031-02-03T19:30');
  await page.getByLabel('Visibility').selectOption('invite_only');
  await page.getByLabel('Venue address').fill('Jakarta');
  expect(searches).toBe(0);
  await click('Find on Map');
  await expect(page.getByLabel('Coordinates')).toHaveValue('-6.2, 106.8');
  expect(searches).toBe(1);
  await click('Save event');
  await expect(
    page.getByText('Invite only', { exact: true }).first(),
  ).toBeVisible();
  await page.reload();
  await click('Move After party up');
  await expect(
    page.getByRole('button', { name: 'Move After party up' }),
  ).toBeDisabled();
  const party = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: 'After party', exact: true }),
  });
  await party.getByRole('button', { name: 'Pin countdown' }).click();
  await expect(
    party.getByRole('button', { name: 'Clear countdown' }),
  ).toBeVisible();
  await click('After party');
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
  await click('Save event');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await party.getByRole('button', { name: 'Delete' }).click();
  await expect(party).toHaveCount(0);
});

test('edit occasion sections and wedding defaults', async ({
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
  const tab = (name: string) =>
    page.getByRole('tab', { name }).click({ timeout: 8000 });
  const fill = (label: string, value: string) =>
    page
      .getByLabel(label, { exact: true })
      .filter({ visible: true })
      .fill(value, { timeout: 4000 });
  const save = async (name: string) => {
    await click(name);
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  };
  await click('Wedding defaults');
  await fill('Venue', 'Place');
  await save('Save labels');
  await click('Wedding defaults');
  await page
    .getByText('Edit', { exact: true })
    .first()
    .click({ timeout: 8000 });
  await tab('Rundown');
  await click('Add rundown item');
  await fill('Start time', '18:00');
  await fill('Title', 'Toast');
  await save('Save rundown');
  await tab('Information');
  await click('Add note');
  await fill('Title', 'Access');
  await fill('Body', 'Lift');
  await save('Save information');
  await tab('How to Travel');
  await click('Add travel block');
  await fill('Title', 'Valet');
  await fill('Description', 'At the entrance');
  await save('Save travel');
  await tab('Meal Options');
  await fill('Label', 'Vegan');
  await save('Add meal');
  await tab('Dress Code');
  await page
    .getByRole('checkbox', { name: 'Customize for this Event' })
    .check({ timeout: 4000 });
  await click('Add color');
  await fill('Hex color 1', '#123456');
  await page.getByLabel('Hex color 1').blur();
  await save('Save dress code');
  await page.reload();
  await click('Wedding defaults');
  await expect(page.getByLabel('Venue', { exact: true })).toHaveValue('Place');
  await click('Wedding defaults');
  await page
    .getByText('Edit', { exact: true })
    .first()
    .click({ timeout: 8000 });
  for (const [name, value] of [
    ['Information', 'Access'],
    ['Rundown', 'Toast'],
    ['How to Travel', 'Valet'],
    ['Meal Options', 'Vegan'],
  ]) {
    await tab(name);
    await expect(
      page
        .getByLabel(name === 'Meal Options' ? 'Label' : 'Title', {
          exact: true,
        })
        .filter({ visible: true })
        .first(),
    ).toHaveValue(value, { timeout: 2500 });
  }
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
  await button('Wedding defaults').click();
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
  const meter = page.locator('aside');
  await expect(meter).not.toContainText('0.0 / 50 MB');
  await page.reload();
  await button('Wedding defaults').click();
  await button('Detach photo').click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(page.getByAltText('For Men inspiration 1')).toBeHidden();
  await expect(meter).not.toContainText('0.0 / 50 MB');
});
