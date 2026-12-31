import { readFile } from 'node:fs/promises';
import { expect, type Page } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { test } from './runtime';
import {
  nextTestIp,
  randomToken,
  seedOwnerSession,
  seedSlice5Wedding,
  stubExternalNetwork,
} from './slice5-fixture';

const BASE62_12 = /^[A-Za-z0-9]{12}$/;

async function addAndEditGuest(page: Page) {
  await page.getByRole('button', { name: 'Add Guest' }).click();
  await page.getByLabel('Display Name').fill('Budi Santoso');
  await page.getByLabel('Phone (optional)').fill('08123456789');
  await page.getByLabel('Group Label (optional)').fill('Family');
  await page.getByRole('button', { name: 'Create Guest' }).click();

  const row = page.getByRole('row', { name: /Budi Santoso/ });
  await expect(row).toBeVisible();
  const initialToken = (await row.locator('code').textContent())?.trim() ?? '';
  expect(initialToken).toMatch(BASE62_12);

  await row.getByRole('button', { name: 'Edit Budi Santoso' }).click();
  await page.getByLabel('Display Name').fill('Budi Santoso & Family');
  await page.getByRole('button', { name: 'Save Changes' }).press('Enter');
  await expect(
    page.getByRole('row', { name: /Budi Santoso & Family/ }),
  ).toBeVisible();
  return initialToken;
}

async function verifyShareAndMarkSent(page: Page, token: string) {
  const row = page.getByRole('row', { name: /Budi Santoso & Family/ });
  const waLink = row.getByRole('link', {
    name: 'Send WhatsApp to Budi Santoso & Family',
  });
  const href = await waLink.getAttribute('href');
  expect(href).toContain('https://wa.me/628123456789?text=');
  expect(href).toContain(token);

  await row
    .getByRole('button', {
      name: 'Copy invite link for Budi Santoso & Family',
    })
    .press('Enter');
  await row.getByRole('button', { name: 'Mark Sent' }).press('Enter');
  await expect(row.getByRole('button', { name: 'Sent' })).toBeVisible();
}

async function importCsv(page: Page) {
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Import CSV' }).click();
  const csv = [
    'display_name,phone,group_label,Ceremony,Secret dinner',
    'Siti Rahma,081211122233,Office,2,yes',
    'Darma Putra,081244455566,all,1,',
    ',081299900000,Invalid,1,',
  ].join('\n');

  await page.locator('#csv-upload-input').setInputFiles({
    name: 'guests.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv, 'utf8'),
  });

  await expect(page.getByText('2 valid', { exact: true })).toBeVisible();
  await expect(
    page.getByText('1 errors (skipped)', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Import 2 Valid Guests' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await expect(page.getByRole('row', { name: /Siti Rahma/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Darma Putra/ })).toBeVisible();
}

async function verifyExport(page: Page) {
  await page.getByRole('button', { name: 'More actions' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: 'Export CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-guests-rsvp\.csv$/);
  const path = await download.path();
  expect(path).toBeTruthy();
  const exported = await readFile(path!, 'utf8');
  expect(exported).toContain('Budi Santoso & Family');
  expect(exported).toContain('Siti Rahma');
}

async function regenerateAndVerifyRevocation(
  page: Page,
  home: string,
  oldToken: string,
) {
  const row = page.getByRole('row', { name: /Budi Santoso & Family/ });
  await row
    .getByRole('button', {
      name: 'Regenerate RSVP Token for Budi Santoso & Family',
    })
    .click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Regenerate Token' }).click();

  await expect
    .poll(async () => (await row.locator('code').textContent())?.trim() ?? '')
    .not.toBe(oldToken);
  const newToken = (await row.locator('code').textContent())?.trim() ?? '';
  expect(newToken).toMatch(BASE62_12);

  await page.goto(`${home}/rsvp?invite=${oldToken}`);
  await expect(page.locator('.tw-rsvp-token-notice:visible')).toContainText(
    'Open your personal invitation link',
  );

  await page.goto(`${home}/rsvp?invite=${newToken}`);
  await expect(page.locator('.tw-rsvp-form:visible')).toContainText(
    'Budi Santoso & Family',
  );
}

test('Dashboard Guests & RSVP (Smart RSVP ON): CRUD, CSV, revocation & mobile stacking', async ({
  page,
  baseURL,
}) => {
  await stubExternalNetwork(page);
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': nextTestIp() });

  const ownerUserId = await seedOwnerSession(page, baseURL!);
  const fixture = await seedSlice5Wedding({
    ownerUserId,
    smartRsvpEnabled: true,
    withGuest: false,
  });

  try {
    const guestsUrl = `/dashboard/weddings/${fixture.weddingId}/guests`;
    await page.goto(guestsUrl);
    await expect(
      page.getByRole('heading', { name: 'Guests & RSVP' }),
    ).toBeVisible();

    const initialToken = await addAndEditGuest(page);
    await verifyShareAndMarkSent(page, initialToken);
    await importCsv(page);
    await verifyExport(page);
    await regenerateAndVerifyRevocation(page, fixture.home, initialToken);

    await page.goto(guestsUrl);
    const darmaRow = page.getByRole('row', { name: /Darma Putra/ });
    await darmaRow.getByRole('button', { name: 'Delete Darma Putra' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.getByRole('button', { name: 'Delete Guest' }).click();
    await expect(page.getByRole('row', { name: /Darma Putra/ })).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      page.locator('article', { hasText: 'Budi Santoso & Family' }),
    ).toBeVisible();
    await expect(page.getByRole('table')).toBeHidden();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    expect(overflow).toBe(false);
  } finally {
    await page.close();
    await fixture.cleanup();
  }
});

test('Dashboard Guests & RSVP (Base tier): ?to= Quick Link Generator and WhatsApp template', async ({
  page,
  baseURL,
}) => {
  await stubExternalNetwork(page);
  const ownerUserId = await seedOwnerSession(page, baseURL!);
  const fixture = await seedSlice5Wedding({
    ownerUserId,
    smartRsvpEnabled: false,
    withGuest: false,
  });

  try {
    await page.goto(`/dashboard/weddings/${fixture.weddingId}/guests`);
    await expect(
      page.getByRole('main').getByText('Base Tier', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Quick Link Generator')).toBeVisible();

    await page.getByLabel('Guest Name').fill('Citra & Partner');
    await page.getByLabel('WhatsApp Number (optional)').fill('081299988877');

    const linkPreview = page.locator('code').filter({ hasText: fixture.slug });
    await expect(linkPreview).toContainText('?to=Citra');

    const waHref = await page
      .getByRole('link', { name: 'Send via WhatsApp' })
      .getAttribute('href');
    expect(waHref).toContain('https://wa.me/6281299988877?text=');

    const customTemplate =
      'Hello {guest_name}, welcome to {couple_name}! Open: {link}';
    await page.getByLabel('Template').fill(customTemplate);
    await expect(
      page.getByText(/Hello Budi Santoso, welcome to/),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Save template' }).click();
    await expect(
      page.locator('[data-slot="toast-title"]', {
        hasText: 'WhatsApp template saved',
      }),
    ).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Template')).toHaveValue(customTemplate);
  } finally {
    await page.close();
    await fixture.cleanup();
  }
});

test('Guest filters survive reload and clear independently in the URL', async ({
  page,
  baseURL,
}) => {
  const ownerUserId = await seedOwnerSession(page, baseURL!);
  const fixture = await seedSlice5Wedding({
    ownerUserId,
    smartRsvpEnabled: true,
    withGuest: false,
  });
  try {
    await page.goto(
      '/dashboard/weddings/' + fixture.weddingId + '/guests?source=shared',
    );
    const search = page.getByLabel('Search guests by name or phone');
    await expect(search).toBeEnabled();
    await importCsv(page);
    const selectors = [
      ['group', 'Office', 'All groups'],
      ['Event', 'Secret dinner', 'All Events'],
      ['RSVP status', 'Awaiting RSVP', 'All statuses'],
      ['invitation sent', 'Not sent', 'All sent states'],
    ] as const;
    const filter = (label: string) =>
      page.getByRole('combobox', { name: 'Filter by ' + label });
    const choose = async (label: string, option: string) => {
      await filter(label).click();
      await page.getByRole('option', { name: option, exact: true }).click();
    };
    await search.fill('Siti Rahma');
    for (const [label, option] of selectors) {
      await choose(label, option);
    }
    const params = () => Object.fromEntries(new URL(page.url()).searchParams);
    await expect.poll(params).toEqual({
      source: 'shared',
      query: 'Siti Rahma',
      group: 'Office',
      occasionId: fixture.dinnerId,
      status: 'pending',
      sent: 'unsent',
    });
    await page.reload();
    await expect(search).toHaveValue('Siti Rahma');
    for (const [label, value] of selectors) {
      await expect(filter(label)).toHaveText(value);
    }
    await expect(page.getByRole('row', { name: /Siti Rahma/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Darma Putra/ })).toHaveCount(0);
    await search.clear();
    await expect.poll(params).toEqual({
      source: 'shared',
      group: 'Office',
      occasionId: fixture.dinnerId,
      status: 'pending',
      sent: 'unsent',
    });
    for (const [label, , reset] of selectors) {
      await choose(label, reset);
    }
    await expect.poll(params).toEqual({ source: 'shared' });
    await expect(page.getByRole('row', { name: /Darma Putra/ })).toBeVisible();
    await choose('group', 'all');
    await expect.poll(params).toEqual({ source: 'shared', group: 'all' });
    await page.reload();
    await expect(filter('group')).toHaveText('all');
    await expect(page.getByRole('row', { name: /Darma Putra/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Siti Rahma/ })).toHaveCount(0);
    await choose('group', 'All groups');
    await expect.poll(params).toEqual({ source: 'shared' });
    await expect(page.getByRole('row', { name: /Siti Rahma/ })).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});

async function seedPartialRsvpScenario(
  weddingId: string,
  ceremonyId: string,
  dinnerId: string,
) {
  const db = createSupabaseAdminClient();
  const now = new Date().toISOString();
  const [dewiId, ekoId, gitaId, fajarId] = Array.from({ length: 4 }, () =>
    crypto.randomUUID(),
  );

  await db
    .from('guests')
    .insert([
      {
        id: dewiId,
        wedding_id: weddingId,
        display_name: 'Dewi Partial',
        group_label: 'Family',
        rsvp_token: randomToken(),
        invitation_sent_at: null,
      },
      {
        id: ekoId,
        wedding_id: weddingId,
        display_name: 'Eko Partial Decline',
        group_label: 'Office',
        rsvp_token: randomToken(),
        invitation_sent_at: now,
      },
      {
        id: gitaId,
        wedding_id: weddingId,
        display_name: 'Gita Declined',
        group_label: 'Friends',
        rsvp_token: randomToken(),
        invitation_sent_at: now,
      },
      {
        id: fajarId,
        wedding_id: weddingId,
        display_name: 'Fajar Unassigned',
        group_label: null,
        rsvp_token: randomToken(),
        invitation_sent_at: now,
      },
    ])
    .throwOnError();

  await db
    .from('guest_occasion_rsvps')
    .insert([
      {
        wedding_id: weddingId,
        guest_id: dewiId,
        occasion_id: ceremonyId,
        max_pax: 3,
        status: 'attending',
        attending_pax: 2,
        responded_at: now,
      },
      {
        wedding_id: weddingId,
        guest_id: dewiId,
        occasion_id: dinnerId,
        max_pax: 3,
        status: 'pending',
      },
      {
        wedding_id: weddingId,
        guest_id: ekoId,
        occasion_id: ceremonyId,
        max_pax: 2,
        status: 'declined',
        responded_at: now,
      },
      {
        wedding_id: weddingId,
        guest_id: ekoId,
        occasion_id: dinnerId,
        max_pax: 2,
        status: 'pending',
      },
      {
        wedding_id: weddingId,
        guest_id: gitaId,
        occasion_id: ceremonyId,
        max_pax: 2,
        status: 'declined',
        responded_at: now,
      },
    ])
    .throwOnError();
}

async function selectGuestFilter(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: `Filter by ${label}` }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

async function verifyPartialSummariesAndBreakdown(page: Page) {
  await expect(page.getByText('4 parties', { exact: true })).toBeVisible();
  await expect(page.getByRole('row', { name: /Dewi Partial/ })).toContainText(
    'Attending · 1 Event unanswered',
  );
  await expect(
    page.getByRole('row', { name: /Eko Partial Decline/ }),
  ).toContainText('Awaiting RSVP · 1 Event unanswered');
  await expect(page.getByRole('row', { name: /Gita Declined/ })).toContainText(
    'Declined',
  );
  await expect(
    page.getByRole('row', { name: /Fajar Unassigned/ }),
  ).toContainText('Awaiting RSVP');
  await expect(
    page.getByRole('row', { name: /Fajar Unassigned/ }),
  ).toContainText('No Events');

  await page.getByRole('button', { name: 'Event & Meal Breakdown' }).click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Event & Meal Breakdown' }),
  ).toBeVisible();
  await expect(sheet.getByText('Awaiting RSVP').first()).toBeVisible();
  await expect(sheet.getByText('Pending', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
}

test('Guests Awaiting RSVP, partial responses, Event-scoped status, and narrow reload (#131)', async ({
  page,
  baseURL,
}) => {
  const ownerUserId = await seedOwnerSession(page, baseURL!);
  const fixture = await seedSlice5Wedding({
    ownerUserId,
    smartRsvpEnabled: true,
    withGuest: false,
  });

  try {
    await seedPartialRsvpScenario(
      fixture.weddingId,
      fixture.ceremonyId,
      fixture.dinnerId,
    );
    await page.goto(`/dashboard/weddings/${fixture.weddingId}/guests`);
    await expect(
      page.getByLabel('Search guests by name or phone'),
    ).toBeEnabled();

    await verifyPartialSummariesAndBreakdown(page);

    // Overall Awaiting RSVP includes partial-declined and unassigned, excludes partial-attending and all-declined.
    await selectGuestFilter(page, 'RSVP status', 'Awaiting RSVP');
    await expect(page.getByText('Showing 2 of 4 parties')).toBeVisible();
    await expect(
      page.getByRole('row', { name: /Eko Partial Decline/ }),
    ).toBeVisible();
    await expect(
      page.getByRole('row', { name: /Fajar Unassigned/ }),
    ).toBeVisible();
    await expect(page.getByRole('row', { name: /Dewi Partial/ })).toHaveCount(
      0,
    );

    // Filtering by Event uses that Event's own response and excludes unassigned parties.
    await selectGuestFilter(page, 'Event', 'Secret dinner');
    await expect(page.getByText('Showing 2 of 4 parties')).toBeVisible();
    await expect(page.getByRole('row', { name: /Dewi Partial/ })).toContainText(
      'Awaiting RSVP',
    );
    await expect(
      page.getByRole('row', { name: /Dewi Partial/ }),
    ).not.toContainText('1 Event unanswered');
    await expect(
      page.getByRole('row', { name: /Fajar Unassigned/ }),
    ).toHaveCount(0);

    // Narrow mobile reload retains shared URL filters and renders stacked cards without overflow.
    await expect(page).toHaveURL(/occasionId=/);
    await expect(page).toHaveURL(/status=pending/);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.getByText('Showing 2 of 4 parties')).toBeVisible();
    await expect(
      page.getByRole('combobox', { name: 'Filter by Event' }),
    ).toHaveText('Secret dinner');
    await expect(
      page.getByRole('combobox', { name: 'Filter by RSVP status' }),
    ).toHaveText('Awaiting RSVP');
    await expect(
      page.locator('article', { hasText: 'Dewi Partial' }),
    ).toContainText('Awaiting RSVP');
    await expect(
      page.locator('article', { hasText: 'Eko Partial Decline' }),
    ).toContainText('Awaiting RSVP');
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    expect(overflow).toBe(false);
  } finally {
    await page.close();
    await fixture.cleanup();
  }
});
