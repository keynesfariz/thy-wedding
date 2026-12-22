import { recordApiResponse } from './diagnostics';
import type { Database } from '../lib/supabase/database.types';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createServerClient } from '@supabase/ssr';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { getSupabasePublicEnv } from '../lib/supabase/env';
import { expect } from '@playwright/test';
export async function createWedding(
  page: import('@playwright/test').Page,
  i: number,
  withRsvp = false,
  check?: (page: import('@playwright/test').Page) => Promise<void>,
) {
  if (i !== 0) {
    await page.getByRole('button', { name: 'Wedding Switcher' }).click();
    await page.getByRole('menuitem', { name: '+ New Wedding' }).click();
    await expect(page).toHaveURL(/dashboard\/new$/);
    await expect(page.getByLabel('Display name')).toBeHidden();
  }
  for (const [index, name] of ['Sam', 'Alex'].entries()) {
    await page
      .getByRole('textbox', { name: 'Full name' })
      .nth(index)
      .fill(name);
  }
  if (i !== 0) {
    await page
      .getByText('Customize names and URL')
      .filter({ visible: true })
      .click();
    await page
      .getByRole('textbox', { name: 'Wedding URL' })
      .fill('couple-' + crypto.randomUUID());
    await expect(page.getByText('Available', { exact: true })).toBeVisible();
  }
  const next = page.getByRole('button', { name: 'Continue' });
  await expect(next).toBeEnabled();
  await check?.(page);
  await next.click();
  await page
    .getByLabel('Date and time')
    .filter({ visible: true })
    .fill('2031-02-03T11:00');
  await page.getByRole('textbox', { name: 'Venue name' }).fill('Garden');
  await check?.(page);
  await next.click();
  const rsvp = page.getByRole('checkbox', { name: /Smart RSVP/ });
  if (withRsvp) {
    await expect(rsvp).toBeChecked();
    await expect(rsvp.locator('..')).toContainText(/Rp\u00a079\.000$/);
    await expect(page.locator('strong[aria-live="polite"]')).toHaveText(
      /^Estimated total Rp\u00a0178\.000$/,
    );
    await rsvp.uncheck();
  }
  await expect(
    page.locator('strong[aria-live="polite"]').filter({ visible: true }),
  ).toHaveText(/^Estimated total Rp\u00a099\.000$/);
  await check?.(page);
  await next.click();
  const create = page.getByRole('button', { name: 'Create wedding' });
  await expect(create).toBeVisible();
  await check?.(page);
  await create.click();
  await expect(page).toHaveURL(/\/dashboard\/weddings\/[a-f0-9-]{36}$/);
  await expect(
    page.getByText(/5 starter · 0 wallet/i).filter({ visible: true }),
  ).toBeVisible();
}

export async function login({
  page,
  request,
}: Pick<import('@playwright/test').PlaywrightTestArgs, 'page' | 'request'>) {
  const email = 'login-' + crypto.randomUUID() + '@example.com';
  await page.goto('/login?features=smart_rsvp&remix=garden');
  await authenticate(page, email, request);
  await expect(page).toHaveURL(
    /\/onboarding\?features=smart_rsvp&remix=garden$/,
  );
}
export async function authenticate(
  page: import('@playwright/test').Page,
  email: string,
  request: import('@playwright/test').APIRequestContext,
) {
  await page.getByLabel('Email').fill(email, { timeout: 5000 });
  await page.getByRole('button', { name: 'Send magic link' }).click();
  await expect(page.getByText('Check your inbox')).toBeVisible();
  const local = existsSync('supabase/.env')
    ? parseEnv(readFileSync('supabase/.env', 'utf8'))
    : {};
  const port =
    process.env.SUPABASE_LOCAL_SMTP_PORT ??
    local.SUPABASE_LOCAL_SMTP_PORT ??
    '54324';
  const mailpit = 'http://127.0.0.1:' + port + '/api/v1';
  let id: string | undefined;
  await expect
    .poll(async () => {
      const { messages } = await (
        await request.get(mailpit + '/messages').then(recordApiResponse)
      ).json();
      id = messages.find(
        (m: { To: { Address: string }[] }) => m.To[0]?.Address === email,
      )?.ID;
      return id;
    })
    .toBeTruthy();
  const { HTML } = await (
    await request.get(mailpit + '/message/' + id).then(recordApiResponse)
  ).json();
  const link = HTML.match(/href="([^"]+\/verify[^"]*)"/)[1].replaceAll(
    '&amp;',
    '&',
  );
  await page.goto(link);
}

// Exercise the real mail flow in auth journeys. Keep bulk fixtures off the mail quota.
export async function seedSession(
  page: import('@playwright/test').Page,
  baseURL: string,
) {
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const { data, error } =
    await createSupabaseAdminClient().auth.admin.generateLink({
      type: 'magiclink',
      email: crypto.randomUUID() + '@example.com',
    });
  if (error) throw error;
  const { url, key } = getSupabasePublicEnv();
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => [],
      setAll: async (cookies) =>
        page
          .context()
          .addCookies(
            cookies.map(({ name, value }) => ({ name, value, url: baseURL })),
          ),
    },
  });
  const result = await client.auth.verifyOtp({
    token_hash: data.properties.hashed_token,
    type: 'email',
  });
  if (result.error) throw result.error;
  await page.goto('/onboarding?features=smart_rsvp&remix=garden');
}

export function sessionClient(page: import('@playwright/test').Page) {
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const { url, key } = getSupabasePublicEnv();
  return createServerClient<Database>(url, key, {
    cookies: { getAll: () => page.context().cookies(), setAll: () => {} },
  });
}
