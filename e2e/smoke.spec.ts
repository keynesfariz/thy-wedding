import { recordApiResponse } from './diagnostics';
import { test } from './invitation';
import { expect, type Page } from '@playwright/test';

import { inspectStyles } from './styles';
async function assertBareRoutesWithoutSaasBleed(
  page: Page,
  routes: readonly string[],
) {
  for (const route of routes) {
    const response = await page.goto(route);
    expect(response?.status(), `Expected 200 on ${route}`).toBe(200);

    const styles = await inspectStyles(page);
    expect(
      styles.hasSaasTokens,
      `SaaS CSS custom properties leaked onto ${route}`,
    ).toBe(false);
    expect(
      styles.hasSaasRules,
      `SaaS Tailwind stylesheet rules leaked onto ${route}`,
    ).toBe(false);
    expect(
      styles.stylesheetCount,
      `Unexpected stylesheet loaded on bare ${route}`,
    ).toBe(0);
  }
}

test.describe('App shell and CSS isolation smoke tests', () => {
  test('SaaS marketing root renders ThyWedding shell with SaaS Tailwind CSS and zero runtime errors', async ({
    page,
  }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    await expect(page.getByText('Project ready!')).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: /ThyWedding/i }),
    ).toBeVisible();

    const styles = await inspectStyles(page);
    expect(styles.stylesheetCount).toBeGreaterThan(0);
    expect(styles.hasSaasTokens).toBe(true);
    expect(styles.primaryToken).not.toBe('');
    expect(styles.sidebarToken).not.toBe('');
    expect(styles.hasSaasRules).toBe(true);
  });

  test('SaaS route groups render cleanly with SaaS styling and zero runtime errors', async ({
    page,
  }) => {
    const saasRoutes = [
      '/gallery',
      '/gallery/demo-design',
      '/login',
      '/invites/demo-token',
      '/onboarding',
      '/dashboard',
      '/dashboard/new',
      '/dashboard/account',
      '/dashboard/weddings/demo-wedding',
      '/dashboard/weddings/demo-wedding/designs',
      '/dashboard/weddings/demo-wedding/designs/demo-design',
      '/admin',
    ];

    for (const route of saasRoutes) {
      const response = await page.goto(route);
      if (/^\/(dashboard|admin|onboarding)/.test(route)) {
        const url = new URL(page.url());
        expect(url.pathname).toBe('/login');
        expect(url.searchParams.get('next')).toBe(route);
      }
      expect(response?.status(), `Expected 200 on ${route}`).toBe(200);

      const styles = await inspectStyles(page);
      expect(styles.hasSaasTokens, `Expected SaaS tokens on ${route}`).toBe(
        true,
      );
    }
  });

  test('Unknown, unpublished and inaccessible invitation pages return HTTP 404', async ({
    request,
    invitation,
  }) => {
    for (const base of [
      '/wedding/' + crypto.randomUUID(),
      invitation.draft,
      invitation.limited,
    ]) {
      for (const suffix of ['', '/events', '/rsvp', '/gifts', '/faq']) {
        const response = await request.get(base + suffix);
        expect(response.status(), base + suffix).toBe(
          base === invitation.limited && !suffix ? 200 : 404,
        );
      }
    }
  });

  test('Preview routes render with zero SaaS stylesheet bleed and zero runtime errors', async ({
    page,
  }) => {
    await assertBareRoutesWithoutSaasBleed(page, [
      '/preview/canvas',
      '/preview/gallery/demo-design',
    ]);
  });

  test('Root Proxy emits Referrer-Policy and query-gated X-Robots-Tag headers on live HTTP responses', async ({
    request,
    invitation,
  }) => {
    const publicWedding = await request
      .get(invitation.home)
      .then(recordApiResponse);
    expect(publicWedding.status()).toBe(200);
    expect(publicWedding.headers()['referrer-policy']).toBe('no-referrer');
    expect(publicWedding.headers()['x-robots-tag']).toBeUndefined();

    const inviteWedding = await request
      .get(invitation.home + '/events?invite=' + invitation.invite)
      .then(recordApiResponse);
    expect(inviteWedding.status()).toBe(200);
    expect(inviteWedding.headers()['referrer-policy']).toBe('no-referrer');
    expect(inviteWedding.headers()['x-robots-tag']).toBe('noindex, nofollow');

    const personalizedWedding = await request
      .get(invitation.home + '?to=Budi')
      .then(recordApiResponse);
    expect(personalizedWedding.status()).toBe(200);
    expect(personalizedWedding.headers()['referrer-policy']).toBe(
      'no-referrer',
    );
    expect(personalizedWedding.headers()['x-robots-tag']).toBe(
      'noindex, nofollow',
    );

    const saasRoot = await request.get('/').then(recordApiResponse);
    expect(saasRoot.status()).toBe(200);
    expect(saasRoot.headers()['referrer-policy']).not.toBe('no-referrer');
    expect(saasRoot.headers()['x-robots-tag']).toBeUndefined();
  });
});

test('theme shortcut ignores keyless events and typing', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/login');
  const root = page.locator('html');
  await expect(async () => {
    await page.keyboard.press('d');
    await expect(root).toHaveClass(/\bdark\b/, { timeout: 500 });
  }).toPass({ timeout: 5000 });

  await page.evaluate(() => window.dispatchEvent(new Event('keydown')));
  await page.locator('input[type=email]').press('d');
  await expect(root).toHaveClass(/\bdark\b/);

  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+D');
  await expect(root).toHaveClass(/\blight\b/);
});
