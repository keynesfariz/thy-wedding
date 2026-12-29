import { test } from './runtime';
import { expect } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { createWedding, login, seedSession } from './setup';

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
  await expect(page.getByRole('dialog')).toBeHidden();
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

test('suggests live Wedding URLs, supports Customize/Reset, identical roles, and centers on desktop and mobile', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await expect(page.getByPlaceholder(/sam-and-alex/i)).toHaveCount(0);
  await expect(page.getByText(/marked with/i)).toHaveCount(1);

  const form = page.locator('form').first();
  const box = await form.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThan(20);

  // Identical roles disambiguate by name and drive live normalized URL suggestions.
  await page.getByLabel('Groom role').fill('Bride');
  await page.getByLabel('First bride full name').fill('Renée Lestari');
  await page.getByLabel('Second bride full name').fill('Sari Dewi');
  await expect(
    page.getByLabel('Bride (Renée Lestari) full name'),
  ).toBeVisible();
  await expect(page.getByLabel('Bride (Sari Dewi) full name')).toBeVisible();
  await expect(page.getByText('/wedding/renee-and-sari')).toBeVisible();

  // Nickname takes precedence over first name in Partner order.
  await page.getByLabel('Bride (Renée Lestari) nickname').fill('Nana');
  await expect(page.getByText('/wedding/nana-and-sari')).toBeVisible();

  // Customize stops automatic replacement and checks availability.
  await page.getByRole('button', { name: 'Customize' }).click();
  const urlInput = page.getByRole('textbox', { name: 'Wedding URL' });
  await expect(urlInput).toHaveValue('nana-and-sari');
  const customSlug = 'custom-' + crypto.randomUUID().slice(0, 8);
  await urlInput.fill(customSlug);
  await expect(page.getByText('Available', { exact: true })).toBeVisible();
  await page.getByLabel('Bride (Nana) nickname').fill('Lina');
  await expect(urlInput).toHaveValue(customSlug);

  // Reset resumes automatic URL suggestion from current nicknames.
  await page.getByRole('button', { name: 'Reset to suggested URL' }).click();
  await expect(page.getByText('/wedding/lina-and-sari')).toBeVisible();

  // Mobile layout stays free of horizontal overflow and keeps Continue reachable.
  await page.setViewportSize({ width: 390, height: 844 });
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasOverflow).toBe(false);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Date and time').fill('2031-06-15T10:00');
  await page.getByLabel('Venue name').fill('Pendopo');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(
    page.getByRole('checkbox', { name: /Smart RSVP/ }),
  ).toBeChecked();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Venue name')).toHaveValue('Pendopo');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create wedding' }).click();
  await expect(page).toHaveURL(/\/dashboard\/weddings\/[a-f0-9-]{36}$/);

  // Non-Latin names on /dashboard/new fall back to an automatic wedding-<hex> slug.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/dashboard/new');
  const newFormBox = await page.locator('main form').first().boundingBox();
  expect(newFormBox).not.toBeNull();
  expect(newFormBox!.y).toBeGreaterThan(56);
  await page.getByLabel('Bride full name').fill('🌸');
  await page.getByLabel('Groom full name').fill('✨');
  await expect(page.getByText(/Assigned when you create/i)).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Date and time').fill('2031-07-20T14:00');
  await page.getByLabel('Venue name').fill('Pavilion');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create wedding' }).click();
  await expect(page).toHaveURL(/\/dashboard\/weddings\/[a-f0-9-]{36}$/);

  const secondId = page.url().split('/').pop()!;
  const { data: secondWedding } = await createSupabaseAdminClient()
    .from('weddings')
    .select('slug')
    .eq('id', secondId)
    .single()
    .throwOnError();
  expect(secondWedding.slug).toMatch(/^wedding-[a-f0-9]{8}$/);
});

test('handles automatic and custom URL collisions while preserving entered values', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  const token = crypto.randomUUID().slice(0, 6);
  const firstPartner = `luna${token}`;
  const secondPartner = `aria${token}`;

  // First wedding claims the automatic slug.
  await page.getByLabel('Bride full name').fill(firstPartner);
  await page.getByLabel('Groom full name').fill(secondPartner);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Date and time').fill('2031-08-01T10:00');
  await page.getByLabel('Venue name').fill('Hall A');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create wedding' }).click();
  await expect(page).toHaveURL(/\/dashboard\/weddings\/[a-f0-9-]{36}$/);
  const firstId = page.url().split('/').pop()!;

  // Second wedding with identical names in automatic mode resolves collision with a suffix.
  await page.goto('/dashboard/new');
  await page.getByLabel('Bride full name').fill(firstPartner);
  await page.getByLabel('Groom full name').fill(secondPartner);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Date and time').fill('2031-08-02T10:00');
  await page.getByLabel('Venue name').fill('Hall B');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create wedding' }).click();
  await expect(page).toHaveURL(/\/dashboard\/weddings\/[a-f0-9-]{36}$/);
  const secondId = page.url().split('/').pop()!;

  const db = createSupabaseAdminClient();
  const { data: secondWedding } = await db
    .from('weddings')
    .select('slug')
    .eq('id', secondId)
    .single()
    .throwOnError();
  expect(secondWedding.slug).toMatch(
    new RegExp(`^${firstPartner}-and-${secondPartner}-[a-f0-9]{8}$`),
  );

  // Concurrent custom URL conflict returns to Step 0 with entered values preserved.
  const contestedSlug = `contested-${token}`;
  await page.goto('/dashboard/new');
  await page.getByLabel('Bride full name').fill('Dina Pratama');
  await page.getByLabel('Groom full name').fill('Fajar Nugroho');
  await page.getByRole('button', { name: 'Customize' }).click();
  await page.getByRole('textbox', { name: 'Wedding URL' }).fill(contestedSlug);
  await expect(page.getByText('Available', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Date and time').fill('2031-09-10T11:00');
  await page.getByLabel('Venue name').fill('Taman');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();

  // Claim contestedSlug concurrently right before final submission.
  await db
    .from('weddings')
    .update({ slug: contestedSlug })
    .eq('id', firstId)
    .throwOnError();

  await page.getByRole('button', { name: 'Create wedding' }).click();
  await expect(
    page.getByText(
      'This URL is taken. Choose another or reset to the suggested URL.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Wedding URL' })).toHaveValue(
    contestedSlug,
  );
  await expect(page.getByLabel('Bride full name')).toHaveValue('Dina Pratama');

  // Resetting to suggested URL recovers cleanly with preserved Step 1 inputs.
  await page.getByRole('button', { name: 'Reset to suggested URL' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Venue name')).toHaveValue('Taman');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create wedding' }).click();
  await expect(page).toHaveURL(/\/dashboard\/weddings\/[a-f0-9-]{36}$/);
});
