import { toastTitle } from './toast';
import { expect, type Page } from '@playwright/test';
import type { GenerationEvent } from '../lib/designs/generation';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import {
  seedJourney2Wedding,
  seedUserSession,
  type SeededUserSession,
} from './journey2-fixture';
import { test } from './runtime';

const db = createSupabaseAdminClient();

async function approvePendingOrder(adminPage: Page, transferRef: string) {
  await adminPage.goto('/admin/payments');
  const card = adminPage
    .getByRole('tabpanel')
    .locator('[data-slot="card"]', { hasText: transferRef });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Mark Paid' }).click();
  const dialog = adminPage.getByRole('dialog', { name: 'Mark Order Paid' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirm Paid' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    toastTitle(adminPage, 'Order marked paid and entitlements unlocked.'),
  ).toBeVisible();
}

async function verifyEditorReadOnlyGating(editorPage: Page, weddingId: string) {
  await editorPage.goto(`/dashboard/weddings/${weddingId}/billing`);
  await expect(
    editorPage.getByText('Owner only', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    editorPage.getByRole('switch', { name: 'Toggle Smart RSVP' }),
  ).toBeDisabled();
  await editorPage.getByRole('tab', { name: /^Checkout/ }).click();
  await expect(
    editorPage.getByRole('button', { name: /Confirm Payment/ }),
  ).toBeDisabled();

  await editorPage.goto(`/dashboard/weddings/${weddingId}`);
  await expect(
    editorPage.getByRole('button', { name: 'Publish Live' }),
  ).toBeDisabled();
  await expect(
    editorPage.getByRole('main').getByText('Owner only', { exact: true }),
  ).toBeVisible();

  await editorPage.goto(`/dashboard/weddings/${weddingId}/settings`);
  await editorPage.getByRole('tab', { name: 'Danger Zone' }).click();
  await expect(
    editorPage.getByRole('button', { name: 'Unpublish Wedding' }),
  ).toBeDisabled();
  await expect(
    editorPage.getByRole('button', { name: 'Archive Wedding' }),
  ).toBeDisabled();
}

async function verifyInitialCheckoutAndPublish(params: {
  ownerPage: Page;
  adminPage: Page;
  weddingId: string;
  slug: string;
}) {
  const { ownerPage, adminPage, weddingId, slug } = params;
  const initialRef = `BCA-INIT-${weddingId.slice(0, 8).toUpperCase()}`;

  await ownerPage.goto(`/dashboard/weddings/${weddingId}`);
  await expect(
    ownerPage.getByRole('link', {
      name: /Draft · Payment required before publishing/,
    }),
  ).toBeVisible();
  await expect(
    ownerPage.getByRole('button', { name: 'Publish Live' }),
  ).toBeDisabled();

  await ownerPage.goto(`/dashboard/weddings/${weddingId}/billing`);
  await ownerPage.getByRole('switch', { name: /Toggle Smart RSVP/ }).click();
  await expect(toastTitle(ownerPage, /Smart RSVP.*enabled\./)).toBeVisible();
  await ownerPage.getByRole('tab', { name: /^Checkout/ }).click();
  await expect(ownerPage.getByText('Amount due')).toBeVisible();
  await expect(ownerPage.getByText(/Rp\s+178\.000/).first()).toBeVisible();
  await expect(ownerPage.getByText('Payment instructions')).toBeVisible();
  await expect(ownerPage.getByText('8420-5193-02')).toBeVisible();
  await expect(ownerPage.getByText(/NMID ID1026000048291/)).toHaveCount(0);
  await ownerPage.getByRole('tab', { name: 'QRIS' }).click();
  await expect(ownerPage.getByText('8420-5193-02')).toHaveCount(0);
  await expect(ownerPage.getByText(/NMID ID1026000048291/)).toBeVisible();
  await ownerPage.getByRole('tab', { name: 'Bank transfer' }).click();
  await expect(ownerPage.getByText('8420-5193-02')).toBeVisible();

  await ownerPage.getByRole('button', { name: 'Confirm Payment' }).click();
  await expect(
    ownerPage.getByRole('dialog', { name: 'Confirm Payment' }),
  ).toBeVisible();
  await ownerPage.getByLabel('Reference (optional)').fill(initialRef);
  await ownerPage
    .getByLabel('Note (optional)')
    .fill('Initial publish transfer');
  await ownerPage.getByRole('button', { name: 'Submit' }).click();
  await expect(
    toastTitle(ownerPage, /Payment claim submitted for verification/),
  ).toBeVisible();
  await expect(
    ownerPage.getByRole('heading', { name: 'Awaiting verification' }),
  ).toBeVisible();
  await expect(
    ownerPage.getByRole('link', { name: /View order in History/ }),
  ).toBeVisible();
  await expect(
    ownerPage.getByRole('button', { name: /Confirm Payment/ }),
  ).toHaveCount(0);

  await adminPage.goto('/admin');
  await expect(
    adminPage
      .getByRole('tabpanel', { name: /Pending Orders/ })
      .getByText(`/${slug}`),
  ).toBeVisible();
  await adminPage.goto('/admin/payments');
  const pendingCard = adminPage
    .getByRole('tabpanel')
    .locator('[data-slot="card"]', { hasText: initialRef });
  await expect(pendingCard).toContainText('Base Wedding');
  await expect(pendingCard).toContainText('Smart RSVP');
  await expect(pendingCard).toContainText(/Rp\s+178\.000/);
  await approvePendingOrder(adminPage, initialRef);

  await ownerPage.goto(`/dashboard/weddings/${weddingId}`);
  const publishBtn = ownerPage.getByRole('button', { name: 'Publish Live' });
  await expect(publishBtn).toBeEnabled();
  await publishBtn.click();
  await expect(
    toastTitle(ownerPage, 'Your wedding is now live!'),
  ).toBeVisible();

  const liveRes = await ownerPage.request.get(`/wedding/${slug}`);
  expect(liveRes.status()).toBe(200);
  expect(await liveRes.text()).not.toContain('id="tw-wishes"');

  await ownerPage.goto(`/dashboard/weddings/${weddingId}/settings`);
  await expect(
    ownerPage.getByRole('textbox', { name: 'Wedding URL' }),
  ).not.toBeEditable();
  await ownerPage.getByRole('tab', { name: 'Danger Zone' }).click();
  await ownerPage.getByRole('button', { name: 'Unpublish Wedding' }).click();
  await ownerPage
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Confirm Unpublish' })
    .click();
  await expect(
    toastTitle(ownerPage, 'Wedding unpublished. Public link now returns 404.'),
  ).toBeVisible();
  expect((await ownerPage.request.get(`/wedding/${slug}`)).status()).toBe(404);

  await ownerPage.goto(`/dashboard/weddings/${weddingId}`);
  await ownerPage.getByRole('button', { name: 'Publish Live' }).click();
  await expect(
    toastTitle(ownerPage, 'Your wedding is now live!'),
  ).toBeVisible();
  expect((await ownerPage.request.get(`/wedding/${slug}`)).status()).toBe(200);
}

async function verifyNonRefundableDisableAndDeltaCheckout(params: {
  ownerPage: Page;
  adminPage: Page;
  weddingId: string;
  slug: string;
}) {
  const { ownerPage, adminPage, weddingId, slug } = params;
  const deltaRef = `QRIS-DELTA-${weddingId.slice(0, 8).toUpperCase()}`;

  await ownerPage.goto(`/dashboard/weddings/${weddingId}/billing`);
  await ownerPage.getByRole('switch', { name: /Toggle Smart RSVP/ }).click();
  const disableDialog = ownerPage.getByRole('alertdialog', {
    name: /Disable Smart RSVP/,
  });
  await expect(disableDialog).toBeVisible();
  await disableDialog
    .getByRole('button', { name: 'Disable Feature (No Refund)' })
    .click();
  await expect(ownerPage.getByText('Paid (Hidden)')).toBeVisible();

  await ownerPage
    .getByRole('switch', { name: /Toggle Wedding Wishes/ })
    .click();
  await expect(
    toastTitle(ownerPage, /Wedding Wishes.*enabled\./),
  ).toBeVisible();
  await expect(
    ownerPage.getByRole('link', {
      name: /Your wedding is live! You have 1 unpaid add-on hidden until verified\./,
    }),
  ).toBeVisible();

  const stillLiveRes = await ownerPage.request.get(`/wedding/${slug}`);
  expect(stillLiveRes.status()).toBe(200);
  expect(await stillLiveRes.text()).not.toContain('id="tw-wishes"');

  await ownerPage.getByRole('tab', { name: /^Checkout/ }).click();
  await expect(ownerPage.getByText('Amount due')).toBeVisible();
  await expect(ownerPage.getByText(/Rp\s+29\.000/).first()).toBeVisible();
  await expect(
    ownerPage.getByRole('button', { name: /Paid items/ }),
  ).toBeVisible();
  await ownerPage.getByRole('button', { name: 'Confirm Payment' }).click();
  await expect(
    ownerPage.getByRole('dialog', { name: 'Confirm Payment' }),
  ).toBeVisible();
  await ownerPage.getByLabel('Reference (optional)').fill(deltaRef);
  await ownerPage.getByRole('button', { name: 'Submit' }).click();
  await expect(
    toastTitle(ownerPage, /Payment claim submitted for verification/),
  ).toBeVisible();
  await expect(
    ownerPage.getByRole('link', { name: /View order in History/ }),
  ).toBeVisible();

  await approvePendingOrder(adminPage, deltaRef);

  const afterDeltaRes = await ownerPage.request.get(`/wedding/${slug}`);
  expect(afterDeltaRes.status()).toBe(200);
  expect(await afterDeltaRes.text()).toContain('id="tw-wishes"');
}

async function verifyPricingImmutability(params: {
  adminPage: Page;
  ownerPage: Page;
  weddingId: string;
  historicalRef: string;
}) {
  const { adminPage, ownerPage, weddingId, historicalRef } = params;
  await adminPage.goto('/admin/pricing');
  const videoRow = adminPage.getByRole('row', { name: /feature_video_embed/ });
  await videoRow.getByRole('button', { name: 'Edit' }).click();
  const dialog = adminPage.getByRole('dialog', { name: 'Edit Catalog Item' });
  await dialog.getByLabel('Price (IDR)').fill('35000');
  await dialog.getByRole('button', { name: 'Save Changes' }).click();
  await expect(dialog).toBeHidden();
  await expect(videoRow).toContainText(/Rp\s+35\.000/);

  await adminPage.goto('/admin/payments');
  await adminPage.getByRole('tab', { name: /^Paid/ }).click();
  const paidCard = adminPage.locator('[data-slot="card"]', {
    hasText: historicalRef,
  });
  await expect(paidCard).toContainText(/Rp\s+29\.000/);

  await ownerPage.goto(`/dashboard/weddings/${weddingId}/billing`);
  await ownerPage.getByRole('switch', { name: /Toggle Video/ }).click();
  await expect(toastTitle(ownerPage, /Video.*enabled\./)).toBeVisible();
  await ownerPage.getByRole('tab', { name: /^Checkout/ }).click();
  await expect(ownerPage.getByText(/Rp\s+35\.000/).first()).toBeVisible();
  await expect(
    ownerPage.getByRole('button', { name: /Confirm Payment/ }),
  ).toBeVisible();
}

async function verifyWeddingsSupportAndSlugOverride(params: {
  adminPage: Page;
  owner: SeededUserSession;
  oldSlug: string;
}) {
  const { adminPage, owner, oldSlug } = params;
  const newSlug = `override-${oldSlug.slice(0, 12)}`;

  await adminPage.goto('/admin/weddings');
  await adminPage.getByRole('tab', { name: /^Users & Wallets/ }).click();
  await adminPage.getByLabel('Search users').fill(owner.email);
  const userRow = adminPage.locator('tr', { hasText: owner.email });
  await userRow.getByRole('button', { name: 'Inspect' }).click();
  const userSheet = adminPage.getByRole('dialog');
  await userSheet.getByLabel('Credit Delta').fill('7');
  await userSheet.getByLabel('Audit Note').fill('E2E support grant');
  await userSheet
    .getByRole('button', { name: 'Apply Wallet Credit Adjustment' })
    .click();
  await expect(userSheet.getByText('Wallet Balance: 7')).toBeVisible();
  await expect(userSheet.getByText('E2E support grant')).toBeVisible();
  await adminPage.keyboard.press('Escape');
  await expect(userSheet).toBeHidden();

  await adminPage.getByRole('tab', { name: /^Weddings/ }).click();
  await adminPage.getByLabel('Search weddings').fill(oldSlug);
  const weddingRow = adminPage.locator('tr', { hasText: oldSlug });
  await weddingRow.getByRole('button', { name: 'Inspect' }).click();
  const weddingSheet = adminPage.getByRole('dialog');
  await weddingSheet.getByLabel('Wedding Slug').fill(newSlug);
  await weddingSheet.getByRole('button', { name: 'Override Slug' }).click();
  await expect(
    toastTitle(adminPage, `Slug updated from "${oldSlug}" to "${newSlug}".`),
  ).toBeVisible();
  await adminPage.keyboard.press('Escape');

  expect((await adminPage.request.get(`/wedding/${oldSlug}`)).status()).toBe(
    404,
  );
  expect((await adminPage.request.get(`/wedding/${newSlug}`)).status()).toBe(
    200,
  );
}

async function verifyStudioDesignCanvasAndTelemetry(adminPage: Page) {
  const designName = `E2E Studio ${crypto.randomUUID().slice(0, 6)}`;
  await adminPage.goto('/admin/studio-designs');
  await adminPage.getByRole('button', { name: 'Create Studio Design' }).click();
  const createDialog = adminPage.getByRole('dialog', {
    name: 'Create Studio Design',
  });
  await createDialog.getByLabel('Design Name').fill(designName);
  await createDialog.getByLabel('Studio Price (IDR)').fill('49000');
  await createDialog
    .getByRole('button', { name: 'Create Studio Design' })
    .click();
  await expect(createDialog).toBeHidden();

  const designRow = adminPage.locator('tr', { hasText: designName });
  await expect(designRow).toContainText(/Rp\s+49\.000/);
  await designRow.getByRole('link', { name: 'Open Canvas' }).click();
  await expect(adminPage).toHaveURL(/\/admin\/studio-designs\/[a-f0-9-]{36}$/);
  const designId = adminPage.url().split('/').at(-1)!;

  try {
    await expect(adminPage.getByText('Studio · 0 AI Credits')).toBeVisible();
    await expect(
      adminPage.getByRole('button', { name: 'My Wedding', exact: true }),
    ).toBeDisabled();
    const frame = adminPage.frameLocator('iframe[title="Invitation preview"]');
    await expect(frame.locator('.tw-nav-brand-text')).toContainText(
      /Jane.*John/,
    );

    await adminPage
      .getByRole('textbox', { name: 'Creative prompt' })
      .fill('Navy border');
    const generateBtn = adminPage.getByRole('button', {
      name: 'Generate Design',
      exact: true,
    });
    await generateBtn.scrollIntoViewIfNeeded();
    const [response] = await Promise.all([
      adminPage.waitForResponse('**/generate'),
      generateBtn.press('Enter'),
    ]);
    expect(response.status()).toBe(200);
    const events: GenerationEvent[] = (await response.text())
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    const last = events.at(-1)!;
    expect(last.phase).toBe('completed');

    const { data: run } = await db
      .from('generation_runs')
      .select('credit_source,status')
      .eq('id', last.runId)
      .single()
      .throwOnError();
    expect(run).toEqual({ credit_source: 'admin_bypass', status: 'succeeded' });

    const { count: debitCount } = await db
      .from('ai_credit_transactions')
      .select('id', { count: 'exact', head: true })
      .eq('generation_run_id', last.runId)
      .throwOnError();
    expect(debitCount).toBe(0);

    await expect(
      adminPage.getByRole('button', { name: /^History · / }),
    ).toHaveText('History · v2');

    await adminPage
      .getByRole('button', { name: 'Publish v2', exact: true })
      .click();
    await expect(toastTitle(adminPage, 'Published Studio v2')).toBeVisible();

    await adminPage.goto('/admin/telemetry');
    await expect(
      adminPage.getByRole('heading', { name: 'AI Generation Telemetry' }),
    ).toBeVisible();
    await adminPage.getByRole('tab', { name: /^Generation Run Log/ }).click();
    await expect(adminPage.getByText('admin_bypass').first()).toBeVisible();
  } finally {
    await db.from('designs').delete().eq('id', designId);
  }
}

test.describe('Journey 2: Billing, SaaS Admin Approval & Publish Gate', () => {
  test('enforces unauthenticated, non-admin, spoofed-metadata, and Editor read-only boundaries', async ({
    browser,
    baseURL,
    request,
  }) => {
    const anonRes = await request.get('/admin', { maxRedirects: 0 });
    expect(anonRes.status()).toBe(307);
    expect(anonRes.headers()['location']).toContain('/login');

    const owner = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-owner-acl',
      displayName: 'ACL Owner',
    });
    const spoofed = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-spoof-acl',
      displayName: 'Spoofed Admin',
      spoofUserMetadataAdmin: true,
    });
    const editor = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-editor-acl',
      displayName: 'Invited Editor',
    });
    const wedding = await seedJourney2Wedding(owner.userId, {
      prefix: 'j2acl',
      editorId: editor.userId,
    });

    try {
      expect((await owner.page.request.get('/admin')).status()).toBe(403);
      expect((await spoofed.page.request.get('/admin')).status()).toBe(403);
      await verifyEditorReadOnlyGating(editor.page, wedding.weddingId);
    } finally {
      await wedding.cleanup();
      await Promise.all([owner.cleanup(), spoofed.cleanup(), editor.cleanup()]);
    }
  });

  test('completes pay-to-publish gate, admin approval, locked slug, unpublish/republish, non-refundable disable, and live delta checkout', async ({
    browser,
    baseURL,
  }) => {
    const owner = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-owner-pay',
      displayName: 'Billing Owner',
    });
    const admin = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-admin-pay',
      displayName: 'SaaS Admin',
      isSaasAdmin: true,
    });
    const wedding = await seedJourney2Wedding(owner.userId, {
      prefix: 'j2pay',
    });

    try {
      await verifyInitialCheckoutAndPublish({
        ownerPage: owner.page,
        adminPage: admin.page,
        weddingId: wedding.weddingId,
        slug: wedding.slug,
      });
      await verifyNonRefundableDisableAndDeltaCheckout({
        ownerPage: owner.page,
        adminPage: admin.page,
        weddingId: wedding.weddingId,
        slug: wedding.slug,
      });
    } finally {
      await wedding.cleanup();
      await Promise.all([owner.cleanup(), admin.cleanup()]);
    }
  });

  test('approves standalone AI credit top-up pack and updates account wallet ledger', async ({
    browser,
    baseURL,
  }) => {
    const user = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-topup-user',
      displayName: 'Topup Buyer',
    });
    const admin = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-topup-admin',
      displayName: 'Topup Admin',
      isSaasAdmin: true,
    });
    const topupRef = `QRIS-TOPUP-${user.userId.slice(0, 8).toUpperCase()}`;

    try {
      await user.page.goto('/dashboard/account');
      await expect(
        user.page.getByRole('heading', { name: '0 wallet credits' }),
      ).toBeVisible();
      await user.page.getByRole('tab', { name: 'Top-Up Packs' }).click();
      await user.page.getByLabel('Reference (optional)').fill(topupRef);
      await user.page
        .getByRole('button', { name: /Confirm payment \(Rp\s+49\.000\)/ })
        .click();
      await expect(
        toastTitle(user.page, /Payment claim submitted for verification/),
      ).toBeVisible();
      await user.page.getByRole('tab', { name: 'Order History' }).click();
      await expect(user.page.getByText(topupRef)).toBeVisible();

      await approvePendingOrder(admin.page, topupRef);

      await user.page.reload();
      await expect(
        user.page.getByRole('heading', { name: '10 wallet credits' }),
      ).toBeVisible();
      await expect(
        user.page.getByText('10 AI Credits', { exact: true }),
      ).toBeVisible();
      await expect(user.page.getByText('topup purchase')).toBeVisible();
      await expect(user.page.getByText('+10').first()).toBeVisible();
    } finally {
      await Promise.all([user.cleanup(), admin.cleanup()]);
    }
  });

  test('verifies pricing snapshot immutability, weddings credit/slug override, studio design canvas parity, and AI telemetry', async ({
    browser,
    baseURL,
  }) => {
    const owner = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-ops-owner',
      displayName: 'Ops Couple',
    });
    const admin = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-ops-admin',
      displayName: 'Ops Admin',
      isSaasAdmin: true,
    });
    const wedding = await seedJourney2Wedding(owner.userId, {
      prefix: 'j2ops',
      published: true,
    });
    const historicalRef = `HIST-${wedding.weddingId.slice(0, 8).toUpperCase()}`;
    const { data: order } = await db
      .from('billing_orders')
      .insert({
        wedding_id: wedding.weddingId,
        buyer_user_id: owner.userId,
        order_kind: 'delta_upgrade',
        status: 'paid',
        total_idr: 29000,
        transfer_reference: historicalRef,
        submitted_at: new Date().toISOString(),
        paid_at: new Date().toISOString(),
      })
      .select('id')
      .single()
      .throwOnError();
    await db
      .from('billing_order_items')
      .insert({
        billing_order_id: order.id,
        item_type: 'feature',
        catalog_code: 'feature_video_embed',
        feature_key: 'video_embed',
        label_snapshot: 'Video Embed',
        unit_price_idr: 29000,
        credits_granted: 0,
      })
      .throwOnError();

    try {
      await verifyPricingImmutability({
        adminPage: admin.page,
        ownerPage: owner.page,
        weddingId: wedding.weddingId,
        historicalRef,
      });
      await verifyWeddingsSupportAndSlugOverride({
        adminPage: admin.page,
        owner,
        oldSlug: wedding.slug,
      });
      await verifyStudioDesignCanvasAndTelemetry(admin.page);
    } finally {
      await db
        .from('pricing_catalog')
        .update({ price_idr: 29000 })
        .eq('code', 'feature_video_embed');
      await wedding.cleanup();
      await Promise.all([owner.cleanup(), admin.cleanup()]);
    }
  });

  test('validates instant navigation across SaaS admin routes without cache bypass', async ({
    browser,
    baseURL,
  }) => {
    const admin = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-instant-admin',
      displayName: 'Instant Admin',
      isSaasAdmin: true,
    });

    try {
      const routes: Array<[string, RegExp]> = [
        ['/admin', /SaaS Admin Overview/i],
        ['/admin/payments', /Payment Verification Queue/i],
        ['/admin/pricing', /Pricing Catalog/i],
        ['/admin/weddings', /Weddings, Users & Credits/i],
        ['/admin/studio-designs', /Studio Designs/i],
        ['/admin/telemetry', /AI Generation Telemetry/i],
      ];

      for (const [route, heading] of routes) {
        await admin.page.goto(route);
        await expect(
          admin.page.getByRole('heading', { name: heading, level: 1 }),
        ).toBeVisible();
      }
    } finally {
      await admin.cleanup();
    }
  });
});

test.describe('Transaction History reconciliation', () => {
  test('reconciles orders and receipts in Transaction History with direct order links, owner-only receipts, cross-wedding isolation, and Indonesian copy', async ({
    browser,
    baseURL,
  }) => {
    const owner = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-hist-owner',
      displayName: 'History Owner',
    });
    const editor = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-hist-editor',
      displayName: 'History Editor',
    });
    const outsider = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-hist-outsider',
      displayName: 'History Outsider',
    });
    const wedding = await seedJourney2Wedding(owner.userId, {
      prefix: 'j2hist',
      published: true,
      editorId: editor.userId,
    });
    const otherWedding = await seedJourney2Wedding(outsider.userId, {
      prefix: 'j2other',
      published: true,
    });

    const missingReceiptRef = `NO-RCPT-${wedding.weddingId.slice(0, 6).toUpperCase()}`;
    const multiReceiptRef = `MULTI-${wedding.weddingId.slice(0, 6).toUpperCase()}`;
    const secretReceiptRef = `OWNER-SECRET-${wedding.weddingId.slice(0, 6).toUpperCase()}`;
    const refundReceiptRef = `REFUND-SECRET-${wedding.weddingId.slice(0, 6).toUpperCase()}`;
    const standaloneNote = `Standalone goodwill ${wedding.weddingId.slice(0, 6)}`;
    const topupRef = `ACCT-TOPUP-${owner.userId.slice(0, 6).toUpperCase()}`;

    const { data: missingReceiptOrder } = await db
      .from('billing_orders')
      .insert({
        wedding_id: wedding.weddingId,
        buyer_user_id: owner.userId,
        order_kind: 'initial_publish',
        status: 'paid',
        total_idr: 99000,
        transfer_reference: missingReceiptRef,
        submitted_at: '2026-12-18T10:00:00Z',
        paid_at: '2026-12-18T11:00:00Z',
      })
      .select('id')
      .single()
      .throwOnError();

    await db
      .from('billing_order_items')
      .insert({
        billing_order_id: missingReceiptOrder.id,
        item_type: 'base_wedding',
        catalog_code: 'base_wedding',
        label_snapshot: 'Base Wedding Invitation',
        unit_price_idr: 99000,
        credits_granted: 0,
      })
      .throwOnError();

    const { data: multiOrder } = await db
      .from('billing_orders')
      .insert({
        wedding_id: wedding.weddingId,
        buyer_user_id: owner.userId,
        order_kind: 'delta_upgrade',
        status: 'refunded',
        total_idr: 108000,
        transfer_reference: multiReceiptRef,
        couple_note: 'Couple note preserved verbatim',
        submitted_at: '2026-12-20T10:00:00Z',
        paid_at: '2026-12-20T11:00:00Z',
      })
      .select('id')
      .single()
      .throwOnError();

    await db
      .from('billing_order_items')
      .insert([
        {
          billing_order_id: multiOrder.id,
          item_type: 'feature',
          catalog_code: 'feature_smart_rsvp',
          feature_key: 'smart_rsvp',
          label_snapshot: 'Smart RSVP',
          unit_price_idr: 79000,
          credits_granted: 0,
        },
        {
          billing_order_id: multiOrder.id,
          item_type: 'feature',
          catalog_code: 'feature_wishes',
          feature_key: 'wishes',
          label_snapshot: 'Wedding Wishes',
          unit_price_idr: 29000,
          credits_granted: 0,
        },
      ])
      .throwOnError();

    // Account-level AI credit top-up must remain separate from Wedding Transaction History
    await db
      .from('billing_orders')
      .insert({
        wedding_id: null,
        buyer_user_id: owner.userId,
        order_kind: 'credit_topup',
        status: 'paid',
        total_idr: 49000,
        transfer_reference: topupRef,
        submitted_at: '2026-12-23T10:00:00Z',
        paid_at: '2026-12-23T11:00:00Z',
      })
      .throwOnError();

    await db
      .from('payment_histories')
      .insert([
        {
          billing_order_id: multiOrder.id,
          wedding_id: wedding.weddingId,
          entry_type: 'payment',
          amount_idr: 108000,
          payment_method: 'qris',
          reference_code: secretReceiptRef,
          admin_notes: 'Verified QRIS payment',
          recorded_by: owner.userId,
          recorded_at: '2026-12-20T11:00:00Z',
        },
        {
          billing_order_id: multiOrder.id,
          wedding_id: wedding.weddingId,
          entry_type: 'refund',
          amount_idr: -29000,
          payment_method: 'bank_transfer',
          reference_code: refundReceiptRef,
          admin_notes: 'Partial Wishes refund',
          recorded_by: owner.userId,
          recorded_at: '2026-12-21T09:00:00Z',
        },
        {
          billing_order_id: null,
          wedding_id: wedding.weddingId,
          entry_type: 'adjustment',
          amount_idr: -10000,
          payment_method: 'bank_transfer',
          reference_code: 'ADJ-STANDALONE',
          admin_notes: standaloneNote,
          recorded_by: owner.userId,
          recorded_at: '2026-12-22T08:00:00Z',
        },
      ])
      .throwOnError();

    try {
      // 1. Direct order link opens History tab and shows target order with reconciled receipts
      await owner.page.goto(
        `/dashboard/weddings/${wedding.weddingId}/billing?tab=history&order=${multiOrder.id}`,
      );
      const detail = owner.page.getByRole('dialog');
      await expect(detail).toHaveAccessibleName(/Smart RSVP/);
      await expect(
        detail.getByRole('link', { name: 'Direct link' }),
      ).toHaveAttribute(
        'href',
        `/dashboard/weddings/${wedding.weddingId}/billing?tab=history&order=${multiOrder.id}`,
      );
      await expect(
        detail.getByRole('button', { name: 'Copy link' }),
      ).toBeVisible();
      await expect(owner.page.getByText(multiReceiptRef)).toBeVisible();
      await expect(owner.page.getByText(secretReceiptRef)).toBeVisible();
      await expect(owner.page.getByText(refundReceiptRef)).toBeVisible();
      await expect(owner.page.getByText(/-Rp\s+29\.000/)).toBeVisible();
      await expect(owner.page.getByText(topupRef)).toHaveCount(0);

      await owner.page.keyboard.press('Escape');
      await expect(detail).toBeHidden();
      await expect(owner.page.getByText(/Rp\s+168\.000/)).toBeVisible();
      await owner.page
        .getByRole('button', { name: 'Other', exact: true })
        .click();
      const search = owner.page.getByRole('searchbox', {
        name: /Search orders/,
      });
      await search.fill(multiReceiptRef);
      await expect(
        owner.page.getByRole('button', { name: /Smart RSVP/ }),
      ).toBeVisible();
      await expect(
        owner.page.getByRole('button', { name: /Adjustment/ }),
      ).toHaveCount(0);
      await search.clear();

      // 2. Keyboard access for standalone adjustment and missing-receipt order
      const standaloneTrigger = owner.page.getByRole('button', {
        name: new RegExp(standaloneNote),
      });
      await standaloneTrigger.focus();
      await owner.page.keyboard.press('Enter');
      await expect(owner.page.getByText('ADJ-STANDALONE')).toBeVisible();

      await detail.getByRole('button', { name: 'Close' }).click();
      await owner.page
        .getByRole('button', { name: 'Paid', exact: true })
        .click();
      const missingReceiptTrigger = owner.page.getByRole('button', {
        name: /Initial publish/,
      });
      await missingReceiptTrigger.click();
      await expect(
        owner.page.getByText('No payment receipt recorded.'),
      ).toBeVisible();

      // 3. Non-owner (Editor) never receives owner-only receipt data from the server
      const editorHtml = await (
        await editor.page.request.get(
          `/dashboard/weddings/${wedding.weddingId}/billing?tab=history&order=${multiOrder.id}`,
        )
      ).text();
      expect(editorHtml).not.toContain(secretReceiptRef);
      expect(editorHtml).not.toContain(refundReceiptRef);
      expect(editorHtml).not.toContain(standaloneNote);

      await editor.page.goto(
        `/dashboard/weddings/${wedding.weddingId}/billing?tab=history&order=${multiOrder.id}`,
      );
      await expect(
        editor.page.getByText(
          'Owner only — payment receipts are visible only to the Wedding owner.',
        ),
      ).toBeVisible();

      // 4. Cross-Wedding isolation: foreign order ID on outsider's Wedding and direct wedding route
      const outsiderBillingResponse = await outsider.page.request.get(
        `/dashboard/weddings/${wedding.weddingId}/billing?tab=history&order=${multiOrder.id}`,
      );
      const outsiderBillingHtml = await outsiderBillingResponse.text();
      expect(
        outsiderBillingResponse.status() === 404 ||
          outsiderBillingHtml.includes('NEXT_HTTP_ERROR_FALLBACK;404'),
      ).toBe(true);
      expect(outsiderBillingHtml).not.toContain(multiReceiptRef);
      await outsider.page.goto(
        `/dashboard/weddings/${otherWedding.weddingId}/billing?tab=history&order=${multiOrder.id}`,
      );
      await expect(outsider.page.getByText('Order not found')).toBeVisible();
      await expect(outsider.page.getByText(multiReceiptRef)).toHaveCount(0);

      // 5. Indonesian localization preserves authored/snapshot content
      await db
        .from('weddings')
        .update({ locale: 'id' })
        .eq('id', wedding.weddingId)
        .throwOnError();
      await owner.page.goto(
        `/dashboard/weddings/${wedding.weddingId}/billing?tab=history&order=${multiOrder.id}`,
      );
      await expect(
        detail.getByText('Couple note preserved verbatim'),
      ).toBeVisible();
      await owner.page.keyboard.press('Escape');
      await expect(
        owner.page.getByRole('tab', { name: /^Fitur$/ }),
      ).toBeVisible();
      await expect(
        owner.page.getByRole('tab', { name: /^Pembayaran/ }),
      ).toBeVisible();
      await expect(
        owner.page.getByRole('tab', { name: /^Riwayat/ }),
      ).toBeVisible();
      await expect(
        owner.page.getByRole('heading', { name: 'Riwayat Transaksi' }),
      ).toBeVisible();
    } finally {
      await db
        .from('billing_orders')
        .delete()
        .eq('buyer_user_id', owner.userId)
        .is('wedding_id', null);
      await Promise.all([wedding.cleanup(), otherWedding.cleanup()]);
      await Promise.all([
        owner.cleanup(),
        editor.cleanup(),
        outsider.cleanup(),
      ]);
    }
  });
});

test.describe('Checkout guidance and awaiting verification', () => {
  test('omits instructions when nothing is due, links pending order to History, and restores Checkout after owner cancellation', async ({
    browser,
    baseURL,
  }) => {
    const owner = await seedUserSession(browser, baseURL!, {
      prefix: 'j2-chk-owner',
      displayName: 'Checkout Owner',
    });
    const wedding = await seedJourney2Wedding(owner.userId, {
      prefix: 'j2chk',
      published: true,
    });

    try {
      // 1. No balance due omits transfer instructions and payment form
      await owner.page.goto(
        `/dashboard/weddings/${wedding.weddingId}/billing?tab=checkout`,
      );
      await expect(owner.page.getByText('No balance due')).toBeVisible();
      await expect(
        owner.page.getByRole('heading', { name: 'Billing Summary' }),
      ).toBeVisible();
      await expect(owner.page.getByText('Payment instructions')).toHaveCount(0);
      await expect(
        owner.page.getByRole('button', { name: /Confirm Payment/ }),
      ).toHaveCount(0);

      // 2. Enable a paid feature -> submit optional-ref order -> replaced by awaiting verification
      await owner.page.getByRole('tab', { name: /^Features$/ }).click();
      await owner.page
        .getByRole('switch', { name: /Toggle Wedding Wishes/ })
        .click();
      await expect(
        toastTitle(owner.page, /Wedding Wishes.*enabled\./),
      ).toBeVisible();

      await owner.page.getByRole('tab', { name: /^Checkout/ }).click();
      await expect(owner.page.getByText('Amount due')).toBeVisible();
      await expect(
        owner.page.getByRole('button', { name: /Paid items/ }),
      ).toBeVisible();
      await owner.page.getByRole('tab', { name: 'QRIS' }).click();
      await expect(owner.page.getByText(/NMID ID1026000048291/)).toBeVisible();
      await expect(owner.page.getByText('8420-5193-02')).toHaveCount(0);

      await owner.page.getByRole('button', { name: 'Confirm Payment' }).click();
      await owner.page.getByRole('button', { name: 'Submit' }).click();
      await expect(
        owner.page.getByRole('heading', { name: 'Verification & Support' }),
      ).toBeVisible();
      await expect(
        toastTitle(owner.page, /Payment claim submitted for verification/),
      ).toBeVisible();

      // 3. Direct link opens the pending order in History where owner can cancel it
      const historyLink = owner.page.getByRole('link', {
        name: /View order in History/,
      });
      await expect(historyLink).toBeVisible();
      await historyLink.click();
      await owner.page
        .getByRole('dialog')
        .getByRole('button', { name: /Cancel pending order/ })
        .click();
      await owner.page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Confirm cancellation' })
        .click();
      await expect(owner.page.getByRole('dialog')).toBeHidden();
      await expect(
        toastTitle(owner.page, 'Pending order cancelled.'),
      ).toBeVisible();

      // 4. Checkout form returns after cancellation
      await owner.page.getByRole('tab', { name: /^Checkout/ }).click();
      await expect(
        owner.page.getByRole('button', { name: /Confirm Payment/ }),
      ).toBeVisible();
    } finally {
      await wedding.cleanup();
      await owner.cleanup();
    }
  });
});
