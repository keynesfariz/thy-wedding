import { toastTitle } from './toast';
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
  await expect(toastTitle(page, 'After party created.')).toBeVisible();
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
  await expect(toastTitle(page, 'After party saved.')).toBeVisible();

  await backToEvents();
  page.once('dialog', (dialog) => dialog.accept());
  await party.getByRole('button', { name: 'Delete' }).click();
  await expect(party).toHaveCount(0);
});
