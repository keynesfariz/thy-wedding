import { test } from './runtime';
import { expect } from '@playwright/test';
import { createWedding, login } from './setup';

test('Magic Link preserves onboarding choices and allows sign out', async ({
  page,
  request,
  runtime,
}) => {
  await login({ page, request });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  const weddings = [];
  for (let i = 0; i < 2; i++) {
    await createWedding(page, i, i === 0);
    weddings.push(page.url());
  }
  expect(weddings[0]).not.toBe(weddings[1]);
  const switcher = page.getByRole('button', { name: 'Wedding Switcher' });
  await switcher.click();
  await page
    .getByRole('menuitem', { name: /Owner/i })
    .and(page.locator('[href="' + new URL(weddings[0]).pathname + '"]'))
    .click();
  await expect(page).toHaveURL(weddings[0]);
  const id = weddings[0].split('/').pop();
  for (const name of [
    'Hero & Branding',
    'Home Order & Features',
    'Events',
    'Guests & RSVP',
    'Wishes',
    'Designs',
    'Billing & Features',
    'Settings & Team',
    'Overview',
  ]) {
    const link = page
      .getByRole('navigation', { name: 'Wedding' })
      .getByRole('link', { name, exact: true });
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(
      page.getByRole('heading', { name, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Preview' })).toHaveAttribute(
      'href',
      '/preview/canvas?weddingId=' + id + '&mode=full',
    );
  }
  await expect(page.getByRole('button', { name: 'Publish' })).toBeDisabled();
  await expect(
    page.getByRole('heading', { name: 'Publish readiness' }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  await menu.click();
  await page.getByRole('button', { name: 'Wedding Switcher' }).click();
  await page.getByRole('menuitem', { name: 'Account & AI Wallet' }).click();
  await expect(page).toHaveURL(/dashboard\/account$/);
  await page.goBack();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/dashboard');
  await expect(page).toHaveURL(weddings[0]);
  await switcher.click();
  await page.getByRole('menuitem', { name: 'Account & AI Wallet' }).click();
  await expect(page.getByText('0 wallet credits')).toBeVisible();
  await expect(
    page
      .getByRole('row')
      .filter({ hasText: 'wedding starter grant' })
      .filter({ hasText: '+5' }),
  ).toHaveCount(2);
  const display = page.getByRole('textbox', { name: 'Display name' });
  await display.fill('   ');
  const save = page.getByRole('button', { name: 'Save name' });
  await save.click();
  await expect(page.getByText('Enter 1–80 characters.')).toBeVisible();
  await display.fill('Sam Lee');
  await save.click();
  await expect(page.getByText('Name saved')).toBeVisible();
  await page.reload();
  await expect(display).toHaveValue('Sam Lee');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
  await login({ page, request });
  runtime.nonMember(page, weddings[0]);
  await page.goto(weddings[0]);
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
  await expect(switcher).toHaveCount(0);
});

test('onboarding hydrates across time zone and rupiah formatting differences', async ({
  page,
  request,
}) => {
  // Simulate a different ICU release which includes UTC and a different alias.
  await page.addInitScript(() => {
    // Some browsers omit the space after the rupiah symbol.
    const proto = Intl.NumberFormat.prototype;
    const format = Object.getOwnPropertyDescriptor(proto, 'format')!.get!;
    Object.defineProperty(proto, 'format', {
      get() {
        const original = format.call(this);
        return (value: number) => original(value).replace(/^Rp\s+/, 'Rp');
      },
    });
    const supported = Intl.supportedValuesOf;
    Intl.supportedValuesOf = (key) =>
      key === 'timeZone'
        ? ['UTC', 'Africa/Asmara', 'Asia/Jakarta']
        : supported(key);
  });
  await login({ page, request });
  await page.waitForLoadState('networkidle');
  const zone = page.locator('select[name="zone"]');
  await expect(zone).toHaveValue('Asia/Jakarta');
  await expect(zone.locator('option', { hasText: /^UTC$/ })).toHaveCount(1);
  await expect(
    zone.locator('option', { hasText: /^Asia\/Makassar$/ }),
  ).toHaveCount(1);
});
