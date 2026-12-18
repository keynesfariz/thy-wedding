import { expect, test, type Page } from '@playwright/test';

interface StyleInspection {
  stylesheetCount: number;
  hasSaasTokens: boolean;
  hasSaasRules: boolean;
  primaryToken: string;
  sidebarToken: string;
}

function attachRuntimeErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  const reset = () => {
    consoleErrors.length = 0;
    pageErrors.length = 0;
  };

  return { consoleErrors, pageErrors, reset };
}

async function inspectStyles(page: Page): Promise<StyleInspection> {
  return page.evaluate(() => {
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
      stylesheetCount: document.styleSheets.length,
      hasSaasTokens: Boolean(primaryToken || sidebarToken || backgroundToken),
      hasSaasRules,
      primaryToken,
      sidebarToken,
    };
  });
}

async function assertBareRoutesWithoutSaasBleed(
  page: Page,
  routes: readonly string[],
) {
  const { consoleErrors, pageErrors, reset } =
    attachRuntimeErrorCollectors(page);

  for (const route of routes) {
    reset();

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

    expect(consoleErrors, `Console errors on ${route}`).toEqual([]);
    expect(pageErrors, `Page errors on ${route}`).toEqual([]);
  }
}

test.describe('App shell and CSS isolation smoke tests', () => {
  test('SaaS marketing root renders ThyWedding shell with SaaS Tailwind CSS and zero runtime errors', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachRuntimeErrorCollectors(page);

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

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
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

    const { consoleErrors, pageErrors, reset } =
      attachRuntimeErrorCollectors(page);

    for (const route of saasRoutes) {
      reset();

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

      expect(consoleErrors, `Console errors on ${route}`).toEqual([]);
      expect(pageErrors, `Page errors on ${route}`).toEqual([]);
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
    const publicWedding = await request.get('/wedding/demo');
    expect(publicWedding.status()).toBe(200);
    expect(publicWedding.headers()['referrer-policy']).toBe('no-referrer');
    expect(publicWedding.headers()['x-robots-tag']).toBeUndefined();

    const inviteWedding = await request.get(
      '/wedding/demo/events?invite=abc123456789',
    );
    expect(inviteWedding.status()).toBe(200);
    expect(inviteWedding.headers()['referrer-policy']).toBe('no-referrer');
    expect(inviteWedding.headers()['x-robots-tag']).toBe('noindex, nofollow');

    const personalizedWedding = await request.get('/wedding/demo?to=Budi');
    expect(personalizedWedding.status()).toBe(200);
    expect(personalizedWedding.headers()['referrer-policy']).toBe(
      'no-referrer',
    );
    expect(personalizedWedding.headers()['x-robots-tag']).toBe(
      'noindex, nofollow',
    );

    const saasRoot = await request.get('/');
    expect(saasRoot.status()).toBe(200);
    expect(saasRoot.headers()['referrer-policy']).not.toBe('no-referrer');
    expect(saasRoot.headers()['x-robots-tag']).toBeUndefined();
  });
});

test('theme shortcut ignores keyless events and typing', async ({ page }) => {
  const { pageErrors } = attachRuntimeErrorCollectors(page);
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
  expect(pageErrors).toEqual([]);

  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+D');
  await expect(root).toHaveClass(/\blight\b/);
});
