import { test } from './invitation';
import { expect, type Page } from '@playwright/test';

import { inspectStyles } from './styles';

const SEEDED_STUDIO_DESIGN_ID = '019c0000-0000-7000-8000-000000000001';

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
      page.getByRole('link', { name: 'ThyWedding', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: /Editorial digital wedding invitations/i,
      }),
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
      `/gallery/${SEEDED_STUDIO_DESIGN_ID}`,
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

  test('Preview routes render with zero SaaS stylesheet bleed and zero runtime errors', async ({
    page,
  }) => {
    await page.goto('/preview/canvas');
    await expect(page).toHaveURL(/\/login\?/);
    await assertBareRoutesWithoutSaasBleed(page, [
      `/preview/gallery/${SEEDED_STUDIO_DESIGN_ID}`,
    ]);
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
