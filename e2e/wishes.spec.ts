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

    await expect(
      page.getByText('Burst protection active — 1 Wish waiting for review'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Review pending (1)' }).click();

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
    await publishedCard
      .getByLabel('Couple reply')
      .fill('Thank you so much for celebrating with us!');
    await publishedCard.getByRole('button', { name: 'Save reply' }).click();
    await expect(
      page.locator('[data-slot="toast-title"]', {
        hasText: 'Couple reply saved.',
      }),
    ).toBeVisible();

    await page.goto(fixture.home);
    await expect(
      page
        .locator('.tw-wishes:visible')
        .getByText('Thank you so much for celebrating with us!'),
    ).toBeVisible();

    await page.goto(wishesUrl);
    await publishedCard.getByRole('button', { name: 'Hide' }).click();
    await expect(
      page.locator('[data-slot="toast-title"]', { hasText: 'Wish hidden.' }),
    ).toBeVisible();

    await page.goto(fixture.home);
    await expect(
      page.locator('.tw-wishes:visible').getByText('Burst Guest 21'),
    ).toHaveCount(0);

    await page.goto(wishesUrl);
    await page.getByRole('tab', { name: /Hidden/ }).click();
    const hiddenCard = page.locator('[data-slot="card"]', {
      hasText: 'Burst Guest 21',
    });
    await hiddenCard.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.getByRole('button', { name: 'Delete Wish' }).click();
    await expect(
      page.locator('[data-slot="toast-title"]', { hasText: 'Wish deleted.' }),
    ).toBeVisible();
    await expect(hiddenCard).toHaveCount(0);
  } finally {
    await page.close();
    await fixture.cleanup();
  }
});

test('Dashboard Wishes: wishes_require_approval and wishes_token_only toggles reflect immediately on published Wedding', async ({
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
  });

  try {
    const wishesUrl = `/dashboard/weddings/${fixture.weddingId}/wishes`;

    // Warm the published Wedding page cache before toggling settings.
    await page.goto(fixture.home);
    const liveWishes = page.locator('.tw-wishes:visible');
    await expect(liveWishes.locator('.tw-wishes-form')).toBeVisible();

    // Enable wishes_require_approval in Dashboard and verify immediate pending behavior.
    await page.goto(wishesUrl);
    await page.getByRole('tab', { name: 'Settings' }).click();
    const approvalSwitch = page.getByRole('switch', {
      name: /Require approval before publishing/i,
    });
    await approvalSwitch.click();
    await expect(approvalSwitch).toHaveAttribute('aria-checked', 'true');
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

    await page.goto(wishesUrl);
    await page.getByRole('tab', { name: /Pending Approval/ }).click();
    await expect(
      page.locator('[data-slot="card"]', { hasText: 'Moderated Guest' }),
    ).toBeVisible();

    // Enable wishes_token_only and verify immediate updateTag effect on published page.
    await page.getByRole('tab', { name: 'Settings' }).click();
    const tokenOnlySwitch = page.getByRole('switch', {
      name: /Require RSVP Token to post/i,
    });
    await tokenOnlySwitch.click();
    await expect(tokenOnlySwitch).toHaveAttribute('aria-checked', 'true');
    await expect(
      page.locator('[data-slot="toast-title"]', {
        hasText: 'Wishes settings updated.',
      }),
    ).toBeVisible();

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
