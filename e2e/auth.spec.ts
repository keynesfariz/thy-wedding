import { createWedding, login, authenticate, seedSession } from './setup';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { existsSync } from 'node:fs';
import { createServerClient } from '@supabase/ssr';
import { getSupabasePublicEnv } from '../lib/supabase/env';
import type { Database } from '../lib/supabase/database.types';
import { test } from './runtime';
import { expect, type Page, type Locator } from '@playwright/test';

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
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  await menu.click();
  await page.getByRole('link', { name: 'Account & AI Wallet' }).click();
  await expect(page).toHaveURL(/dashboard\/account$/);
  await page.goBack();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 1280, height: 720 });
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
  runtime.nonMember(page, weddings[0]);
  await page.goto(weddings[0]);
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
  await expect(switcher).toHaveCount(0);
});

test('Journey 6: Owner invites an Editor and transfers ownership', async ({
  page,
  request,
  runtime,
  browser,
}) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    '/login',
  );
  await expect(
    page.getByRole('link', { name: 'Start your Wedding' }),
  ).toHaveAttribute('href', '/login');
  await login({ page, request });
  await page.goto('/');
  await expect(page.locator('a[href="/dashboard"]')).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Open dashboard' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page
    .getByText('Customize names and URL')
    .filter({ visible: true })
    .click();
  runtime.abortSlugCheck(page);
  await page.route('**/onboarding', (route) => route.abort(), { times: 1 });
  const slugInput = page.getByRole('textbox', { name: 'Wedding URL' });
  await slugInput.fill('custom-wedding');
  await expect(page.getByText('Check failed. Try again.')).toBeVisible();
  await slugInput.clear();
  await createWedding(page, 0);
  const wedding = page.url();
  await page.getByRole('link', { name: 'Settings & Team' }).click();
  await expect(page.getByLabel('Editor email')).toBeVisible();
  const email = crypto.randomUUID() + '@example.com';
  async function invite() {
    await page.getByLabel('Editor email').fill(email, { timeout: 4000 });
    await page.getByRole('button', { name: 'Invite Collaborator' }).click();
    await expect(page.getByRole('button', { name: 'Revoke' })).toBeVisible();
    await expect(
      page.getByText(/Invited .* GMT · Expires .* GMT/),
    ).toBeVisible();
    return page.getByLabel('Invite link').inputValue();
  }
  const editor = await browser.newPage();
  await editor.goto(await invite());
  await page.getByRole('button', { name: 'Revoke' }).click();
  await expect(page.getByRole('button', { name: 'Revoke' })).toHaveCount(0);
  await editor.reload();
  await expect(editor.getByText(/revoked/)).toBeVisible();
  const url = await invite();
  await page.bringToFront();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  await editor.goto(url);
  await editor.getByRole('link', { name: /Sign in/ }).click();
  await authenticate(editor, email, request);
  await expect(editor).toHaveURL(url);
  await editor.getByRole('button', { name: 'Accept Invite' }).click();
  await expect(editor).toHaveURL(wedding);
  await verifyEditorPermissions(editor, wedding.split('/').at(-1)!);
  for (const suffix of ['', '/billing', '/settings']) {
    await editor.goto(wedding + suffix);
    await expect(editor.getByText('Owner only').first()).toBeVisible();
  }
  for (const name of [
    'Invite Collaborator',
    'Transfer Ownership',
    'Remove Editor',
    'Delete Wedding',
  ]) {
    await expect(editor.getByRole('button', { name })).toBeDisabled();
  }
  await page.reload();
  await page.getByRole('button', { name: 'Transfer Ownership' }).click();
  await page.getByRole('button', { name: 'Confirm transfer' }).click();
  await expect(page.getByText('Owner only').first()).toBeVisible();
  await editor.reload();
  await expect(
    editor.getByRole('button', { name: 'Invite Collaborator' }),
  ).toBeEnabled();
  await page.getByRole('button', { name: 'Leave Wedding' }).click();
  await page.getByRole('button', { name: 'Confirm leave' }).click();
  await expect(page).toHaveURL(/dashboard\/new$/);
  await editor.reload();
  await expect(
    editor.getByRole('button', { name: 'Remove Editor' }),
  ).toHaveCount(0);
  await editor.close();
});

async function verifyEditorPermissions(page: Page, id: string) {
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const { url, key } = getSupabasePublicEnv();
  const editor = createServerClient<Database>(url, key, {
    cookies: { getAll: () => page.context().cookies(), setAll: () => {} },
  });
  const { data: member } = await editor
    .from('wedding_collaborators')
    .select('user_id')
    .eq('wedding_id', id)
    .eq('role', 'editor')
    .single()
    .throwOnError();
  const results = await Promise.all([
    editor.from('weddings').update({ status: 'published' }).eq('id', id),
    editor
      .from('wedding_features')
      .update({ enabled: true })
      .eq('wedding_id', id)
      .eq('is_paid_feature', true)
      .eq('enabled', false),
    editor.rpc('transfer_wedding_ownership', {
      p_wedding_id: id,
      p_new_owner_id: member.user_id,
    }),
    editor.from('wedding_invites').insert({
      wedding_id: id,
      email: 'other@example.com',
      token_hash: crypto.randomUUID(),
    }),
  ]);
  for (const result of results) expect(result.error?.code).toBe('42501');
}

async function checkBeforeHydration(
  page: Page,
  url: string,
  switcher: Locator,
) {
  const scripts = Promise.withResolvers<void>();
  await page.route('**/_next/static/**/*.js*', async (route) => {
    await scripts.promise;
    await route.continue();
  });
  try {
    await page.goto(url, { waitUntil: 'commit' });
    await expect(switcher).toBeDisabled();
  } finally {
    scripts.resolve();
  }
}

test('members can open a Wedding beyond the first 1000 memberships', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const { url, key } = getSupabasePublicEnv();
  const client = createServerClient<Database>(url, key, {
    cookies: { getAll: () => page.context().cookies(), setAll: () => {} },
  });
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) throw Error('Expected signed-in user');
  const db = createSupabaseAdminClient();
  const prefix = crypto.randomUUID();
  const rows = Array.from({ length: 1001 }, (_, index) => ({
    slug: prefix + '-' + index,
    id: crypto.randomUUID(),
  }));
  try {
    await db.from('weddings').insert(rows).throwOnError();
    await db
      .from('wedding_collaborators')
      .insert(
        rows.map((row) => ({
          user_id: user.id,
          wedding_id: row.id,
          role: 'owner',
        })),
      )
      .throwOnError();
    const url = '/dashboard/weddings/' + rows[1000].id;
    const switcher = page.getByRole('button', { name: 'Wedding Switcher' });
    // Intercepting requests disables Next's dev cache and instant validation.
    if (process.env.PLAYWRIGHT_MODE === 'dev') {
      await page.goto(url);
    } else {
      await checkBeforeHydration(page, url, switcher);
    }
    await expect(switcher).toContainText(rows[1000].slug);
    await expect(switcher).toBeEnabled();
    await switcher.click();
    await expect(switcher).toHaveAttribute('aria-expanded', 'true');
    await expect(
      page.locator(
        'aside [aria-label="Wedding choices"] a[href^="/dashboard/weddings/"]',
      ),
    ).toHaveCount(1001);
  } finally {
    await db
      .from('weddings')
      .delete()
      .like('slug', prefix + '-%')
      .throwOnError();
  }
});

test('setup preselects a public remix beyond the most popular designs', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const db = createSupabaseAdminClient();
  const prefix = crypto.randomUUID();
  const designs = Array.from({ length: 1001 }, (_, i) => ({
    id: crypto.randomUUID(),
    name: prefix + '-' + i,
    kind: 'studio',
    remix_count: 1000 - i,
  }));
  const versions = designs.map((d) => ({
    id: crypto.randomUUID(),
    design_id: d.id,
    source: 'studio_seed',
    version_number: 1,
    tokens_json: {},
    sanitized_css: '',
    sanitizer_version: 'test',
  }));
  try {
    await db.from('designs').insert(designs).throwOnError();
    await db.from('design_versions').insert(versions).throwOnError();
    await db
      .from('designs')
      .upsert(
        designs.map((d, i) => ({
          ...d,
          studio_published: true,
          current_version_id: versions[i].id,
        })),
      )
      .throwOnError();
    const target = designs[1000].id;
    await page.goto('/onboarding?remix=' + target);
    await expect(page.locator('input[name="design"]:checked')).toHaveValue(
      target,
    );
  } finally {
    await db
      .from('designs')
      .delete()
      .like('name', prefix + '-%')
      .throwOnError();
  }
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
