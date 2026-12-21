import { expect } from '@playwright/test';
import { test } from './runtime';
import { seedSession, createWedding } from './setup';
import { inspectStyles } from './styles';

test('authenticated Canvas and standalone Demo isolate styles, names and Guest actions', async ({
  page,
  baseURL,
}) => {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  const guestRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/guest/'))
      guestRequests.push(request.method());
  });
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const dashboard = page.url();
  const weddingId = dashboard.split('/').pop();
  await page.goto(dashboard + '/designs');
  await page.getByRole('link', { name: 'Open AI Design Canvas' }).click();
  const frame = page.frameLocator('iframe[title="Invitation preview"]');
  await expect(frame.locator('#tw-hero')).toContainText('Sam');
  await expect(
    page.getByRole('separator', { name: 'Resize controls' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Gallery Demo' }).click();
  await expect(frame.locator('#tw-hero')).toContainText('Jane');
  await expect(frame.locator('body')).not.toContainText('Sam');
  await expect(frame.locator('.tw-hero-img')).toHaveJSProperty(
    'complete',
    true,
  );
  await expect
    .poll(() =>
      frame
        .locator('.tw-hero-img')
        .evaluate((el: HTMLImageElement) => el.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Events', exact: true }).click();
  await expect(frame.locator('.tw-occasion-tabs')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('main')).toBeInViewport();
  expect(
    await page
      .getByRole('main')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await page.getByRole('button', { name: 'Edit Design' }).click();
  await expect(page.getByRole('tab', { name: 'History' })).toBeVisible();
  await page.getByRole('button', { name: 'Close controls' }).click();
  await expect(page.getByRole('tab', { name: 'History' })).toBeHidden();
  const href = await page
    .getByRole('link', { name: 'Open Full Preview' })
    .getAttribute('href');
  await page.setViewportSize({ width: 1280, height: 720 });
  const response = await page.goto(href!);
  expect(response?.headers()['x-frame-options']).toBe('SAMEORIGIN');
  expect(response?.headers()['content-security-policy']).toContain(
    "frame-ancestors 'self'",
  );
  expect(await inspectStyles(page)).toMatchObject({
    hasSaasTokens: false,
    hasSaasRules: false,
  });
  await page.getByRole('tab', { name: /Reception/ }).click();
  await expect(page.getByRole('tab', { name: /Reception/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.locator('a.tw-nav-brand').click();
  await page.getByRole('button', { name: 'Open Invitation' }).click();
  await expect(page.locator('#tw-hero')).toContainText('Jane');
  await page
    .locator('.tw-wishes-form')
    .evaluate((form: HTMLFormElement) => form.requestSubmit());
  await expect(page.getByText(/Preview only/)).toBeVisible();
  expect(guestRequests).toEqual([]);
  await page.goto('/preview/canvas?weddingId=' + weddingId + '&mode=full');
  await expect(page.locator('#tw-hero')).toContainText('Sam');
});
