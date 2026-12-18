import { test, expect } from '@playwright/test';

test('Magic Link preserves onboarding choices and allows sign out', async ({
  page,
  request,
}) => {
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
  const weddings = [];
  for (let i = 0; i < 2; i++) {
    if (i === 0) await page.getByLabel('Display name').fill('Sam');
    else {
      await page.goto('/dashboard/new');
      await expect(page.getByLabel('Display name')).toHaveCount(0);
    }
    for (const [index, name] of ['Sam', 'Alex'].entries()) {
      await page.getByLabel('Full name').nth(index).fill(name);
      await page.getByLabel('Nickname').nth(index).fill(name);
    }
    await page.getByLabel('Wedding URL').fill('couple-' + crypto.randomUUID());
    await expect(page.getByText('Available', { exact: true })).toBeVisible();
    const next = page.getByRole('button', { name: 'Continue' });
    await next.click();
    await page.getByLabel('Date and time').fill('2031-02-03T11:00');
    await page.getByLabel('Venue name').fill('Garden');
    await next.click();
    const rsvp = page.getByLabel(/Smart RSVP/);
    if (i === 0) {
      await expect(rsvp).toBeChecked();
      await expect(page.getByText(/178.000/)).toBeVisible();
      await rsvp.uncheck();
    }
    await expect(page.getByText(/99.000/)).toBeVisible();
    await next.click();
    await page.getByRole('button', { name: 'Create wedding' }).click();
    await expect(page).toHaveURL(/\/dashboard\/weddings\/[a-f0-9-]{36}$/);
    await expect(page.getByText(/5 starter AI credits/i)).toBeVisible();
    weddings.push(page.url());
  }
  expect(weddings[0]).not.toBe(weddings[1]);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(weddings[0]);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
});
