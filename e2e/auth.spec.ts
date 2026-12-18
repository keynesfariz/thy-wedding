import { test, expect } from '@playwright/test';

async function login({
  page,
  request,
}: Pick<import('@playwright/test').PlaywrightTestArgs, 'page' | 'request'>) {
  const email = 'login-' + crypto.randomUUID() + '@example.com';
  await page.goto('/login?features=smart_rsvp&remix=garden');
  await page.getByLabel('Email').fill(email, { timeout: 5000 });
  await page.getByRole('button', { name: 'Send magic link' }).click();
  await expect(page.getByText('Check your inbox')).toBeVisible();
  const mailpit = 'http://127.0.0.1:54324/api/v1';
  let id: string | undefined;
  await expect
    .poll(async () => {
      const { messages } = await (
        await request.get(mailpit + '/messages')
      ).json();
      id = messages.find(
        (m: { To: { Address: string }[] }) => m.To[0]?.Address === email,
      )?.ID;
      return id;
    })
    .toBeTruthy();
  const { HTML } = await (await request.get(mailpit + '/message/' + id)).json();
  const link = HTML.match(/href="([^"]+\/verify[^"]*)"/)[1].replaceAll(
    '&amp;',
    '&',
  );
  await page.goto(link);
  await expect(page).toHaveURL(
    /\/onboarding\?features=smart_rsvp&remix=garden$/,
  );
}
test('Magic Link preserves onboarding choices and allows sign out', async ({
  page,
  request,
}) => {
  await login({ page, request });
  const weddings = [];
  for (let i = 0; i < 2; i++) {
    if (i === 0) await page.getByLabel('Display name').fill('Sam');
    else {
      await page.getByRole('button', { name: 'Wedding Switcher' }).click();
      await page.getByRole('link', { name: '+ New Wedding' }).click();
      await expect(page).toHaveURL(/dashboard\/new$/);
      await expect(page.getByLabel('Display name')).toBeHidden();
    }
    for (const [index, name] of ['Sam', 'Alex'].entries()) {
      await page
        .getByRole('textbox', { name: 'Full name' })
        .nth(index)
        .fill(name);
      await page
        .getByRole('textbox', { name: 'Nickname' })
        .nth(index)
        .fill(name);
    }
    await page
      .getByRole('textbox', { name: 'Wedding URL' })
      .fill('couple-' + crypto.randomUUID());
    await expect(page.getByText('Available', { exact: true })).toBeVisible();
    const next = page.getByRole('button', { name: 'Continue' });
    await next.click();
    await page
      .getByLabel('Date and time')
      .filter({ visible: true })
      .fill('2031-02-03T11:00');
    await page.getByRole('textbox', { name: 'Venue name' }).fill('Garden');
    await next.click();
    const rsvp = page.getByLabel(/Smart RSVP/).filter({ visible: true });
    if (i === 0) {
      await expect(rsvp).toBeChecked();
      await expect(page.getByText(/178.000/)).toBeVisible();
      await rsvp.uncheck();
    }
    await expect(
      page.getByText(/99.000/).filter({ visible: true }),
    ).toBeVisible();
    await next.click();
    await page.getByRole('button', { name: 'Create wedding' }).click();
    await expect(page).toHaveURL(/\/dashboard\/weddings\/[a-f0-9-]{36}$/);
    await expect(
      page.getByText(/5 starter AI credits/i).filter({ visible: true }),
    ).toBeVisible();
    weddings.push(page.url());
  }
  expect(weddings[0]).not.toBe(weddings[1]);
  const switcher = page.getByRole('button', { name: 'Wedding Switcher' });
  await switcher.click();
  await page
    .locator('aside:visible')
    .getByRole('link', { name: /Owner/i })
    .filter({ visible: true })
    .and(page.locator('[href="' + new URL(weddings[0]).pathname + '"]'))
    .click();
  await expect(page).toHaveURL(weddings[0]);
  const id = weddings[0].split('/').pop();
  for (const name of [
    'Content & Layout',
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
  await page.goto('/dashboard');
  await expect(page).toHaveURL(weddings[0]);
  await switcher.click();
  await page.getByRole('link', { name: 'Account & AI Wallet' }).click();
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
  await page.goto(weddings[0]);
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
  await expect(switcher).toHaveCount(0);
});
