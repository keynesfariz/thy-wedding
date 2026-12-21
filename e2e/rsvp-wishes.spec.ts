import { expect, type Page } from '@playwright/test';
import { test } from './runtime';
import {
  nextTestIp,
  seedSlice5Wedding,
  stubExternalNetwork,
} from './slice5-fixture';

async function assertNoHorizontalOverflow(page: Page) {
  const hasOverflow = await page.evaluate(() => {
    const root = document.querySelector('.tw-invitation-root');
    const targets = root
      ? [document.documentElement, root]
      : [document.documentElement];
    return targets.some((el) => el.scrollWidth > el.clientWidth + 1);
  });
  expect(hasOverflow).toBe(false);
}

async function openCoverAndCheckNav(
  page: Page,
  home: string,
  inviteToken: string,
  viewportWidth: number,
) {
  const query = `?invite=${inviteToken}`;
  await page.goto(`${home}${query}`);
  await expect(page.locator('.tw-cover-guest-name:visible')).toHaveText(
    'Guest Ada',
  );
  await page.getByRole('button', { name: 'Open Invitation' }).click();
  await expect(page.locator('#tw-cover:visible')).toHaveCount(0);

  await page.reload();
  await expect(page.locator('#tw-cover:visible')).toHaveCount(0);
  await assertNoHorizontalOverflow(page);

  const nav = page.locator('#tw-nav:visible');
  const routeMarkers: [string, string][] = [
    ['/events', 'Secret dinner'],
    ['/rsvp', 'Guest Ada'],
    ['/gifts', '12345678'],
    ['/faq', 'Secret dinner details?'],
  ];
  for (const [suffix, marker] of routeMarkers) {
    if (viewportWidth === 390) {
      await nav.getByRole('button').click();
    }
    const href = `${home}${suffix}${query}`;
    await nav.locator(`.tw-nav-link[href="${href}"]`).click();
    await expect(page).toHaveURL(href);
    await expect(
      page.locator('.tw-invitation-root:visible').getByText(marker).first(),
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);
  }
}

async function verifyVisibilityAndHeaders(
  page: Page,
  home: string,
  inviteToken: string,
) {
  const publicRes = await page.request.get(`${home}/faq`);
  expect(publicRes.status()).toBe(200);
  expect(publicRes.headers()['referrer-policy']).toBe('no-referrer');
  expect(publicRes.headers()['x-robots-tag']).toBeUndefined();
  const publicHtml = await publicRes.text();
  expect(publicHtml).toContain('General details?');
  expect(publicHtml).not.toContain('Secret dinner');

  const inviteRes = await page.request.get(
    `${home}/events?invite=${inviteToken}`,
  );
  expect(inviteRes.status()).toBe(200);
  expect(inviteRes.headers()['referrer-policy']).toBe('no-referrer');
  expect(inviteRes.headers()['x-robots-tag']).toBe('noindex, nofollow');
  const inviteHtml = await inviteRes.text();
  expect(inviteHtml).toContain('Secret dinner');
  expect(inviteHtml).not.toContain('Hidden brunch');
}

async function submitMultiPaxRsvp(page: Page, home: string, token: string) {
  await page.goto(`${home}/rsvp?invite=${token}`);
  await assertNoHorizontalOverflow(page);

  const form = page.locator('.tw-rsvp-form:visible');
  const ceremony = form.locator('section.tw-rsvp-occasion-card', {
    hasText: 'Ceremony',
  });
  const dinner = form.locator('section.tw-rsvp-occasion-card', {
    hasText: 'Secret dinner',
  });

  await ceremony.getByRole('button', { name: 'Attending' }).click();
  await ceremony
    .getByRole('button', { name: 'Increase guests for Ceremony' })
    .click();
  await expect(
    ceremony.locator('.tw-rsvp-pax-row .tw-stepper-value'),
  ).toHaveText('2');
  await expect(ceremony.getByText('2 meals remaining')).toBeVisible();

  await ceremony.getByRole('button', { name: 'Add Beef Rendang' }).click();
  await ceremony.getByRole('button', { name: 'Add Vegetarian Pasta' }).click();
  await expect(ceremony.getByText('All meals selected')).toBeVisible();
  await expect(
    ceremony.getByRole('button', { name: 'Add Beef Rendang' }),
  ).toBeDisabled();

  await ceremony
    .getByLabel('Dietary notes or allergies (optional)')
    .fill('No peanuts please');

  await dinner.getByRole('button', { name: 'Unable to join us' }).click();
  await form.getByRole('button', { name: 'Save RSVP' }).click();
  await expect(form.getByRole('status')).toContainText(
    'Your RSVP has been saved',
  );

  await page.reload();
  const reloadedForm = page.locator('.tw-rsvp-form:visible');
  const reloadedCeremony = reloadedForm.locator(
    'section.tw-rsvp-occasion-card',
    { hasText: 'Ceremony' },
  );
  const reloadedDinner = reloadedForm.locator('section.tw-rsvp-occasion-card', {
    hasText: 'Secret dinner',
  });
  await expect(
    reloadedCeremony.locator('.tw-rsvp-pax-row .tw-stepper-value'),
  ).toHaveText('2');
  await expect(
    reloadedCeremony.getByLabel('Dietary notes or allergies (optional)'),
  ).toHaveValue('No peanuts please');
  await expect(
    reloadedDinner.getByRole('button', { name: 'Unable to join us' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    reloadedForm.getByRole('button', { name: 'Update RSVP' }),
  ).toBeVisible();
}

async function editToSinglePaxAndVerifyInvalidNotice(page: Page, home: string) {
  const form = page.locator('.tw-rsvp-form:visible');
  const ceremony = form.locator('section.tw-rsvp-occasion-card', {
    hasText: 'Ceremony',
  });
  await ceremony
    .getByRole('button', { name: 'Decrease guests for Ceremony' })
    .click();
  await expect(ceremony.getByText('Choose one meal option')).toBeVisible();
  await ceremony.getByRole('radio', { name: 'Vegetarian Pasta' }).click();
  await form.getByRole('button', { name: 'Update RSVP' }).click();
  await expect(form.getByRole('status')).toContainText(
    'Your RSVP has been saved',
  );

  await page.reload();
  await expect(
    page
      .locator('.tw-rsvp-form:visible section.tw-rsvp-occasion-card', {
        hasText: 'Ceremony',
      })
      .getByRole('radio', { name: 'Vegetarian Pasta' }),
  ).toBeChecked();

  await page.goto(`${home}/rsvp?invite=InvalidToken1`);
  await expect(page.locator('.tw-rsvp-token-notice:visible')).toContainText(
    'Please open your personal invitation link',
  );
}

async function verifyDeadlineReadOnlyLock(page: Page) {
  const locked = await seedSlice5Wedding({
    rsvpDeadline: '2020-01-01T00:00:00Z',
    seedLockedResponse: true,
  });
  await page.goto(`${locked.home}/rsvp?invite=${locked.inviteToken}`);
  const form = page.locator('.tw-rsvp-form:visible');
  await expect(form.getByRole('status')).toContainText(
    'The RSVP deadline has passed',
  );
  await expect(form.getByRole('button', { name: /RSVP/ })).toHaveCount(0);
  await expect(form).toContainText('Vegetarian Pasta × 1');
  await expect(form).toContainText('No peanuts please');
  await assertNoHorizontalOverflow(page);
  return locked.cleanup;
}

async function exerciseLiveHomeWishes(page: Page, home: string, token: string) {
  await page.goto(`${home}?invite=${token}`);
  await assertNoHorizontalOverflow(page);

  const wishes = page.locator('.tw-wishes:visible');
  const authorInput = wishes.getByLabel('Your name');
  await expect(authorInput).toHaveValue('Guest Ada');
  await expect(authorInput).toHaveAttribute('readonly', '');

  await expect(wishes.locator('.tw-wish-card')).toHaveCount(15);
  await expect(wishes.getByText('From the couple')).toBeVisible();
  await expect(wishes.getByText('Thank you dearly!')).toBeVisible();

  await wishes
    .getByLabel('Your wish')
    .fill('Wishing Ari and Lee endless joy together!');
  await page.waitForTimeout(1600);
  await wishes.getByRole('button', { name: 'Send wish' }).click();

  const newestWish = wishes.locator('.tw-wish-card').first();
  await expect(newestWish).toContainText('Guest Ada');
  await expect(newestWish).toContainText(
    'Wishing Ari and Lee endless joy together!',
  );
  await expect(newestWish.locator('.tw-wish-badge')).toHaveText('Attending');
  await expect(newestWish).not.toContainText('Secret dinner');

  const loadMore = wishes.getByRole('button', { name: 'Load more wishes' });
  await expect(loadMore).toBeVisible();
  await loadMore.click();
  await expect(wishes.locator('.tw-wish-card')).toHaveCount(17);
  await expect(loadMore).toHaveCount(0);
  await assertNoHorizontalOverflow(page);
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test.describe(`Journey 3 (${viewport.width}x${viewport.height})`, () => {
    test.use({ viewport });

    test('multi-page invite gating, Smart RSVP lifecycle, and live Wishes guestbook', async ({
      page,
    }) => {
      await stubExternalNetwork(page);
      await page.setExtraHTTPHeaders({ 'x-forwarded-for': nextTestIp() });

      const fixture = await seedSlice5Wedding({ seedWishesCount: 16 });
      let cleanupLocked: (() => Promise<void>) | undefined;
      try {
        await verifyVisibilityAndHeaders(
          page,
          fixture.home,
          fixture.inviteToken,
        );
        await openCoverAndCheckNav(
          page,
          fixture.home,
          fixture.inviteToken,
          viewport.width,
        );
        await submitMultiPaxRsvp(page, fixture.home, fixture.inviteToken);
        await editToSinglePaxAndVerifyInvalidNotice(page, fixture.home);
        cleanupLocked = await verifyDeadlineReadOnlyLock(page);
        await exerciseLiveHomeWishes(page, fixture.home, fixture.inviteToken);
      } finally {
        await page.close();
        await cleanupLocked?.();
        await fixture.cleanup();
      }
    });
  });
}
