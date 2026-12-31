import { toastTitle } from './toast';
import { existsSync } from 'node:fs';
import { expect } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const uuid = () => crypto.randomUUID();

test('General Settings Show Countdown toggle hides pin actions and retains future pin (#130)', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/events');

  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 8000 });
  const backToEvents = () =>
    page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Events', exact: true })
      .click({ timeout: 8000 });

  await click('Add event');
  await page.getByLabel(/^Event title/).fill('Reception');
  await page.getByLabel(/^Start date/).fill('2031-06-15');
  await page.getByLabel(/^Start time/).fill('18:00');
  await click('Create event');
  await expect(toastTitle(page, 'Reception created.')).toBeVisible();
  await backToEvents();

  const row = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: 'Edit Reception', exact: true }),
  });
  await row.getByRole('button', { name: /Pin countdown/i }).click();
  await expect(
    row.getByRole('button', { name: /Clear countdown/i }),
  ).toBeVisible();

  await click('General Settings');
  await page.getByRole('tab', { name: 'Countdown' }).click();
  const toggle = page.getByRole('switch', { name: 'Show Countdown' });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await toggle.click();
  await expect(
    toastTitle(page, 'Countdown hidden for everyone.'),
  ).toBeVisible();

  await backToEvents();
  await expect(
    page.getByRole('button', { name: /Pin countdown|Clear countdown/i }),
  ).toHaveCount(0);

  await click('General Settings');
  await page.getByRole('tab', { name: 'Countdown' }).click();
  await page.getByRole('switch', { name: 'Show Countdown' }).click();
  await expect(
    toastTitle(page, 'Countdown shown on your wedding.'),
  ).toBeVisible();

  await backToEvents();
  await expect(
    row.getByRole('button', { name: /Clear countdown/i }),
  ).toBeVisible();
});

test('Reception and private After party countdown respects viewer access and clock transitions (#130, #96)', async ({
  browser,
}) => {
  const db = createSupabaseAdminClient();
  const weddingId = uuid();
  const receptionId = uuid();
  const afterPartyId = uuid();
  const guestId = uuid();
  const invite = uuid().replaceAll('-', '').slice(0, 12);
  const version = '019c0000-0000-7000-8000-000000000101';

  await db
    .from('weddings')
    .insert({
      id: weddingId,
      slug: weddingId,
      status: 'published',
      published_design_version_id: version,
      locale: 'en',
      default_timezone: 'Asia/Jakarta',
      opening_cover_enabled: false,
      partners: [
        { nickname: 'Ari', full_name: 'Ari', role_label: 'Partner' },
        { nickname: 'Lee', full_name: 'Lee', role_label: 'Partner' },
      ],
    })
    .throwOnError();

  await db
    .from('wedding_features')
    .insert([
      {
        wedding_id: weddingId,
        feature_key: 'hero',
        enabled: true,
        sort_order: 0,
        is_paid_feature: false,
        billing_status: 'free',
      },
      {
        wedding_id: weddingId,
        feature_key: 'countdown',
        enabled: true,
        sort_order: 1,
        is_paid_feature: false,
        billing_status: 'free',
      },
      {
        wedding_id: weddingId,
        feature_key: 'occasions',
        enabled: true,
        sort_order: 2,
        is_paid_feature: false,
        billing_status: 'free',
      },
    ])
    .throwOnError();

  await db
    .from('occasions')
    .insert([
      {
        id: receptionId,
        wedding_id: weddingId,
        title: 'Reception',
        visibility: 'public',
        start_at: '2031-06-15T11:00:00Z',
        end_at: '2031-06-15T13:00:00Z',
        sort_order: 0,
      },
      {
        id: afterPartyId,
        wedding_id: weddingId,
        title: 'After party',
        visibility: 'invite_only',
        start_at: '2031-06-15T14:00:00Z',
        end_at: '2031-06-15T16:00:00Z',
        sort_order: 1,
      },
    ])
    .throwOnError();

  await db
    .from('guests')
    .insert({
      id: guestId,
      wedding_id: weddingId,
      display_name: 'Invited Guest',
      rsvp_token: invite,
    })
    .throwOnError();

  await db
    .from('guest_occasion_rsvps')
    .insert([
      {
        wedding_id: weddingId,
        guest_id: guestId,
        occasion_id: receptionId,
        max_pax: 2,
      },
      {
        wedding_id: weddingId,
        guest_id: guestId,
        occasion_id: afterPartyId,
        max_pax: 2,
      },
    ])
    .throwOnError();

  const publicContext = await browser.newContext();
  const invitedContext = await browser.newContext();
  const publicPage = await publicContext.newPage();
  const invitedPage = await invitedContext.newPage();

  try {
    await publicPage.clock.setFixedTime(new Date('2031-06-15T10:59:50Z'));
    await invitedPage.clock.setFixedTime(new Date('2031-06-15T10:59:50Z'));

    await publicPage.goto(`/wedding/${weddingId}`);
    await invitedPage.goto(`/wedding/${weddingId}?invite=${invite}`);

    // No private event timing or title leaks to public viewer
    const publicHtml = await publicPage.content();
    expect(publicHtml).not.toContain('After party');
    expect(publicHtml).not.toContain('2031-06-15T14:00:00');

    const publicCountdown = publicPage
      .getByRole('main')
      .locator('#tw-countdown');
    const invitedCountdown = invitedPage
      .getByRole('main')
      .locator('#tw-countdown');

    await expect(publicCountdown).toBeVisible();
    await expect(invitedCountdown).toBeVisible();
    await expect(publicCountdown.locator('.tw-countdown-value')).toHaveText([
      '00',
      '00',
      '00',
      '10',
    ]);
    await expect(invitedCountdown.locator('.tw-countdown-value')).toHaveText([
      '00',
      '00',
      '00',
      '10',
    ]);

    // Advance 10s to exact Reception start: public vanishes, invited advances to After party (3h)
    await publicPage.clock.setFixedTime(new Date('2031-06-15T11:00:00Z'));
    await invitedPage.clock.setFixedTime(new Date('2031-06-15T11:00:00Z'));

    await expect(publicCountdown).toHaveCount(0);
    await expect(invitedCountdown).toBeVisible();
    await expect(invitedCountdown.locator('.tw-countdown-value')).toHaveText([
      '00',
      '03',
      '00',
      '00',
    ]);

    // Advance 3h to After party start: both timers vanish
    await invitedPage.clock.setFixedTime(new Date('2031-06-15T14:00:00Z'));
    await expect(invitedCountdown).toHaveCount(0);
  } finally {
    await publicContext.close();
    await invitedContext.close();
    await db.from('weddings').delete().eq('id', weddingId).throwOnError();
  }
});
