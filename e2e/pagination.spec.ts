import { test } from './runtime';
import { expect, type Page, type Locator } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { seedSession, sessionClient } from './setup';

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
  const client = sessionClient(page);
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
          studio_published_version_id: versions[i].id,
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
