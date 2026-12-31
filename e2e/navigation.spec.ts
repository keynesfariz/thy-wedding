import { expect } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { test } from './runtime';
import { seedSession, createWedding } from './setup';

test('repeated sidebar activation opens Hero & Branding without interrupting the editor', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const hero = page.getByRole('link', { name: 'Hero & Branding' });
  await hero.dblclick({ delay: 45 });
  await expect(hero).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByRole('button', { name: 'Save Cover & quote' }),
  ).toBeEnabled();
  await page
    .getByRole('link', { name: 'Overview', exact: true })
    .press('Enter');
  await expect(hero).not.toHaveAttribute('aria-current', 'page');
  await hero.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Save Cover & quote' }),
  ).toBeEnabled();
});

test('browser history keeps the selected wedding and editor in sync', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();
  const current = page
    .getByRole('navigation', { name: 'Wedding' })
    .locator('[aria-current="page"]');
  const hero = page.getByRole('link', { name: 'Hero & Branding' });
  await hero.click();
  await expect(
    page.getByRole('button', { name: 'Save Cover & quote' }),
  ).toBeEnabled();
  await page
    .getByRole('link', { name: 'Settings & Collaborators' })
    .press('Enter');
  await expect(
    page.getByRole('textbox', { name: 'Wedding URL' }),
  ).toBeEditable();
  await page.goBack();
  await expect(page).toHaveURL(wedding + '/hero');
  await expect(current).toHaveText('Hero & Branding');
  await expect(
    page.getByRole('button', { name: 'Save Cover & quote' }),
  ).toBeEnabled();
  await page.goForward();
  await expect(page).toHaveURL(wedding + '/settings');
  await expect(current).toHaveText('Settings & Collaborators');
  await expect(
    page.getByRole('textbox', { name: 'Wedding URL' }),
  ).toBeEditable();
});

test('redirects legacy /content to /hero, supports nested navigation, and preserves breadcrumbs', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();
  await page.goto(wedding + '/content');
  await expect(page).toHaveURL(wedding + '/hero');
  await expect(
    page.getByRole('heading', { name: 'Hero & Branding', level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Breadcrumb' }),
  ).toContainText('Hero & Branding');

  const coupleGroup = page.getByRole('button', { name: 'Couple & People' });
  await coupleGroup.click();
  await page.getByRole('link', { name: 'Couple', exact: true }).click();
  await expect(page).toHaveURL(wedding + '/partners');
  await expect(
    page.getByRole('navigation', { name: 'Breadcrumb' }),
  ).toContainText('Couple & People');
  await expect(
    page.getByRole('navigation', { name: 'Breadcrumb' }),
  ).toContainText('Couple');
  await page.reload();
  await expect(coupleGroup).toHaveAttribute('aria-expanded', 'true');
  await expect(
    page.getByRole('link', { name: 'Couple', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
});

test('persists collapsed desktop rail, supports Ctrl+B, rail flyouts, resource links, and lightweight Account/New headers', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();

  // Overview omits duplicate AI Credits and Storage metric cards; sidebar footer owns them.
  const main = page.getByRole('main');
  await expect(main.getByText('AI Credits')).toBeHidden();
  await expect(main.getByText('Storage')).toBeHidden();

  const aside = page.getByRole('complementary');
  await expect(aside).toHaveAttribute('data-sidebar-state', 'expanded');
  await expect(
    aside.getByRole('link', { name: /AI Credits/i }),
  ).toHaveAttribute('href', '/dashboard/account');
  await expect(aside.getByRole('link', { name: /Storage/i })).toHaveAttribute(
    'href',
    new RegExp('/media$'),
  );

  // Sole WeddingStatusBadge lives in the sticky header beside Preview Draft, not in the sidebar.
  await expect(aside.getByText(/^draft$/i)).toBeHidden();
  const header = page.getByRole('banner');
  await expect(
    header.getByRole('link', { name: 'Preview Draft' }),
  ).toBeVisible();

  // Collapse via toggle button and verify persistence across reload.
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(aside).toHaveAttribute('data-sidebar-state', 'collapsed');
  await page.reload();
  await expect(aside).toHaveAttribute('data-sidebar-state', 'collapsed');

  // Open nested group popover flyout in 56px rail mode and navigate.
  await aside.getByRole('button', { name: 'Couple & People' }).click();
  const flyout = page.getByRole('dialog', { name: 'Couple & People' });
  await expect(flyout).toBeVisible();
  await flyout.getByRole('link', { name: 'Couple', exact: true }).click();
  await expect(page).toHaveURL(wedding + '/partners');
  await expect(flyout).toBeHidden();

  // Expand back via Ctrl+B keyboard shortcut and verify persistence.
  await page.keyboard.press('Control+b');
  await expect(aside).toHaveAttribute('data-sidebar-state', 'expanded');
  await page.reload();
  await expect(aside).toHaveAttribute('data-sidebar-state', 'expanded');

  // Lightweight sticky top bar without Wedding sidebar on /dashboard/account and /dashboard/new.
  await page.goto('/dashboard/account');
  const account = page.getByRole('tablist', { name: 'Account & AI Wallet' });
  await expect(account).toHaveAttribute('data-variant', 'line');
  const wallet = account.getByRole('tab', {
    name: 'Wallet Credits',
    selected: true,
  });
  await expect(wallet).toBeVisible();
  await wallet.focus();
  for (const name of ['Top-Up Packs', 'Order History', 'Profile']) {
    await page.keyboard.press('ArrowRight');
    await expect(
      account.getByRole('tab', { name, selected: true }),
    ).toBeFocused();
    await expect(page.getByRole('tabpanel', { name })).toBeVisible();
    await expect(page.getByText('0 AI Credits', { exact: true })).toBeVisible();
  }
  await expect(
    page.getByRole('textbox', { name: 'Your Name' }),
  ).toHaveAccessibleDescription(
    'Shown to collaborators and as your creator credit in the Shared Gallery',
  );
  await page.keyboard.press('Home');
  await expect(wallet).toBeFocused();
  await expect(page.getByRole('complementary')).toHaveCount(0);
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Sign out' }),
  ).toBeVisible();

  await page.goto('/dashboard/new');
  await expect(page.getByRole('complementary')).toHaveCount(0);
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Sign out' }),
  ).toBeVisible();
});

test('leaving an editor closes its picker when browser history restores it', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.getByRole('link', { name: 'Hero & Branding' }).click();
  const picker = page.getByRole('button', {
    name: 'Choose or upload hero photo',
  });
  await picker.click();
  const dialog = page.getByRole('dialog', { name: 'Select hero photo' });
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(page).not.toHaveURL(/\/hero$/);
  await page.goForward();
  await expect(picker).toBeVisible();
  await expect(dialog).toBeHidden();
});

test('saving settings preserves an unsaved quote and social preview', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const navigate = (name: string) => page.getByRole('link', { name }).click();
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await navigate('Hero & Branding');
  const quote = page.getByLabel('Quote', { exact: true });
  await quote.fill('Still writing');
  await uploadPreview(page, 'social preview');
  await navigate('Settings & Collaborators');
  await button('Save settings').click();
  await expect(page.getByText('settings saved')).toBeVisible();
  await navigate('Hero & Branding');
  await expect(quote).toBeVisible();
  await expect(quote).toHaveValue('Still writing');
  await expect(button('Remove social preview')).toBeVisible();
  await saveBeforeReload(page, 'Save Cover & quote');
  await expect(page.getByText('Cover & quote saved')).toBeVisible();
  await page.reload();
  await expect(quote).toHaveValue('Still writing');
  await expect(
    page.getByRole('link', { name: 'social preview' }),
  ).toBeVisible();
});

async function uploadPreview(
  page: import('@playwright/test').Page,
  label: string,
) {
  await page
    .getByRole('button', { name: 'Choose or upload ' + label, exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Select ' + label });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('tab', { name: 'Upload' }).click();
  const { default: sharp } = await import('sharp');
  const buffer = await sharp({
    create: { width: 12, height: 12, channels: 3, background: 'blue' },
  })
    .png()
    .toBuffer();
  await dialog
    .locator('input[type="file"]')
    .setInputFiles({ name: 'preview.png', mimeType: 'image/png', buffer });
  const useButton = dialog.getByRole('button', { name: 'Use image' });
  await expect(useButton).toBeEnabled();
  await useButton.click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Remove ' + label, exact: true }),
  ).toBeVisible();
}
test('saving a guest limit keeps the social preview just saved in Content', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const settings = page.getByRole('link', { name: 'Settings & Collaborators' });
  await settings.click();
  const limit = page.getByLabel('Maximum guests per invitation');
  await limit.fill('9');
  await page.getByRole('link', { name: 'Hero & Branding' }).click();
  await uploadPreview(page, 'social preview');
  await page.getByRole('button', { name: 'Save Cover & quote' }).click();
  await expect(page.getByText('Cover & quote saved')).toBeVisible();
  await settings.click();
  await expect(limit).toBeVisible();
  await expect(limit).toHaveValue('9');
  await expect(page.getByRole('link', { name: 'sharing image' })).toHaveCount(
    0,
  );
  await saveBeforeReload(page, 'Save settings');
  await expect(page.getByText('settings saved')).toBeVisible();
  await page.reload();
  await expect(limit).toHaveValue('9');
  await page.getByRole('link', { name: 'Hero & Branding' }).click();
  await expect(page.getByRole('link', { name: 'social preview' })).toBeVisible({
    timeout: 2000,
  });
});

// Reloading before the action stream ends cancels the POST in WebKit.
async function saveBeforeReload(
  page: import('@playwright/test').Page,
  label: string,
) {
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      r.request().headers()['next-action'] !== undefined,
  );
  await page.getByRole('button', { name: label, exact: true }).click();
  await (await response).finished();
}

test('shows header live link vs Preview Draft, sidebar status cues and tooltips in expanded and collapsed modes, and canonical labels', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const weddingUrl = page.url();
  const weddingId = weddingUrl.split('/').at(-1)!;
  const db = createSupabaseAdminClient();

  const { data: wedding } = await db
    .from('weddings')
    .select('slug')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  // Unpublished draft wedding shows Preview Draft pointing to canvas preview
  const header = page.getByRole('banner');
  const previewDraft = header.getByRole('link', { name: 'Preview Draft' });
  await expect(previewDraft).toHaveAttribute(
    'href',
    `/preview/canvas?weddingId=${weddingId}&mode=full`,
  );
  await expect(previewDraft).toHaveAttribute('target', '_blank');

  // Configure mixed free disabled, paid disabled+unpaid, and paid enabled+unpaid feature states
  await Promise.all([
    db
      .from('wedding_features')
      .update({ enabled: false })
      .eq('wedding_id', weddingId)
      .in('feature_key', ['occasions', 'couple_intro', 'faq', 'love_story'])
      .throwOnError(),
    db
      .from('wedding_features')
      .update({ enabled: true, billing_status: 'unpaid' })
      .eq('wedding_id', weddingId)
      .eq('feature_key', 'wishes')
      .throwOnError(),
    db
      .from('weddings')
      .update({ status: 'published', is_paid: true })
      .eq('id', weddingId)
      .throwOnError(),
  ]);

  await page.reload();

  // Published wedding shows direct /wedding/${slug} link in a new tab with no copy icon
  const liveLink = header.getByRole('link', {
    name: `/wedding/${wedding.slug}`,
  });
  await expect(liveLink).toBeVisible();
  await expect(liveLink).toHaveAttribute('href', `/wedding/${wedding.slug}`);
  await expect(liveLink).toHaveAttribute('target', '_blank');
  await expect(header.getByRole('link', { name: /Preview/i })).toHaveCount(0);
  await expect(header.getByRole('button', { name: /Copy/i })).toHaveCount(0);

  // Expanded sidebar: EyeOff for disabled free & disabled unpaid paid features; red dot only for enabled unpaid paid
  const aside = page.getByRole('complementary');
  const eventsLink = aside.getByRole('link', { name: 'Events' });
  await expect(eventsLink).toHaveAttribute('data-feature-state', 'disabled');
  await expect(
    eventsLink.locator('[data-feature-cue="disabled"]'),
  ).toBeVisible();
  await expect(eventsLink.locator('[data-feature-cue="unpaid"]')).toHaveCount(
    0,
  );
  await eventsLink.hover();
  await expect(
    page
      .getByRole('tooltip')
      .filter({ hasText: 'Disabled — open to turn on or review draft' })
      .first(),
  ).toBeVisible();

  await aside.getByRole('button', { name: 'Couple & People' }).click();
  for (const label of ['Couple', 'Love Story']) {
    const link = aside.getByRole('link', { name: label, exact: true });
    await expect(link).toHaveAttribute('data-feature-state', 'disabled');
    await expect(link.locator('[data-feature-cue="disabled"]')).toBeVisible();
    await expect(link.locator('[data-feature-cue="unpaid"]')).toHaveCount(0);
  }

  await aside.getByRole('button', { name: 'Cash Fund & FAQ' }).click();
  const faqLink = aside.getByRole('link', { name: 'FAQ', exact: true });
  await expect(faqLink).toHaveAttribute('data-feature-state', 'disabled');
  await expect(faqLink.locator('[data-feature-cue="disabled"]')).toBeVisible();

  const wishesLink = aside.getByRole('link', { name: 'Wishes', exact: true });
  await expect(wishesLink).toHaveAttribute('data-feature-state', 'unpaid');
  await expect(wishesLink.locator('[data-feature-cue="unpaid"]')).toBeVisible();
  await expect(wishesLink.locator('[data-feature-cue="disabled"]')).toHaveCount(
    0,
  );
  await wishesLink.hover();
  await expect(
    page
      .getByRole('tooltip')
      .filter({ hasText: 'Unpaid draft — pay before publishing' })
      .first(),
  ).toBeVisible();

  // Collapsed rail mode: cues and tooltips work on rail icons and subgroup flyouts
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(aside).toHaveAttribute('data-sidebar-state', 'collapsed');

  const eventsRail = aside.getByRole('link', { name: 'Events' });
  await expect(
    eventsRail.locator('[data-feature-cue="disabled"]'),
  ).toBeVisible();
  await eventsRail.hover();
  await expect(
    page
      .getByRole('tooltip')
      .filter({ hasText: 'Disabled — open to turn on or review draft' })
      .first(),
  ).toBeVisible();

  const wishesRail = aside.getByRole('link', { name: 'Wishes' });
  await expect(wishesRail.locator('[data-feature-cue="unpaid"]')).toBeVisible();
  await wishesRail.hover();
  await expect(
    page
      .getByRole('tooltip')
      .filter({ hasText: 'Unpaid draft — pay before publishing' })
      .first(),
  ).toBeVisible();

  await aside.getByRole('button', { name: 'Couple & People' }).click();
  const flyout = page.getByRole('dialog', { name: 'Couple & People' });
  await expect(
    flyout
      .getByRole('link', { name: 'Love Story' })
      .locator('[data-feature-cue="disabled"]'),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  // Verify zero horizontal overflow on desktop and mobile widths with published live link
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    const hasOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);
  }
});
