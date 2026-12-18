import { test, expect } from '@playwright/test';

test('Magic Link preserves onboarding choices and allows sign out', async ({
  page,
  request,
}) => {
  const email = 'login-' + crypto.randomUUID() + '@example.com';
  await page.goto('/login?features=music&remix=garden');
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
  await expect(page).toHaveURL(/\/onboarding\?features=music&remix=garden$/);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
});
