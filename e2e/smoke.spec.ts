import { recordApiResponse } from './diagnostics';
import { test } from './runtime';
import { expect, type Page } from '@playwright/test';

interface StyleInspection {
  stylesheetCount: number;
  hasSaasTokens: boolean;
  hasSaasRules: boolean;
  primaryToken: string;
  sidebarToken: string;
}

async function inspectStyles(page: Page): Promise<StyleInspection> {
  return page.evaluate((dev) => {
    const rootStyle = window.getComputedStyle(document.documentElement);
    const primaryToken = rootStyle.getPropertyValue('--primary').trim();
    const sidebarToken = rootStyle.getPropertyValue('--sidebar').trim();
    const backgroundToken = rootStyle.getPropertyValue('--background').trim();

    const saasRulePattern = /--sidebar|--tw-border-style|ui-sdk/;
    const hasSaasRules = Array.from(document.styleSheets).some((sheet) => {
      try {
        return Array.from(sheet.cssRules).some((rule) =>
          saasRulePattern.test(rule.cssText),
        );
      } catch {
        return false;
      }
    });

    return {
      stylesheetCount: Array.from(document.styleSheets).filter((sheet) => {
        if (!dev || sheet.href || !sheet.cssRules.length) return true;
        return !Array.from(sheet.cssRules).every(
          (rule) =>
            rule instanceof CSSFontFaceRule &&
            rule.style.fontFamily.includes('__nextjs-Geist'),
        );
      }).length,
      hasSaasTokens: Boolean(primaryToken || sidebarToken || backgroundToken),
      hasSaasRules,
      primaryToken,
      sidebarToken,
    };
  }, process.env.PLAYWRIGHT_MODE === 'dev');
}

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

  test('Published Wedding routes render with zero SaaS stylesheet bleed and zero runtime errors', async ({
    page,
  }) => {
    await assertBareRoutesWithoutSaasBleed(page, [
      '/wedding/demo',
      '/wedding/demo/events',
      '/wedding/demo/rsvp',
      '/wedding/demo/gifts',
      '/wedding/demo/faq',
    ]);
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
  }) => {
    const publicWedding = await request
      .get('/wedding/demo')
      .then(recordApiResponse);
    expect(publicWedding.status()).toBe(200);
    expect(publicWedding.headers()['referrer-policy']).toBe('no-referrer');
    expect(publicWedding.headers()['x-robots-tag']).toBeUndefined();

    const inviteWedding = await request
      .get('/wedding/demo/events?invite=abc123456789')
      .then(recordApiResponse);
    expect(inviteWedding.status()).toBe(200);
    expect(inviteWedding.headers()['referrer-policy']).toBe('no-referrer');
    expect(inviteWedding.headers()['x-robots-tag']).toBe('noindex, nofollow');

    const personalizedWedding = await request
      .get('/wedding/demo?to=Budi')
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
