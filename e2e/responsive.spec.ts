import { expect, type Page } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { seedJourney2Wedding, seedUserSession } from './journey2-fixture';
import { test } from './runtime';
import { dismissNotice } from './toast';
import { seedOwnerSession, seedSlice5Wedding } from './slice5-fixture';
import { createWedding, seedSession } from './setup';

async function checkLayout(page: Page) {
  const surface = page.locator(
    '[data-slot=card]:visible,[data-slot=empty]:visible,[data-slot=preview-viewport]:visible,article:visible,ol[aria-label="Home sections"]:visible,ol[aria-label="Entourage members"]:visible,ol[aria-label="Love story milestones"]:visible,[data-slot=faq-topics]:visible,[role=tabpanel]:visible',
  );
  await expect(surface.first()).toBeVisible();
  await expect.soft
    .poll(() =>
      page
        // The SDK pairs checkbox, radio, switch and file-picker controls with hidden 1px inputs.
        .locator(
          'html,[data-slot=card]:visible, button:visible, a:visible, input:visible:not([data-slot=checkbox-input],[data-slot=radio-input],[data-slot=file-input-input],[data-slot=switch-input]), select:visible, textarea:visible, [role=dialog]:visible',
        )
        .evaluateAll((nodes) => {
          function hasOverflow(node: Element) {
            // Switch, radio and checkbox pseudo-elements deliberately enlarge the hit area.
            return (
              !node.matches(
                '[role=checkbox],[role=switch],[role=radio],input,textarea,select',
              ) &&
              getComputedStyle(node).textOverflow !== 'ellipsis' &&
              node.scrollWidth > node.clientWidth + 1
            );
          }
          return nodes
            .filter((node) => {
              if (hasOverflow(node)) return true;
              if (node.closest('[data-slot=table-container],[role=tablist]'))
                return false;
              const { left, right } = node.getBoundingClientRect();
              const card = node.closest('[role=dialog]')
                ? undefined
                : node.parentElement
                    ?.closest('[data-slot=card]')
                    ?.getBoundingClientRect();
              return (
                left < (card?.left ?? 0) - 1 ||
                right > (card?.right ?? innerWidth) + 1
              );
            })
            .map((node) => [
              node.tagName,
              node.getAttribute('data-slot'),
              node.scrollWidth,
              node.clientWidth,
            ]);
        }),
    )
    .toEqual([]);
}

test('setup, navigate and dismiss ownership transfer by keyboard', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true, checkLayout);
  await checkLayout(page);

  const db = createSupabaseAdminClient();
  const {
    data: { user },
  } = await db.auth.admin.createUser({
    email: crypto.randomUUID() + '@example.com',
    email_confirm: true,
  });
  if (!user) throw Error('Could not seed editor');
  try {
    await db
      .from('wedding_collaborators')
      .insert({
        wedding_id: page.url().split('/').at(-1)!,
        user_id: user.id,
        role: 'editor',
      })
      .throwOnError();
    await page.reload();
    const isMobile = page.viewportSize()!.width < 768;
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    if (isMobile) {
      await menu.press('Enter');
      const sheet = page.getByRole('dialog', { name: 'Navigation' });
      await expect(sheet).toBeVisible();
      await expect(
        sheet.getByRole('link', { name: /AI Credits/i }),
      ).toBeVisible();
      await expect(sheet.getByRole('link', { name: /Storage/i })).toBeVisible();
      await expect(
        sheet.getByRole('button', { name: 'Sign out' }),
      ).toBeVisible();
      const switcher = sheet.getByRole('button', { name: 'Wedding Switcher' });
      await expect(switcher).toBeEnabled();
      await switcher.press('Enter');
      await expect(
        page.getByRole('navigation', { name: 'Wedding choices' }),
      ).toBeVisible();
      await switcher.press('Space');
      await expect(switcher).toHaveAttribute('aria-expanded', 'false');
      await sheet
        .getByRole('link', { name: 'Settings & Collaborators' })
        .press('Enter');
      await expect(sheet).toBeHidden();
    } else {
      const switcher = page.getByRole('button', { name: 'Wedding Switcher' });
      await expect(switcher).toBeEnabled();
      await switcher.press('Enter');
      await expect(
        page.getByRole('navigation', { name: 'Wedding choices' }),
      ).toBeVisible();
      await checkLayout(page);
      await switcher.press('Space');
      await expect(switcher).toHaveAttribute('aria-expanded', 'false');
      await page
        .getByRole('link', { name: 'Settings & Collaborators' })
        .press('Enter');
    }
    await expect(
      page.getByRole('textbox', { name: 'Wedding URL' }),
    ).toBeEditable();
    await page.getByLabel('Maximum guests per invitation').fill('8');
    await page.getByRole('button', { name: 'Save settings' }).press('Enter');
    await expect(page.getByText('settings saved')).toBeVisible();
    await page.getByRole('tab', { name: 'Collaborators' }).press('Enter');
    const transfer = page.getByRole('button', { name: 'Transfer Ownership' });
    await expect(transfer).toBeEnabled();
    await checkLayout(page);
    await transfer.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Transfer Ownership' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await checkLayout(page);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(transfer).toBeFocused();
  } finally {
    await db.auth.admin.deleteUser(user.id);
  }
});

async function checkCouple(page: Page, url: string) {
  await page.goto(url + '/partners');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const portrait = button('Choose or upload Bride portrait');
  await expect(portrait).toHaveCSS('width', '96px');
  await checkLayout(page);
  const role = await page
    .getByLabel('Bride role')
    .filter({ visible: true })
    .boundingBox();
  const nickname = await page
    .getByLabel('Bride nickname')
    .filter({ visible: true })
    .boundingBox();
  expect(role!.x === nickname!.x).toBe(page.viewportSize()!.width < 640);
  await portrait.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Select Bride portrait' });
  await dialog.getByRole('button', { name: /gallery 1/i }).press('Enter');
  await button('Use image').press('Enter');
  await button('Swap order').press('Enter');
  const save = button('Save Couple');
  await save.press('Enter');
  await expect(page.getByText('Couple saved')).toBeVisible();
  await expect(save).toBeEnabled();
  await page.reload();
  const names = page.locator('[data-slot=card-header] h2:visible');
  await expect(names).toHaveText(['Alex', 'Sam']);
  await checkLayout(page);
  await button('Remove Bride portrait').press('Enter');
  await expect(portrait).toBeVisible();
  await button('Cancel').press('Enter');
  await expect(button('Replace Bride portrait')).toBeVisible();
}

test('media upload controls fit the dashboard', async ({ page, baseURL }) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const url = page.url();
  await page.goto(url + '/media');
  const mediaTablist = page.getByRole('tablist', {
    name: 'Media library sections',
  });
  await expect(mediaTablist).toHaveAttribute('data-variant', 'line');
  await mediaTablist.getByRole('tab', { name: /^Saved Images/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(
    mediaTablist.getByRole('tab', { name: 'Upload Media' }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: 'Upload logo' })).toBeEnabled();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Upload images' }).press('Enter');
  const { default: sharp } = await import('sharp');
  const buffer = await sharp({
    create: { width: 20, height: 10, channels: 3, background: 'pink' },
  })
    .jpeg()
    .toBuffer();
  await (
    await chooser
  ).setFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer });
  await page.getByRole('tab', { name: /^Saved Images/ }).press('Enter');
  await expect(page.getByRole('article')).toContainText('Unused');
  await checkLayout(page);
  await page.goto(url + '/hero');
  await page
    .getByRole('button', { name: 'Choose or upload hero photo' })
    .press('Enter');
  const heroDialog = page.getByRole('dialog', { name: 'Select hero photo' });
  await expect(
    heroDialog.getByRole('tablist', { name: 'Image source' }),
  ).toHaveAttribute('data-variant', 'default');
  const choice = heroDialog.getByRole('button', { name: /gallery 1/i });
  await expect(choice).toBeVisible();
  await checkLayout(page);
  await choice.press('Enter');
  await heroDialog.getByRole('button', { name: 'Use image' }).press('Enter');
  await expect(
    page.getByRole('button', { name: 'Remove hero photo' }),
  ).toBeVisible();
  await checkLayout(page);
  await checkCouple(page, url);
  await page.goto(url + '/gallery');
  await page
    .getByRole('button', { name: 'Choose or upload gallery photos' })
    .press('Enter');
  const gallery = page.getByRole('dialog', { name: 'Select gallery photos' });
  await gallery.getByRole('button', { name: /gallery 1/i }).press('Enter');
  await gallery.getByRole('button', { name: 'Use image' }).press('Enter');
  await page.getByLabel('Caption', { exact: true }).fill('First dance');
  await checkLayout(page);
  const preview = page.getByRole('button', { name: 'Open full-size preview' });
  await preview.press('Enter');
  await expect(
    page.getByRole('dialog', { name: 'Photo 1 preview' }),
  ).toBeVisible();
  await checkLayout(page);
  await page.keyboard.press('Escape');
  await expect(preview).toBeFocused();
});

test('content controls fit and reorder by keyboard', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();
  await page.goto(wedding + '/hero');
  const picker = page.getByRole('button', {
    name: 'Choose or upload hero photo',
  });
  await picker.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Select hero photo' });
  await expect(dialog).toBeVisible();
  await checkLayout(page);
  await page.keyboard.press('Escape');
  await expect(picker).toBeFocused();
  await page.getByRole('tab', { name: 'Sections & Copy' }).press('Enter');
  const edit = page.getByRole('button', { name: 'Edit Countdown' });
  await expect(edit).toBeVisible();
  await checkLayout(page);
  await edit.press('Enter');
  const copy = page.getByRole('dialog', { name: 'Edit Countdown' });
  await expect(copy.getByLabel('Display title')).toBeVisible();
  await expect(copy.getByLabel('Home navigation label')).toHaveCount(0);
  await checkLayout(page);
  await copy.getByRole('button', { name: 'Cancel' }).press('Enter');
  await expect(edit).toBeFocused();
  await page.goto(wedding + '/gifts');
  for (const [tab, name] of [
    ['Cash Fund', 'Add account'],
    ['Gift Registry', 'Add gift'],
  ] as const) {
    await page.getByRole('tab', { name: tab }).press('Enter');
    await expect(page.getByRole('tabpanel', { name: tab })).toBeVisible();
    await checkLayout(page);
    await page.getByRole('button', { name, exact: true }).press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await checkLayout(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  }
  await page.goto(wedding + '/faqs');
  const search = page.getByRole('searchbox', { name: 'Filter questions' });
  await expect(search).toBeVisible();
  const searchBox = (await search.boundingBox())!;
  for (const name of ['Undo', 'Redo']) {
    const control = page.getByRole('button', { name, exact: true });
    await expect(control).toBeVisible();
    const box = (await control.boundingBox())!;
    expect(
      Math.abs(box.y + box.height / 2 - searchBox.y - searchBox.height / 2),
    ).toBeLessThan(2);
  }
  await checkLayout(page);
  await page
    .getByRole('button', { name: 'Display & page settings', exact: true })
    .press('Enter');
  const displayDrawer = page.getByRole('dialog', {
    name: 'Display & page settings',
  });
  await expect(displayDrawer).toBeVisible();
  await checkLayout(page);
  await page.keyboard.press('Escape');
  await expect(displayDrawer).toBeHidden();
  await page
    .getByRole('button', { name: 'Add question', exact: true })
    .press('Enter');
  await expect(page.getByLabel('Audience', { exact: true })).toBeVisible();
  await checkLayout(page);
  await page
    .getByLabel('Question', { exact: true })
    .fill('How do I get there?');
  await page
    .getByLabel('Answer', { exact: true })
    .fill('Take the shuttle from the hotel.');
  await page
    .getByLabel('Category', { exact: true })
    .fill('Transportation'.repeat(5));
  // The row renders before WebKit finishes reading the streamed action response.
  const saved = page.waitForEvent(
    'requestfinished',
    (request) =>
      request.method() === 'POST' && request.url() === wedding + '/faqs',
  );
  await page
    .getByRole('button', { name: 'Save changes', exact: true })
    .press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(
    page.getByRole('status').filter({ hasText: 'FAQ added.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Reorder How do I get there?' }),
  ).toBeVisible();
  await checkLayout(page);
  await saved;
  await page.goto(wedding + '/gallery');
  await expect(
    page.getByRole('button', { name: 'Choose or upload gallery photos' }),
  ).toBeEnabled();
  await checkLayout(page);
  await page.goto(wedding + '/video');
  await page
    .getByLabel('Video URL', { exact: true })
    .filter({ visible: true })
    .fill('https://vimeo.com/123');
  await checkLayout(page);
  await page.goto(wedding + '/layout');
  const handle = page.getByRole('button', {
    name: 'Reorder Couple introduction',
  });
  await expect(handle).toBeEnabled();
  await handle.press('Space');
  await handle.press('ArrowDown');
  await handle.press('Space');
  await expect(
    page.getByRole('button', { name: 'Move Entourage up' }),
  ).toHaveAttribute('aria-disabled', 'true');
  await checkLayout(page);
});

test('event editor and map fit the dashboard', async ({ page, baseURL }) => {
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 204 }),
  );
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/events');
  await page.getByText('Edit', { exact: true }).first().click();
  await expect(page.getByRole('tablist')).toHaveAttribute(
    'data-variant',
    'line',
  );
  await expect(page.getByLabel('Coordinates')).toBeVisible();
  await checkLayout(page);
  await page.getByRole('tab', { name: 'Dress Code' }).click();
  await page.getByRole('button', { name: 'Customize for this event' }).click();
  await page.getByRole('button', { name: 'Add color' }).click();
  await checkLayout(page);
});

async function checkCheckoutLayout(page: Page) {
  const checkout = page.getByRole('tab', { name: /^Checkout/ });
  await checkout.click();
  await expect(
    page.getByRole('heading', { name: 'Billing Summary' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Paid items/ }).click();
  await checkLayout(page);

  await page.getByRole('tab', { name: 'Features' }).click();
  await page.getByRole('switch', { name: /Toggle Wedding Wishes/ }).click();
  await dismissNotice(page, /Wedding Wishes.*enabled\./);
  await expect(checkout).toContainText(/29\.000/);
  await checkout.click();
  await expect(
    page.getByRole('button', { name: 'Copy account number' }),
  ).toBeVisible();
  await checkLayout(page);
  await page.getByRole('tab', { name: 'QRIS' }).click();
  await checkLayout(page);

  const confirm = page.getByRole('button', { name: 'Confirm Payment' });
  await confirm.press('Enter');
  const sheet = page.getByRole('dialog', { name: 'Confirm Payment' });
  await expect(sheet).toBeVisible();
  await checkLayout(page);
  await page.keyboard.press('Escape');
  await expect(confirm).toBeFocused();
  await confirm.click();
  await sheet.getByLabel('Reference (optional)').fill('Mobile checkout');
  await sheet.getByRole('button', { name: 'Submit' }).click();
  await dismissNotice(page, /Payment claim submitted for verification/);
  await expect(
    page.getByRole('heading', { name: 'Verification & Support' }),
  ).toBeVisible();
  await checkLayout(page);
}

test('billing, account top-up, and SaaS Admin pages fit the viewport', async ({
  browser,
  page,
  baseURL,
}) => {
  const admin = await seedUserSession(browser, baseURL!, {
    prefix: 'resp-admin',
    displayName: 'Responsive Admin',
    isSaasAdmin: true,
    viewport: page.viewportSize(),
  });
  const wedding = await seedJourney2Wedding(admin.userId, {
    prefix: 'resp7',
    published: true,
  });

  try {
    await admin.page.goto(`/dashboard/weddings/${wedding.weddingId}/billing`);
    await expect(admin.page.getByRole('tablist')).toHaveAttribute(
      'data-variant',
      'line',
    );
    await checkLayout(admin.page);
    await checkCheckoutLayout(admin.page);

    await admin.page.goto('/dashboard/account');
    const account = admin.page.getByRole('tablist', {
      name: 'Account & AI Wallet',
    });
    for (const name of [
      'Wallet Credits',
      'Top-Up Packs',
      'Order History',
      'Profile',
    ]) {
      await account.getByRole('tab', { name }).click();
      await expect(admin.page.getByRole('tabpanel', { name })).toBeVisible();
      await checkLayout(admin.page);
    }
    const routes = [
      '/admin',
      '/admin/payments',
      '/admin/pricing',
      '/admin/weddings',
      '/admin/studio-designs',
      '/admin/telemetry',
    ];
    for (const route of routes) {
      await admin.page.goto(route);
      await checkLayout(admin.page);
    }
  } finally {
    await wedding.cleanup();
    await admin.cleanup();
  }
});

test('marketing landing, shared gallery, preview, and dashboard designs fit the viewport', async ({
  browser,
  page,
  baseURL,
}) => {
  await page.goto('/');
  await checkLayout(page);

  await page.goto('/gallery');
  await checkLayout(page);

  await page.goto('/gallery/019c0000-0000-7000-8000-000000000001');
  await checkLayout(page);

  const owner = await seedUserSession(browser, baseURL!, {
    prefix: 'resp-designs',
    displayName: 'Responsive Designs Owner',
    viewport: page.viewportSize(),
  });
  const wedding = await seedJourney2Wedding(owner.userId, {
    prefix: 'resp8',
    published: true,
  });

  try {
    await owner.page.goto(`/dashboard/weddings/${wedding.weddingId}/designs`);
    await checkLayout(owner.page);
  } finally {
    await owner.cleanup();
    await wedding.cleanup();
  }
});

test('guest filters fit the dashboard and keep the linked occasion', async ({
  page,
  baseURL,
}) => {
  const ownerUserId = await seedOwnerSession(page, baseURL!);
  const fixture = await seedSlice5Wedding({
    ownerUserId,
    smartRsvpEnabled: true,
    seedWishesCount: 3,
  });
  try {
    await page.goto(
      '/dashboard/weddings/' +
        fixture.weddingId +
        '/guests?occasionId=' +
        fixture.ceremonyId +
        '&query=Ada',
    );
    const search = page.getByLabel('Search guests by name or phone');
    await expect(search).toHaveValue('Ada');
    await expect(
      page.getByRole('combobox', { name: 'Filter by Event' }),
    ).toHaveText('Ceremony');
    const sent = page.getByRole('combobox', {
      name: 'Filter by invitation sent',
    });
    await expect(sent).toBeEnabled();
    await sent.press('Enter');
    await expect(page.getByRole('option', { name: 'Not sent' })).toBeVisible();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(sent).toHaveText('Not sent');
    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get('sent') === 'unsent' &&
        url.searchParams.get('occasionId') === fixture.ceremonyId,
    );
    await expect(
      page.getByRole('tablist', { name: 'Guest workspace sections' }),
    ).toHaveAttribute('data-variant', 'line');
    await checkLayout(page);

    await page.goto('/dashboard/weddings/' + fixture.weddingId + '/wishes');
    const wishesTablist = page.getByRole('tablist', {
      name: 'Wish moderation queues',
    });
    await expect(wishesTablist).toHaveAttribute('data-variant', 'line');
    const detail = page.getByRole('region', { name: 'Wish details' });
    await expect(detail).toContainText('Well Wisher 3');
    await detail.getByRole('button', { name: 'Next wish' }).click();
    await expect(detail).toContainText('Well Wisher 2');
    await expect(detail).toContainText(
      /[A-Z][a-z]+ \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M/,
    );
    await checkLayout(page);
    await detail.getByRole('button', { name: 'Reply' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Reply to Well Wisher 2' }),
    ).toBeVisible();
    await checkLayout(page);
    await page.keyboard.press('Escape');
    await wishesTablist.getByRole('tab', { name: /^Published/ }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(
      wishesTablist.getByRole('tab', { name: /^Pending Approval/ }),
    ).toHaveAttribute('aria-selected', 'true');
    await checkLayout(page);
  } finally {
    await fixture.cleanup();
  }
});

test('Entourage portraits, keyboard order and editing fit the dashboard', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/entourage');
  for (const name of ['Alex Rivera', 'Jordan Lee']) {
    await page.getByRole('button', { name: 'Add member' }).press('Enter');
    const sheet = page.getByRole('dialog', { name: 'Add member' });
    await sheet.getByLabel(/Name/).fill(name);
    await sheet.getByLabel(/Role/).fill('Wedding party');
    await checkLayout(page);
    await sheet.getByRole('button', { name: 'Save changes' }).press('Enter');
    await expect(sheet).toBeHidden();
  }
  const handle = page.getByRole('button', { name: 'Reorder Jordan Lee' });
  await handle.press('Space');
  await handle.press('ArrowUp');
  await handle.press('Space');
  await expect(page.getByText('Order saved')).toBeVisible();
  await checkLayout(page);
  const portrait = page.getByRole('button', {
    name: 'Open Jordan Lee, position 1',
  });
  await portrait.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Edit member' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(portrait).toBeFocused();
});

test('Love Story timeline fits the dashboard and returns focus after editing', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/love-story');
  for (const title of ['The proposal', 'Our first coffee']) {
    await page.getByRole('button', { name: 'Add milestone' }).press('Enter');
    const sheet = page.getByRole('dialog', { name: 'Add milestone' });
    await sheet.getByLabel(/Date label/).fill('Autumn');
    await sheet.getByLabel(/Title/).fill(title);
    await sheet
      .getByLabel(/Story/)
      .fill('Our favorite story. ' + 'a'.repeat(120));
    await checkLayout(page);
    await sheet.getByRole('button', { name: 'Save changes' }).press('Enter');
    await expect(sheet).toBeHidden();
  }
  const handle = page.getByRole('button', { name: 'Reorder Our first coffee' });
  await handle.press('Space');
  await handle.press('ArrowUp');
  await handle.press('Space');
  await expect(page.getByText('Order saved')).toBeVisible();
  const first = page
    .getByRole('list', { name: 'Love story milestones' })
    .getByRole('listitem')
    .first();
  const edit = first.getByRole('button', { name: 'Edit Our first coffee' });
  await checkLayout(page);
  await edit.press('Enter');
  await expect(
    page.getByRole('dialog', { name: 'Edit milestone' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(edit).toBeFocused();
});

test('billing history ledger, order sheet and cancellation fit the viewport', async ({
  browser,
  baseURL,
  page,
}) => {
  const owner = await seedUserSession(browser, baseURL!, {
    prefix: 'resp-history',
    displayName: 'History Owner',
    viewport: page.viewportSize(),
  });
  const wedding = await seedJourney2Wedding(owner.userId, {
    prefix: 'resp-history',
  });
  const db = createSupabaseAdminClient();
  try {
    await db
      .from('billing_orders')
      .insert({
        wedding_id: wedding.weddingId,
        buyer_user_id: owner.userId,
        order_kind: 'initial_publish',
        status: 'pending_verification',
        total_idr: 99000,
        submitted_at: new Date().toISOString(),
        transfer_reference: 'BCA'.repeat(25),
      })
      .throwOnError();
    await owner.page.goto(
      `/dashboard/weddings/${wedding.weddingId}/billing?tab=history`,
    );
    await owner.page
      .getByRole('button', { name: 'Pending', exact: true })
      .click();
    const row = owner.page.getByRole('button', { name: /Initial publish/ });
    await expect(row.locator('time')).toHaveAttribute('title', /.+/);
    await checkLayout(owner.page);
    await row.press('Enter');
    const detail = owner.page.getByRole('dialog', { name: /Initial publish/ });
    await expect(
      detail.getByRole('link', { name: 'Direct link' }),
    ).toBeVisible();
    await checkLayout(owner.page);
    await detail.getByRole('button', { name: 'Cancel pending order' }).click();
    const confirm = owner.page.getByRole('alertdialog');
    await expect(confirm).toBeVisible();
    await checkLayout(owner.page);
    await confirm.getByRole('button', { name: 'Keep order' }).click();
    await expect(detail).toBeVisible();
  } finally {
    await db
      .from('billing_orders')
      .delete()
      .eq('wedding_id', wedding.weddingId)
      .throwOnError();
    await wedding.cleanup();
    await owner.cleanup();
  }
});
