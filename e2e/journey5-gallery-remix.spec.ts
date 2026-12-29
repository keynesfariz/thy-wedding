import { expect, type Page } from '@playwright/test';
import { starterCss } from '../lib/designs/starter';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { seedJourney2Wedding, seedUserSession } from './journey2-fixture';
import { JOURNEY5_SECRETS, seedJourney5Fixtures } from './journey5-fixture';
import { test } from './runtime';
import { authenticate } from './setup';

const db = createSupabaseAdminClient();
const SECRET_VALUES = Object.values(JOURNEY5_SECRETS);

test.describe.configure({ mode: 'serial' });

function assertNoSecretLeak(text: string, contextLabel: string) {
  for (const secret of SECRET_VALUES) {
    expect(text, `Leaked "${secret}" in ${contextLabel}`).not.toContain(secret);
  }
}

async function assertNoHorizontalOverflow(page: Page) {
  const fits = await page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth + 1,
  );
  expect(fits).toBe(true);
}

test('Journey 5.1: Marketing Landing Page (/) & live IDR Pricing Calculator handoff into onboarding Step 3', async ({
  page,
  request,
}) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', {
      level: 1,
      name: /Editorial digital wedding invitations/i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Start Designing Free' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Browse Shared Gallery' }).first(),
  ).toHaveAttribute('href', '/gallery');
  await expect(
    page.getByRole('heading', { name: /Pay Only for the Features You Use/i }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: /Featured Designs Ready to Preview & Remix/i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Common Questions/i }),
  ).toBeVisible();

  const featuredCardLink = page
    .locator('#featured-gallery a[href^="/gallery/"]')
    .first();
  await expect(featuredCardLink).toBeVisible();
  await expect(featuredCardLink).toHaveAttribute(
    'href',
    /^\/gallery\/[a-f0-9-]{36}$/,
  );

  const total = page.getByTestId('calculator-total');
  await expect(total).toHaveText(/^Rp\s+99\.000$/);

  const smartRsvp = page.getByRole('checkbox', { name: /Smart RSVP/ });
  const photoGallery = page.getByRole('checkbox', { name: /Photo Gallery/ });
  await expect(async () => {
    await smartRsvp.check();
    await expect(smartRsvp).toBeChecked({ timeout: 1000 });
  }).toPass({ timeout: 10000 });
  await photoGallery.check();
  await expect(total).toHaveText(/^Rp\s+217\.000$/);

  await page.getByRole('link', { name: /Start with these Features/ }).click();
  await expect(page).toHaveURL(/\/login\?/);
  const loginUrl = new URL(page.url());
  expect(loginUrl.searchParams.get('next')).toBe(
    '/onboarding?features=smart_rsvp,photo_gallery',
  );

  const email = `j5-calc-${crypto.randomUUID()}@example.com`;
  try {
    await authenticate(page, email, request);
    await expect(page).toHaveURL(
      /\/onboarding\?features=smart_rsvp(?:%2C|,)photo_gallery/,
    );

    await page.getByRole('textbox', { name: 'Full name' }).nth(0).fill('Dina');
    await page.getByRole('textbox', { name: 'Full name' }).nth(1).fill('Fajar');
    await page.getByRole('button', { name: 'Continue' }).click();

    await page
      .getByLabel('Date and time')
      .filter({ visible: true })
      .fill('2031-08-17T10:00');
    await page.getByRole('textbox', { name: 'Venue name' }).fill('Pendopo');
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(
      page.getByRole('checkbox', { name: /Smart RSVP/ }),
    ).toBeChecked();
    await expect(
      page.getByRole('checkbox', { name: /Photo Gallery/ }),
    ).toBeChecked();
    await expect(
      page.locator('strong[aria-live="polite"]').filter({ visible: true }),
    ).toHaveText(/^Estimated total Rp\s+217\.000$/);
  } finally {
    const { data } = await db.auth.admin.listUsers();
    const created = data.users.find((u) => u.email === email);
    if (created) await db.auth.admin.deleteUser(created.id);
  }
});

test('Journey 5.2: Shared Gallery (/gallery) filters, pagination, lazy sandbox iframes & zero-PII 5-page anonymized preview', async ({
  browser,
  page,
  baseURL,
}) => {
  const owner = await seedUserSession(browser, baseURL!, {
    prefix: 'j5-owner-browse',
    displayName: 'Atelier Zara Studio',
  });
  const fixture = await seedJourney5Fixtures({
    ownerId: owner.userId,
    extraStudioCount: 5,
    openRemixCount: 3,
  });

  try {
    await owner.page.goto(
      `/dashboard/weddings/${fixture.openDesign.weddingId}/designs`,
    );
    await owner.page
      .getByRole('button', { name: /More actions/ })
      .first()
      .click();
    await owner.page.getByRole('menuitem', { name: 'Rename' }).click();
    await owner.page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(owner.page.getByRole('dialog')).toHaveCount(0);

    const pagination = page.getByRole('navigation', {
      name: 'Gallery pagination',
    });
    await expect(async () => {
      await page.goto('/gallery');
      await expect(pagination).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 15000 });
    await expect(
      page.getByRole('heading', { name: 'Explore Wedding Designs' }),
    ).toBeVisible();
    assertNoSecretLeak(await page.content(), '/gallery');

    await expect(pagination).toContainText(/Page 1 of \d+/);
    await expect(page.locator('iframe[sandbox=""]').first()).toBeAttached();

    await pagination.getByRole('link', { name: 'Next' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(pagination).toContainText(/Page 2 of \d+/);

    await page.getByRole('link', { name: 'Community Designs' }).click();
    await expect(page).toHaveURL(/kind=community/);
    const openCard = page.locator('[data-slot="card"]', {
      hasText: fixture.openDesign.designName,
    });
    await expect(openCard).toBeVisible();
    await expect(openCard).toContainText('Atelier Zara Studio');
    await expect(openCard).toContainText('3 remixes');
    await expect(
      page.getByText(fixture.exclusiveDesign.designName),
    ).toHaveCount(0);

    await page.getByRole('link', { name: 'Studio Designs' }).click();
    await expect(page).toHaveURL(/kind=studio/);
    await page.getByLabel('Filter by price').selectOption('paid');
    await expect(page).toHaveURL(/price=paid/);
    const paidCard = page.locator('[data-slot="card"]', {
      hasText: fixture.paidStudioDesignName,
    });
    await expect(paidCard).toBeVisible();
    await expect(paidCard).toContainText(/Rp\s+79\.000/);

    await page.getByLabel('Sort designs').selectOption('newest');
    await expect(page).toHaveURL(/sort=newest/);

    await page.goto(`/gallery/${fixture.openDesign.designId}`);
    await expect(
      page.getByRole('heading', { name: fixture.openDesign.designName }),
    ).toBeVisible();
    await expect(page.getByText('By Atelier Zara Studio')).toBeVisible();
    await expect(page.getByText('3 remixes')).toBeVisible();
    await expect(
      page.getByText('Anonymized Jane & John Doe preview'),
    ).toBeVisible();
    assertNoSecretLeak(await page.content(), '/gallery/[openDesignId]');

    const previewPages = [
      { label: 'Home', key: 'home', expected: /Jane/i },
      { label: 'Events', key: 'events', expected: /Ceremony|Reception/i },
      { label: 'RSVP', key: 'rsvp', expected: /RSVP|Confirm/i },
      { label: 'Gifts', key: 'gifts', expected: /Gift|Registry|Bank/i },
      { label: 'FAQ', key: 'faq', expected: /FAQ|Questions/i },
    ] as const;

    for (const item of previewPages) {
      await page.getByRole('button', { name: item.label, exact: true }).click();
      const frame = page.frameLocator('iframe[title*="preview"]');
      await expect(frame.locator('.tw-invitation-root')).toBeVisible();
      await expect(frame.locator('body')).toContainText(item.expected);

      const rawPreview = await page.request.get(
        `/preview/gallery/${fixture.openDesign.designId}?page=${item.key}`,
      );
      expect(rawPreview.status()).toBe(200);
      assertNoSecretLeak(
        await rawPreview.text(),
        `/preview/gallery/[openDesignId]?page=${item.key}`,
      );
    }

    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Mobile', exact: true }).click();
    await expect(
      page.locator('[data-slot="preview-viewport"]'),
    ).toHaveAttribute('data-mobile', 'true');
    await assertNoHorizontalOverflow(page);
  } finally {
    await fixture.cleanup();
    await owner.cleanup();
  }
});

test('Journey 5.3: Exclusive visibility, direct anonymized preview, Showcase toggle & Owner-only Editor gating', async ({
  browser,
  page,
  baseURL,
}) => {
  const owner = await seedUserSession(browser, baseURL!, {
    prefix: 'j5-owner-excl',
    displayName: 'Exclusive Owner',
  });
  const editor = await seedUserSession(browser, baseURL!, {
    prefix: 'j5-editor-excl',
    displayName: 'Exclusive Editor',
  });
  const fixture = await seedJourney5Fixtures({
    ownerId: owner.userId,
    editorId: editor.userId,
  });

  try {
    await page.goto('/gallery?kind=community');
    await expect(
      page.getByText(fixture.exclusiveDesign.designName),
    ).toHaveCount(0);

    await page.goto(`/gallery/${fixture.exclusiveDesign.designId}`);
    await expect(
      page.getByRole('heading', { name: fixture.exclusiveDesign.designName }),
    ).toBeVisible();
    await expect(page.getByText('Exclusive', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Remix This Design/ }),
    ).toBeDisabled();
    await expect(
      page.getByText('Exclusive design — inspiration preview only'),
    ).toBeVisible();

    await editor.page.goto(
      `/dashboard/weddings/${fixture.exclusiveDesign.weddingId}/designs`,
    );
    const editorCard = editor.page.locator('[data-slot="card"]', {
      hasText: fixture.exclusiveDesign.designName,
    });
    await editorCard.getByRole('button', { name: /More actions/ }).click();
    await editor.page
      .getByRole('menuitem', { name: 'Gallery settings' })
      .click();
    const editorSheet = editor.page.getByRole('dialog', {
      name: 'Gallery settings',
    });
    await expect(editorSheet.getByText('Owner only')).toBeVisible();
    await expect(
      editorSheet.getByRole('button', { name: 'Open', exact: true }),
    ).toBeDisabled();
    await expect(
      editorSheet.getByRole('button', { name: 'Exclusive', exact: true }),
    ).toBeDisabled();
    await expect(
      editorSheet.getByRole('switch', { name: /Showcase in Shared Gallery/ }),
    ).toBeDisabled();

    await owner.page.goto(
      `/dashboard/weddings/${fixture.exclusiveDesign.weddingId}/designs`,
    );
    const ownerCard = owner.page.locator('[data-slot="card"]', {
      hasText: fixture.exclusiveDesign.designName,
    });
    await ownerCard.getByRole('button', { name: /More actions/ }).click();
    await owner.page
      .getByRole('menuitem', { name: 'Gallery settings' })
      .click();
    const ownerSheet = owner.page.getByRole('dialog', {
      name: 'Gallery settings',
    });
    const showcaseSwitch = ownerSheet.getByRole('switch', {
      name: /Showcase in Shared Gallery/,
    });
    await expect(showcaseSwitch).toBeEnabled();
    await showcaseSwitch.click();
    await expect(showcaseSwitch).toBeChecked();

    const showcasedCard = page.locator('[data-slot="card"]', {
      hasText: fixture.exclusiveDesign.designName,
    });
    await expect(async () => {
      await page.goto('/gallery?kind=community');
      await expect(showcasedCard).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 15000 });
    await expect(showcasedCard).toContainText('Inspiration');

    await page.goto(`/gallery/${fixture.exclusiveDesign.designId}`);
    await expect(
      page.getByRole('button', { name: /Remix This Design/ }),
    ).toBeDisabled();
  } finally {
    await fixture.cleanup();
    await editor.cleanup();
    await owner.cleanup();
  }
});

test('Journey 5.4: Auth-preserving Remix into AI Design Canvas & one-time non-self +1 AI Credit + remix_count reward', async ({
  browser,
  page,
  request,
  baseURL,
}) => {
  const owner = await seedUserSession(browser, baseURL!, {
    prefix: 'j5-owner-remix',
    displayName: 'Original Creator',
  });
  const remixerEmail = `j5-remixer-${crypto.randomUUID()}@example.com`;
  const { data: remixerCreated, error: remixerCreateError } =
    await db.auth.admin.createUser({
      email: remixerEmail,
      email_confirm: true,
    });
  if (remixerCreateError || !remixerCreated.user) {
    throw remixerCreateError ?? new Error('Failed to create remixer user');
  }
  const remixerUserId = remixerCreated.user.id;
  await db
    .from('profiles')
    .update({
      display_name: 'Remixing Couple',
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq('id', remixerUserId)
    .throwOnError();

  const fixture = await seedJourney5Fixtures({
    ownerId: owner.userId,
    openRemixCount: 0,
  });
  const remixerWedding = await seedJourney2Wedding(remixerUserId, {
    prefix: 'j5-target',
    published: false,
  });
  const selfWedding = await seedJourney2Wedding(owner.userId, {
    prefix: 'j5-self',
    published: false,
  });

  try {
    await page.goto(`/gallery/${fixture.openDesign.designId}`);
    await page.getByRole('link', { name: /Remix This Design/ }).click();
    await expect(page).toHaveURL(/\/login\?/);
    const loginUrl = new URL(page.url());
    expect(loginUrl.searchParams.get('next')).toBe(
      `/gallery/${fixture.openDesign.designId}?remix=1`,
    );

    await authenticate(page, remixerEmail, request);
    await expect(page).toHaveURL(
      new RegExp(`/gallery/${fixture.openDesign.designId}\\?remix=1$`),
    );

    const dialog = page.getByRole('dialog', { name: 'Choose Target Wedding' });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole('link', { name: /New Wedding with this Design/ }),
    ).toHaveAttribute(
      'href',
      `/dashboard/new?remix=${fixture.openDesign.designId}`,
    );

    await dialog
      .getByRole('button', { name: new RegExp(`/${remixerWedding.slug}`) })
      .click();
    await expect(page).toHaveURL(
      new RegExp(
        `/dashboard/weddings/${remixerWedding.weddingId}/designs/[a-f0-9-]{36}$`,
      ),
    );
    const newDesignId = page.url().split('/').at(-1)!;

    const { data: remixedDesign } = await db
      .from('designs')
      .select('id, parent_design_id, root_design_id, current_version_id')
      .eq('id', newDesignId)
      .single()
      .throwOnError();
    expect(remixedDesign.parent_design_id).toBe(fixture.openDesign.designId);
    expect(remixedDesign.root_design_id).toBe(fixture.openDesign.designId);

    const { data: remixedVersion } = await db
      .from('design_versions')
      .select('version_number, source, prompt_summary, raw_css')
      .eq('id', remixedDesign.current_version_id!)
      .single()
      .throwOnError();
    expect(remixedVersion.version_number).toBe(1);
    expect(remixedVersion.source).toBe('remix');
    expect(remixedVersion.prompt_summary).toBeNull();
    expect(remixedVersion.raw_css).toBeNull();

    const { data: remixerWeddingBefore } = await db
      .from('weddings')
      .select('starter_credits_remaining')
      .eq('id', remixerWedding.weddingId)
      .single()
      .throwOnError();
    expect(remixerWeddingBefore.starter_credits_remaining).toBe(5);

    const { data: ownerBefore } = await db
      .from('profiles')
      .select('wallet_credits_balance')
      .eq('id', owner.userId)
      .single()
      .throwOnError();
    expect(ownerBefore.wallet_credits_balance).toBe(0);

    await db
      .from('weddings')
      .update({
        is_paid: true,
        status: 'published',
        published_at: new Date().toISOString(),
        published_design_version_id: remixedDesign.current_version_id!,
      })
      .eq('id', remixerWedding.weddingId)
      .throwOnError();

    const { data: ownerAfter } = await db
      .from('profiles')
      .select('wallet_credits_balance')
      .eq('id', owner.userId)
      .single()
      .throwOnError();
    expect(ownerAfter.wallet_credits_balance).toBe(1);

    const { data: parentAfter } = await db
      .from('designs')
      .select('remix_count')
      .eq('id', fixture.openDesign.designId)
      .single()
      .throwOnError();
    expect(parentAfter.remix_count).toBe(1);

    const { data: rewardRows } = await db
      .from('ai_credit_transactions')
      .select('id, delta, reason')
      .eq('source_design_id', fixture.openDesign.designId)
      .eq('remixing_wedding_id', remixerWedding.weddingId)
      .eq('reason', 'remix_reward')
      .throwOnError();
    expect(rewardRows).toHaveLength(1);
    expect(rewardRows[0].delta).toBe(1);

    await db
      .from('weddings')
      .update({ status: 'draft' })
      .eq('id', remixerWedding.weddingId)
      .throwOnError();
    await db
      .from('weddings')
      .update({ status: 'published' })
      .eq('id', remixerWedding.weddingId)
      .throwOnError();

    const { data: ownerAfterRepublish } = await db
      .from('profiles')
      .select('wallet_credits_balance')
      .eq('id', owner.userId)
      .single()
      .throwOnError();
    expect(ownerAfterRepublish.wallet_credits_balance).toBe(1);

    const { data: selfRemixResult, error: selfRemixError } = await db.rpc(
      'create_remix_design',
      {
        p_source_design_id: fixture.openDesign.designId,
        p_target_wedding_id: selfWedding.weddingId,
        p_actor_user_id: owner.userId,
      },
    );
    expect(selfRemixError).toBeNull();
    const selfVersionId = selfRemixResult![0].design_version_id;
    await db
      .from('weddings')
      .update({
        is_paid: true,
        status: 'published',
        published_at: new Date().toISOString(),
        published_design_version_id: selfVersionId,
      })
      .eq('id', selfWedding.weddingId)
      .throwOnError();

    const { data: ownerAfterSelf } = await db
      .from('profiles')
      .select('wallet_credits_balance')
      .eq('id', owner.userId)
      .single()
      .throwOnError();
    expect(ownerAfterSelf.wallet_credits_balance).toBe(1);

    const { data: parentAfterSelf } = await db
      .from('designs')
      .select('remix_count')
      .eq('id', fixture.openDesign.designId)
      .single()
      .throwOnError();
    expect(parentAfterSelf.remix_count).toBe(1);
  } finally {
    await selfWedding.cleanup();
    await remixerWedding.cleanup();
    await fixture.cleanup();
    await db.auth.admin.deleteUser(remixerUserId);
    await owner.cleanup();
  }
});

test('Journey 5.5: Studio Update Gallery isolation and existing Remix snapshot stability', async ({
  browser,
  page,
  baseURL,
}) => {
  const admin = await seedUserSession(browser, baseURL!, {
    prefix: 'j5-studio-admin',
    displayName: 'Studio Admin',
    isSaasAdmin: true,
  });
  const remixer = await seedUserSession(browser, baseURL!, {
    prefix: 'j5-studio-remixer',
    displayName: 'Studio Remixer',
  });

  const remixerWedding = await seedJourney2Wedding(remixer.userId, {
    prefix: 'j5-studio-remix',
    published: false,
  });

  const designName = `Studio Isolation ${crypto.randomUUID().slice(0, 8)}`;
  const { data: design } = await db
    .from('designs')
    .insert({
      wedding_id: null,
      creator_id: admin.userId,
      kind: 'studio',
      name: designName,
      tier: 'open',
      studio_published: false,
      studio_price_idr: 0,
    })
    .select('id')
    .single()
    .throwOnError();

  const { data: v1 } = await db
    .from('design_versions')
    .insert({
      design_id: design.id,
      version_number: 1,
      source: 'starter',
      summary: 'Initial Studio v1',
      raw_css: starterCss,
      sanitized_css: `.tw-invitation-root { --tw-bg: #faf7f1; --tw-accent: #3b5249; }\n${starterCss}`,
      tokens_json: { '--tw-bg': '#faf7f1', '--tw-accent': '#3b5249' },
      google_fonts_json: ['Cormorant Garamond', 'Plus Jakarta Sans'],
      theme_config_json: {
        hero: 'split',
        header: 'centered',
        cards: 'elevated',
        nav: 'bar',
        motif: 'none',
        motion: 'none',
      },
      sanitizer_version: 'v1',
    })
    .select('id')
    .single()
    .throwOnError();

  await db
    .from('designs')
    .update({
      current_version_id: v1.id,
      studio_published: true,
      studio_published_version_id: v1.id,
    })
    .eq('id', design.id)
    .throwOnError();

  try {
    // 1. Remixer remixes the published Studio v1 snapshot.
    const { data: remixResult, error: remixError } = await db.rpc(
      'create_remix_design',
      {
        p_source_design_id: design.id,
        p_target_wedding_id: remixerWedding.weddingId,
        p_actor_user_id: remixer.userId,
      },
    );
    expect(remixError).toBeNull();
    const remixVersionId = remixResult![0].design_version_id;

    // 2. Admin edits working copy in Studio Canvas and saves v2 without updating Gallery.
    await admin.page.goto(`/admin/studio-designs/${design.id}`);
    await expect(
      admin.page.getByRole('button', { name: 'History · v1 · starter' }),
    ).toBeVisible();
    await admin.page
      .getByRole('button', { name: 'Layout', exact: true })
      .click();
    await admin.page
      .getByRole('radiogroup', { name: 'Hero' })
      .getByRole('radio', { name: 'Full Bleed' })
      .click();
    await admin.page
      .getByRole('button', { name: 'Save version', exact: true })
      .click();
    await expect(
      admin.page.getByRole('button', { name: 'History · v2 · manual' }),
    ).toBeVisible();

    // 3. Shared Gallery preview must still serve v1 (hero="split"), NOT working v2.
    const beforeGallery = await page.request.get(
      `/preview/gallery/${design.id}?page=home`,
    );
    expect(beforeGallery.status()).toBe(200);
    const beforeHtml = await beforeGallery.text();
    expect(beforeHtml).toContain('data-tw-hero="split"');
    expect(beforeHtml).not.toContain('data-tw-hero="full-bleed"');

    // 4. Explicit Update Gallery publishes v2 to Shared Gallery.
    await admin.page
      .getByRole('button', { name: 'Update Gallery to v2' })
      .click();
    await expect(
      admin.page
        .getByRole('region', { name: 'Notifications' })
        .getByText('Updated Shared Gallery to v2'),
    ).toBeVisible();

    await expect(async () => {
      const afterGallery = await page.request.get(
        `/preview/gallery/${design.id}?page=home`,
      );
      expect(afterGallery.status()).toBe(200);
      expect(await afterGallery.text()).toContain('data-tw-hero="full-bleed"');
    }).toPass({ timeout: 10000 });

    // 5. Existing Remix snapshot remains untouched at v1 (hero="split").
    const { data: remixVersion } = await db
      .from('design_versions')
      .select('theme_config_json')
      .eq('id', remixVersionId)
      .single()
      .throwOnError();
    expect(remixVersion.theme_config_json).toMatchObject({ hero: 'split' });
  } finally {
    await remixerWedding.cleanup();
    await db.from('designs').delete().eq('id', design.id);
    await remixer.cleanup();
    await admin.cleanup();
  }
});
