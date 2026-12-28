import { stubExternalNetwork } from './slice5-fixture';
import { expect, type Page } from '@playwright/test';
import { test } from './runtime';
import { seedSession, createWedding } from './setup';
import { inspectStyles } from './styles';

test('authenticated Canvas and standalone Demo isolate styles, names and Guest actions', async ({
  page,
  baseURL,
}) => {
  await stubExternalNetwork(page);
  const guestRequests: string[] = [];
  page.context().on('request', (request) => {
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
  for (const label of ['Home', 'Events', 'RSVP', 'Gifts', 'FAQ']) {
    await page.getByRole('button', { name: label, exact: true }).click();
    expect(
      await frame.locator('.tw-invitation-root').evaluate((root) => {
        const sheets = Array.from(document.styleSheets);
        const hasBaseLayer = sheets.some((sheet) =>
          Array.from(sheet.cssRules).some((rule) =>
            rule.cssText.startsWith('@layer tw-base'),
          ),
        );
        return {
          hasBaseLayer,
          bg: getComputedStyle(root).getPropertyValue('--tw-bg').trim(),
          overflow:
            document.documentElement.scrollWidth >
              document.documentElement.clientWidth ||
            root.scrollWidth > root.clientWidth,
        };
      }),
    ).toEqual({
      hasBaseLayer: true,
      bg: expect.stringMatching(/^#/),
      overflow: false,
    });
  }
  await page.getByRole('button', { name: 'Events', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('main')).toBeInViewport();
  expect(
    await page
      .getByRole('main')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await page.getByRole('button', { name: 'Edit Design' }).click();
  const prompt = page.getByRole('textbox', { name: 'Creative prompt' });
  await expect(prompt).toBeVisible();
  await prompt.fill('Warm morning garden');
  await page.getByRole('button', { name: 'Close controls' }).click();
  await expect(prompt).toBeHidden();
  await page.getByRole('button', { name: 'Edit Design' }).click();
  await expect(prompt).toHaveValue('Warm morning garden');
  await page.getByRole('button', { name: 'Close controls' }).click();
  await expect(prompt).toBeHidden();
  const fullPreview = page.getByRole('link', {
    name: 'Open Full Preview (v1)',
  });
  const href = await fullPreview.getAttribute('href');
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    const preview = await page.context().newPage();
    await preview.setViewportSize(viewport);
    await stubExternalNetwork(preview);
    await standalone(preview, href!);
    await preview.close();
  }
  expect(guestRequests).toEqual([]);
  await page.goto('/preview/canvas?weddingId=' + weddingId + '&mode=full');
  await expect(page.locator('#tw-hero')).toContainText('Sam');
});

async function standalone(page: Page, href: string) {
  const response = await page.goto(href);
  if (process.env.PLAYWRIGHT_MODE !== 'dev')
    expect(response?.headers()['content-security-policy']).not.toMatch(
      /unsafe-inline|unsafe-eval/,
    );
  expect(response?.headers()['x-frame-options']).toBe('SAMEORIGIN');
  expect(response?.headers()['content-security-policy']).toContain(
    "frame-ancestors 'self'",
  );
  expect(await inspectStyles(page)).toMatchObject({
    hasSaasTokens: false,
    hasSaasRules: false,
  });
  expect(
    await page.evaluate(() =>
      Array.from(document.styleSheets)
        .filter((s) => !s.href || s.href.startsWith(location.origin))
        .some((sheet) =>
          Array.from(sheet.cssRules).some((rule) =>
            rule.cssText.startsWith('@layer tw-base'),
          ),
        ),
    ),
  ).toBe(true);
  await page.getByRole('tab', { name: /Reception/ }).click();
  await expect(page.getByRole('tab', { name: /Reception/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.locator('a.tw-nav-brand').click();
  await page.getByRole('button', { name: 'Open Invitation' }).click();
  await expect(page.locator('#tw-hero')).toContainText('Jane');
  await expect(page.locator('.tw-invitation-root:visible')).toHaveCSS(
    '--tw-hero-photo',
    /demo-garden/,
  );
  await page.getByRole('button', { name: 'Our garden' }).click();
  await expect(
    page.getByRole('dialog').getByRole('img', { name: 'Our garden' }),
  ).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await page
    .locator('.tw-wishes-form')
    .evaluate((form: HTMLFormElement) => form.requestSubmit());
  await expect(page.getByText(/Preview only/)).toBeVisible();

  for (const [name, selector] of [
    ['RSVP', '.tw-rsvp-form'],
    ['Gifts', '#tw-gifts'],
    ['Questions', '#tw-faq'],
  ]) {
    if (page.viewportSize()!.width === 390)
      await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('navigation').getByRole('link', { name }).click();
    await expect(page.locator(selector + ':visible')).toBeVisible();
    if (name === 'RSVP') {
      await page
        .getByRole('button', { name: 'Attending', exact: true })
        .first()
        .click();
      await expect(page.locator('.tw-rsvp-pax-row:visible')).toBeVisible();
    }
    expect(await inspectStyles(page)).toMatchObject({
      hasSaasTokens: false,
      hasSaasRules: false,
    });
    expect(
      await page
        .locator('html')
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
}
