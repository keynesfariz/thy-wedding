import { expect, type APIRequestContext } from '@playwright/test';
import { test } from './runtime';
import {
  nextTestIp,
  seedOwnerSession,
  seedSlice5Wedding,
  stubExternalNetwork,
} from './slice5-fixture';

async function triggerTokenlessBurst(request: APIRequestContext, slug: string) {
  const mountedAt = Date.now() - 5000;
  let lastStatus: string | undefined;

  for (let i = 1; i <= 21; i++) {
    const response = await request.post('/api/guest/wishes', {
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': nextTestIp(),
      },
      data: {
        slug,
        locale: 'en',
        authorName: `Burst Guest ${i}`,
        message: `Burst celebration message number ${i} for the couple!`,
        website: '',
        clientMountedAtMs: mountedAt,
      },
    });
    expect(response.status(), `wish #${i}`).toBe(201);
    const body = (await response.json()) as { status?: string };
    lastStatus = body.status;
    if (i <= 20) expect(body.status).toBe('approved');
  }

  expect(lastStatus).toBe('pending');
}

test('Dashboard Wishes: burst quarantine banner, moderation, reply & immediate live reflection', async ({
  page,
  request,
  baseURL,
}) => {
  await stubExternalNetwork(page);
  const ownerUserId = await seedOwnerSession(page, baseURL!);
  const fixture = await seedSlice5Wedding({
    ownerUserId,
    smartRsvpEnabled: true,
    withGuest: false,
  });

  try {
    await triggerTokenlessBurst(request, fixture.slug);

    const wishesUrl = `/dashboard/weddings/${fixture.weddingId}/wishes`;
    await page.goto(wishesUrl);

    await expect(page.getByRole('tab')).toHaveCount(3);
    await expect(
      page.getByText('Burst protection active — 1 Wish waiting for review'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Review pending (1)' }).click();
    await expect(page).toHaveURL(/\?queue=pending$/);

    const quarantinedCard = page.locator('[data-slot="card"]', {
      hasText: 'Burst Guest 21',
    });
    await expect(quarantinedCard).toBeVisible();
    await quarantinedCard.getByRole('button', { name: 'Approve' }).click();
    await expect(
      page.locator('[data-slot="toast-title"]', { hasText: 'Wish published.' }),
    ).toBeVisible();

    await page.goto(fixture.home);
    const liveWishes = page.locator('.tw-wishes:visible');
    await expect(liveWishes.getByText('Burst Guest 21')).toBeVisible();
    await expect(
      liveWishes.getByText(
        'Burst celebration message number 21 for the couple!',
      ),
    ).toBeVisible();

    await page.goto(wishesUrl);
    const publishedCard = page.locator('[data-slot="card"]', {
      hasText: 'Burst Guest 21',
    });
    await publishedCard.getByRole('button', { name: 'Reply' }).click();
    const composer = page.getByRole('dialog', {
      name: 'Reply to Burst Guest 21',
    });
    await composer
      .getByLabel('Couple reply')
      .fill('Thank you so much for celebrating with us!');
    await composer.getByRole('button', { name: 'Save reply' }).click();
    await expect(composer).toBeHidden();
    await expect(publishedCard.getByRole('note')).toContainText(
      'Thank you so much for celebrating with us!',
    );
    await expect(
      page.locator('[data-slot="toast-title"]', {
        hasText: 'Couple reply saved.',
      }),
    ).toBeVisible();

    await publishedCard.getByRole('button', { name: 'Edit reply' }).click();
    await expect(composer.getByLabel('Couple reply')).toHaveValue(
      'Thank you so much for celebrating with us!',
    );
    await composer
      .getByLabel('Couple reply')
      .fill('So grateful you could join us!');
    await composer.getByRole('button', { name: 'Save reply' }).click();
    await expect(publishedCard.getByRole('note')).toContainText(
      'So grateful you could join us!',
    );
    await page.goto(fixture.home);
    await expect(
      page
        .locator('.tw-wishes:visible')
        .getByText('So grateful you could join us!'),
    ).toBeVisible();

    await page.goto(wishesUrl);
    await publishedCard.getByRole('button', { name: 'Hide wish' }).click();
    await expect(
      page.locator('[data-slot="toast-title"]', { hasText: 'Wish hidden.' }),
    ).toBeVisible();

    await page.goto(fixture.home);
    await expect(
      page.locator('.tw-wishes:visible').getByText('Burst Guest 21'),
    ).toHaveCount(0);

    await page.goto(wishesUrl);
    await page.getByRole('tab', { name: /Hidden/ }).click();
    await expect(page).toHaveURL(/\?queue=hidden$/);
    const hiddenCard = page.locator('[data-slot="card"]', {
      hasText: 'Burst Guest 21',
    });
    await hiddenCard.getByRole('button', { name: 'Delete wish' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete Wish' })
      .click();
    await expect(
      page.locator('[data-slot="toast-title"]', { hasText: 'Wish deleted.' }),
    ).toBeVisible();
    await expect(hiddenCard).toHaveCount(0);
  } finally {
    await page.close();
    await fixture.cleanup();
  }
});

test('Dashboard Wishes: moderation settings sheet, deep-linked queue, focus/scroll preservation & live reflection', async ({
  page,
  request,
  baseURL,
}) => {
  await stubExternalNetwork(page);
  const ownerUserId = await seedOwnerSession(page, baseURL!);
  const fixture = await seedSlice5Wedding({
    ownerUserId,
    smartRsvpEnabled: true,
    withGuest: true,
    seedWishesCount: 16,
  });

  try {
    const wishesUrl = `/dashboard/weddings/${fixture.weddingId}/wishes`;

    // Warm the published Wedding page cache before toggling settings.
    await page.goto(fixture.home);
    const liveWishes = page.locator('.tw-wishes:visible');
    await expect(liveWishes.locator('.tw-wishes-form')).toBeVisible();

    // Open Moderation Settings sheet and enable wishes_require_approval.
    await page.goto(wishesUrl);
    await expect(page.getByRole('tab')).toHaveCount(3);

    const search = page.getByRole('searchbox', { name: 'Search queue' });
    await search.fill('number 1');
    const detail = page.getByRole('region', { name: 'Wish details' });
    await expect(detail).toContainText('Well Wisher 16');
    await detail.getByRole('button', { name: 'Next wish' }).click();
    await expect(detail).toContainText('Well Wisher 15');
    await detail.getByRole('button', { name: 'Previous wish' }).click();
    await expect(detail).toContainText('Well Wisher 16');
    const row = page.getByRole('button', { name: /Well Wisher 12/ });
    await row.click();
    await expect(row).toHaveAttribute('aria-pressed', 'true');
    await expect(detail).toContainText('Well Wisher 12');
    await search.clear();
    await page.evaluate(() => window.scrollTo(0, 500));
    await expect(
      detail.getByRole('button', { name: 'Previous wish' }),
    ).toBeInViewport({ ratio: 1 });
    expect((await detail.boundingBox())!.y).toBeGreaterThanOrEqual(56);
    const settingsTrigger = page.getByRole('button', {
      name: 'Display & page settings',
      exact: true,
    });
    await settingsTrigger.click();

    const sheet = page.getByRole('dialog', { name: 'Wishes settings' });
    await expect(sheet).toBeVisible();

    await expect(sheet.getByLabel('Wishes display title')).toBeVisible();
    const viewportWidth = page.viewportSize()?.width ?? 1280;
    if (viewportWidth < 640) {
      const box = await sheet.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(viewportWidth - 2);
    }

    const approvalSwitch = sheet.getByRole('switch', {
      name: /Require approval before publishing/i,
    });
    await approvalSwitch.click();
    await expect(approvalSwitch).toHaveAttribute('aria-checked', 'true');
    await sheet.getByRole('button', { name: 'Save settings' }).click();
    await expect(sheet).toBeHidden();
    await expect(settingsTrigger).toBeFocused();
    await expect(
      page.locator('[data-slot="toast-title"]', {
        hasText: 'Wishes settings updated.',
      }),
    ).toBeVisible();

    const pendingPost = await request.post('/api/guest/wishes', {
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': nextTestIp(),
      },
      data: {
        slug: fixture.slug,
        locale: 'en',
        authorName: 'Moderated Guest',
        message: 'Warm wishes awaiting couple approval!',
        website: '',
        clientMountedAtMs: Date.now() - 5000,
      },
    });
    expect(pendingPost.status()).toBe(201);
    expect(((await pendingPost.json()) as { status?: string }).status).toBe(
      'pending',
    );

    await page.goto(fixture.home);
    await expect(
      page.locator('.tw-wishes:visible').getByText('Moderated Guest'),
    ).toHaveCount(0);

    // Deep-link directly to the Pending Approval queue.
    await page.goto(`${wishesUrl}?queue=pending`);
    const pendingTab = page.getByRole('tab', { name: /Pending Approval/ });
    await expect(pendingTab).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.locator('[data-slot="card"]', { hasText: 'Moderated Guest' }),
    ).toBeVisible();

    // Open Settings sheet from Pending Approval, enable personal-link requirement, and verify queue + focus preservation.
    await settingsTrigger.click();
    await expect(sheet).toBeVisible();
    const tokenOnlySwitch = sheet.getByRole('switch', {
      name: /Require personal invitation link/i,
    });
    await tokenOnlySwitch.click();
    await expect(tokenOnlySwitch).toHaveAttribute('aria-checked', 'true');
    await sheet.getByRole('button', { name: 'Save settings' }).click();
    await expect(sheet).toBeHidden();
    await expect(pendingTab).toHaveAttribute('aria-selected', 'true');
    await expect(settingsTrigger).toBeFocused();
    await expect(
      page.locator('[data-slot="toast-title"]', {
        hasText: 'Wishes settings updated.',
      }),
    ).toBeVisible();

    // Scroll down on Published queue, open/dismiss Settings with Escape, and verify scroll + focus return.
    await page.getByRole('tab', { name: /Published/ }).click();
    await page.evaluate(() => window.scrollTo(0, 320));
    const scrollBefore = await page.evaluate(() => window.scrollY);
    await settingsTrigger.evaluate((el) =>
      (el as HTMLElement).focus({ preventScroll: true }),
    );
    await settingsTrigger.press('Enter');
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(settingsTrigger).toBeFocused();
    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(Math.abs(scrollAfter - scrollBefore)).toBeLessThanOrEqual(4);

    // Verify immediate updateTag effect on published Wedding.
    await page.goto(fixture.home);
    const gatedWishes = page.locator('.tw-wishes:visible');
    await expect(gatedWishes.locator('.tw-wishes-token-notice')).toBeVisible();
    await expect(gatedWishes.locator('.tw-wishes-form')).toHaveCount(0);

    // Verified RSVP Token holder still sees the Wish composer.
    await page.goto(`${fixture.home}?invite=${fixture.inviteToken}`);
    const invitedWishes = page.locator('.tw-wishes:visible');
    await expect(invitedWishes.locator('.tw-wishes-form')).toBeVisible();
    await expect(invitedWishes.locator('input[name="authorName"]')).toHaveValue(
      'Guest Ada',
    );
  } finally {
    await page.close();
    await fixture.cleanup();
  }
});
