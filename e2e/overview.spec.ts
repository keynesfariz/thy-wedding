import { expect } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { test } from './runtime';
import {
  randomToken,
  seedOwnerSession,
  seedSlice5Wedding,
  stubExternalNetwork,
} from './slice5-fixture';

test('Wedding Overview: offline blockers, published link & clipboard fallback, deep-linked metrics, and mobile layout', async ({
  page,
  baseURL,
}) => {
  await stubExternalNetwork(page);
  const ownerUserId = await seedOwnerSession(page, baseURL!);
  const fixture = await seedSlice5Wedding({
    ownerUserId,
    smartRsvpEnabled: true,
    withGuest: false,
    seedWishesCount: 2,
  });
  const db = createSupabaseAdminClient();
  const overviewUrl = `/dashboard/weddings/${fixture.weddingId}`;

  try {
    // 1. Offline draft state with unpaid base + missing design + pinned future Event
    await db
      .from('weddings')
      .update({
        status: 'draft',
        is_paid: false,
        published_design_version_id: null,
        primary_countdown_occasion_id: fixture.ceremonyId,
      })
      .eq('id', fixture.weddingId)
      .throwOnError();

    await page.goto(overviewUrl);
    const main = page.getByRole('main');

    await expect(
      main.getByRole('heading', { name: 'Overview', level: 1 }),
    ).toBeVisible();
    await expect(main.getByText(`/wedding/${fixture.slug}`)).toBeVisible();
    await expect(main.getByText('Offline')).toBeVisible();
    await expect(
      main.getByRole('link', { name: new RegExp(`/wedding/${fixture.slug}`) }),
    ).toHaveCount(0);
    await expect(main.getByRole('button', { name: 'Copy link' })).toHaveCount(
      0,
    );

    // Pinned future Event countdown is visible
    await expect(main.getByText('Ceremony')).toBeVisible();

    // No duplicate sidebar resources or header Preview inside main
    await expect(main.getByText('AI Credits')).toHaveCount(0);
    await expect(main.getByText('Storage')).toHaveCount(0);
    await expect(main.getByRole('link', { name: /Preview/i })).toHaveCount(0);

    // Each publish blocker is listed once with a fix link, distinct from Optional setup
    await expect(main.getByText('Required to publish')).toBeVisible();
    await expect(main.getByText('Optional setup')).toBeVisible();
    await expect(
      main.getByRole('link', { name: 'Go to Billing & Features' }),
    ).toHaveAttribute('href', `${overviewUrl}/billing`);
    await expect(
      main.getByRole('link', { name: 'Open Designs' }),
    ).toHaveAttribute('href', `${overviewUrl}/designs`);
    await expect(
      main.getByRole('button', { name: 'Publish Live' }),
    ).toBeDisabled();

    // Genuine zeroes shown for enabled Smart RSVP features
    const metricsNav = main.getByRole('navigation', {
      name: 'Wedding metrics',
    });
    await expect(
      metricsNav.getByRole('link', { name: /Guest parties.*0/i }),
    ).toHaveAttribute('href', `${overviewUrl}/guests`);
    await expect(
      metricsNav.getByRole('link', { name: /Attending people.*0/i }),
    ).toHaveAttribute('href', `${overviewUrl}/guests?status=attending`);
    await expect(
      metricsNav.getByRole('link', { name: /Awaiting RSVP.*0/i }),
    ).toHaveAttribute('href', `${overviewUrl}/guests?status=pending`);
    await expect(
      metricsNav.getByRole('link', { name: /Approved Wishes.*2/i }),
    ).toHaveAttribute('href', `${overviewUrl}/wishes`);

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    await db
      .from('weddings')
      .update({ wishes_require_approval: true, partners: [] })
      .eq('id', fixture.weddingId)
      .throwOnError();
    await page.reload();
    await expect(
      main.getByRole('link', { name: 'Edit Couple' }),
    ).toHaveAttribute('href', `${overviewUrl}/partners`);
    await expect(
      metricsNav.getByRole('link', { name: /Wishes awaiting approval.*0/i }),
    ).toHaveAttribute('href', `${overviewUrl}/wishes?queue=pending`);

    // 2. Seed partial & declined Guests + pending Wish, verify counts & deep links
    const attendingGuestId = crypto.randomUUID();
    const awaitingGuestId = crypto.randomUUID();
    const declinedGuestId = crypto.randomUUID();

    await db
      .from('guests')
      .insert([
        {
          id: attendingGuestId,
          wedding_id: fixture.weddingId,
          display_name: 'Nadia & Family',
          rsvp_token: randomToken(),
        },
        {
          id: awaitingGuestId,
          wedding_id: fixture.weddingId,
          display_name: 'Rafi Pratama',
          rsvp_token: randomToken(),
        },
        {
          id: declinedGuestId,
          wedding_id: fixture.weddingId,
          display_name: 'Tono Wijaya',
          rsvp_token: randomToken(),
        },
      ])
      .throwOnError();

    await db
      .from('guest_occasion_rsvps')
      .insert([
        {
          wedding_id: fixture.weddingId,
          guest_id: attendingGuestId,
          occasion_id: fixture.ceremonyId,
          max_pax: 3,
          status: 'attending',
          attending_pax: 2,
          responded_at: new Date().toISOString(),
        },
        {
          wedding_id: fixture.weddingId,
          guest_id: attendingGuestId,
          occasion_id: fixture.dinnerId,
          max_pax: 2,
          status: 'pending',
        },
        {
          wedding_id: fixture.weddingId,
          guest_id: awaitingGuestId,
          occasion_id: fixture.ceremonyId,
          max_pax: 2,
          status: 'declined',
          responded_at: new Date().toISOString(),
        },
        {
          wedding_id: fixture.weddingId,
          guest_id: awaitingGuestId,
          occasion_id: fixture.dinnerId,
          max_pax: 2,
          status: 'pending',
        },
        {
          wedding_id: fixture.weddingId,
          guest_id: declinedGuestId,
          occasion_id: fixture.ceremonyId,
          max_pax: 1,
          status: 'declined',
          responded_at: new Date().toISOString(),
        },
      ])
      .throwOnError();

    await db
      .from('wishes')
      .insert({
        wedding_id: fixture.weddingId,
        author_name: 'Sari',
        message: 'Wishing you a joyful wedding day!',
        moderation_status: 'pending',
      })
      .throwOnError();

    // 3. Make Wedding ready to publish, publish live, check visible checks & links
    const designId = crypto.randomUUID();
    const designVersionId = crypto.randomUUID();
    await db
      .from('designs')
      .insert({
        id: designId,
        wedding_id: fixture.weddingId,
        kind: 'community',
        name: 'Overview Ready Design',
      })
      .throwOnError();
    await db
      .from('design_versions')
      .insert({
        id: designVersionId,
        design_id: designId,
        version_number: 1,
        source: 'manual',
        tokens_json: {},
        sanitized_css: '#tw-hero { color: inherit; }',
        sanitizer_version: 'test',
      })
      .throwOnError();
    await db
      .from('designs')
      .update({ current_version_id: designVersionId })
      .eq('id', designId)
      .throwOnError();
    await db
      .from('weddings')
      .update({
        is_paid: true,
        wishes_require_approval: false,
        partners: [{ full_name: 'Ari' }, { full_name: 'Lee' }],
        published_design_version_id: designVersionId,
      })
      .eq('id', fixture.weddingId)
      .throwOnError();

    await page.reload();
    await page.getByRole('button', { name: 'Publish Live' }).click();
    const unpublish = main.getByRole('button', { name: 'Unpublish Wedding' });
    await expect(unpublish).toBeVisible();
    await expect(
      main.getByRole('button', { name: /Completed checks/i }),
    ).toHaveCount(0);
    await expect(main.getByText('Published Design Version')).toBeVisible();
    await expect(main.getByText('Primary Event')).toBeVisible();
    await expect(main.getByText('Couple details')).toBeVisible();
    await unpublish.press('Enter');
    const confirmation = page.getByRole('alertdialog', {
      name: 'Unpublish this wedding?',
    });
    await confirmation.getByRole('button', { name: 'Cancel' }).click();
    await expect(unpublish).toBeFocused();
    await expect(main.getByText('Base payment verified')).toBeVisible();

    // Published link opens in a new tab with separate Copy link + manual clipboard fallback
    const publicLink = main.getByRole('link', {
      name: new RegExp(`/wedding/${fixture.slug}.*opens in a new tab`, 'i'),
    });
    await expect(publicLink).toHaveAttribute(
      'href',
      `/wedding/${fixture.slug}`,
    );
    await expect(publicLink).toHaveAttribute('target', '_blank');

    // Force clipboard failure to verify manual fallback
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: () => Promise.reject(new Error('Blocked')),
        },
        configurable: true,
      });
    });
    await main.getByRole('button', { name: 'Copy link' }).click();
    const fallbackInput = main.getByRole('textbox', { name: 'Invitation URL' });
    await expect(fallbackInput).toBeVisible();
    await expect(fallbackInput).toHaveValue(
      `${baseURL}/wedding/${fixture.slug}`,
    );

    // Verify metric counts and deep-link navigation to Guests & Wishes
    await expect(
      metricsNav.getByRole('link', { name: /Guest parties.*3/i }),
    ).toBeVisible();
    await expect(
      metricsNav.getByRole('link', { name: /Attending people.*2/i }),
    ).toBeVisible();

    const awaitingLink = metricsNav.getByRole('link', {
      name: /Awaiting RSVP.*1/i,
    });
    await awaitingLink.click();
    await expect(page).toHaveURL(
      new RegExp(`${overviewUrl}/guests\\?status=pending$`),
    );
    await expect(
      page.getByRole('table').getByText('Rafi Pratama'),
    ).toBeVisible();

    await page.goto(overviewUrl);
    await main
      .getByRole('navigation', { name: 'Wedding metrics' })
      .getByRole('link', { name: /Wishes awaiting approval.*1/i })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`${overviewUrl}/wishes\\?queue=pending$`),
    );
    await expect(
      page.getByRole('region', { name: 'Wish details' }).getByText('Sari'),
    ).toBeVisible();

    // 4. Mobile width wrapping with zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(overviewUrl);
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    await expect(
      main.getByRole('heading', { name: 'Ari & Lee' }),
    ).toBeVisible();
    await page.goto(`${overviewUrl}/settings`);
    await page.getByRole('tab', { name: 'Danger Zone' }).click();
    await unpublish.click();
    await confirmation.getByRole('button', { name: 'Cancel' }).click();
    await page.goto(overviewUrl);
    await unpublish.click();
    await confirmation
      .getByRole('button', { name: 'Confirm Unpublish' })
      .click();
    await expect(main.getByText('Offline')).toBeVisible();
    await expect(
      main.getByRole('button', { name: 'Publish Live' }),
    ).toBeEnabled();
  } finally {
    await fixture.cleanup();
  }
});
