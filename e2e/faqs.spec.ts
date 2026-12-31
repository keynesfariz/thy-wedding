import { expect } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

test('edits scoped FAQs one question at a time, handles stale conflicts, and enforces guest visibility', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const weddingId = page.url().split('/').at(-1)!;
  const db = createSupabaseAdminClient();

  const { data: wedding } = await db
    .from('weddings')
    .select('slug')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  const { data: privateOccasion } = await db
    .from('occasions')
    .insert({
      wedding_id: weddingId,
      title: 'Private Dinner',
      start_at: '2030-05-26T19:00:00Z',
      visibility: 'invite_only',
      sort_order: 2,
    })
    .select('id')
    .single()
    .throwOnError();

  const invitedToken = crypto.randomUUID().replaceAll('-', '').slice(0, 12);
  const uninvitedToken = crypto.randomUUID().replaceAll('-', '').slice(0, 12);

  const { data: guests } = await db
    .from('guests')
    .insert([
      {
        wedding_id: weddingId,
        display_name: 'Invited Guest',
        rsvp_token: invitedToken,
      },
      {
        wedding_id: weddingId,
        display_name: 'Uninvited Guest',
        rsvp_token: uninvitedToken,
      },
    ])
    .select('id, rsvp_token')
    .throwOnError();

  const invitedGuest = guests.find((g) => g.rsvp_token === invitedToken)!;
  await db
    .from('guest_occasion_rsvps')
    .insert({
      wedding_id: weddingId,
      guest_id: invitedGuest.id,
      occasion_id: privateOccasion.id,
      max_pax: 2,
    })
    .throwOnError();

  await page.goto(`${baseURL}/dashboard/weddings/${weddingId}/faqs`);

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const field = (name: string) => page.getByLabel(name, { exact: true });

  // Create a public FAQ
  await button('Add question').click();
  await field('Question').fill('Is parking available?');
  await field('Answer').fill('Valet parking is complimentary.');
  await field('Category').fill('Logistics');
  await button('Save changes').click();
  await expect(page.getByText('Is parking available?')).toBeVisible();
  await expect(page.getByText('All guests')).toBeVisible();

  // Create an invite-only FAQ
  await button('Add to Logistics').click();
  await expect(field('Category')).toHaveValue('Logistics');
  await field('Question').fill('What is the dinner dress code?');
  await field('Answer').fill('Black tie optional.');
  await field('Audience').selectOption(privateOccasion.id);
  await button('Save changes').click();
  await expect(page.getByText('What is the dinner dress code?')).toBeVisible();
  await expect(page.getByText('Private Dinner · Invite-only')).toBeVisible();

  // Reorder: move invite-only FAQ above general FAQ (independent of Occasion chronology)
  const moveUp = button('Move What is the dinner dress code? up');
  await moveUp.press('Enter');
  await expect(page.getByText('FAQ order saved.')).toBeAttached();
  await expect(moveUp).toBeFocused();
  await page.reload();
  const rows = page
    .getByRole('list', { name: 'Logistics' })
    .getByRole('listitem');
  await expect(rows.first()).toContainText('What is the dinner dress code?');

  // Simulate stale edit conflict: open editor, mutate row in DB, then try saving
  await button('Edit Is parking available?').click();
  await db
    .from('faqs')
    .update({
      answer: 'Updated by another collaborator.',
      updated_at: new Date(Date.now() + 60_000).toISOString(),
    })
    .eq('wedding_id', weddingId)
    .eq('question', 'Is parking available?')
    .throwOnError();

  await field('Answer').fill('My stale draft answer.');
  await button('Save changes').click();
  await expect(
    page.getByText(/changed or deleted by someone else/i),
  ).toBeVisible();
  await expect(field('Answer')).toHaveValue('My stale draft answer.');

  // Discard dirty draft with confirmation
  await button('Cancel').click();
  await expect(
    page.getByRole('heading', { name: 'Discard unsaved changes?' }),
  ).toBeVisible();
  await button('Discard changes').click();
  await expect(
    page.getByRole('heading', { name: 'Edit question' }),
  ).toBeHidden();

  // Publish wedding and verify scoped visibility for public, invited, and uninvited guests
  await db
    .from('weddings')
    .update({
      status: 'published',
      published_design_version_id: '019c0000-0000-7000-8000-000000000101',
    })
    .eq('id', weddingId)
    .throwOnError();

  // Public visitor: sees public FAQ, NOT invite-only FAQ
  await page.goto(`${baseURL}/wedding/${wedding.slug}/faq`);
  await expect(
    page.getByRole('main').getByText('Is parking available?'),
  ).toBeVisible();
  await expect(page.getByText('What is the dinner dress code?')).toHaveCount(0);

  // Uninvited guest: still does NOT see invite-only FAQ
  await page.goto(
    `${baseURL}/wedding/${wedding.slug}/faq?invite=${uninvitedToken}`,
  );
  await expect(
    page.getByRole('main').getByText('Is parking available?'),
  ).toBeVisible();
  await expect(page.getByText('What is the dinner dress code?')).toHaveCount(0);

  // Invited guest: sees both FAQs in FAQ sort_order
  await page.goto(
    `${baseURL}/wedding/${wedding.slug}/faq?invite=${invitedToken}`,
  );
  await expect(
    page.getByRole('main').getByText('What is the dinner dress code?'),
  ).toBeVisible();
  await expect(
    page.getByRole('main').getByText('Is parking available?'),
  ).toBeVisible();
});

test('searches topics, drags within and across topics and saves history changes', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();
  const wedding_id = wedding.split('/').at(-1)!;
  await createSupabaseAdminClient()
    .from('faqs')
    .insert([
      {
        wedding_id,
        question: 'Valet?',
        answer: 'At the gate',
        category: 'Travel',
        sort_order: 0,
      },
      {
        wedding_id,
        question: 'Dinner?',
        answer: 'Buffet',
        category: 'Menu',
        sort_order: 1,
      },
      {
        wedding_id,
        question: 'Lunch?',
        answer: 'Picnic',
        category: 'Menu',
        sort_order: 2,
      },
    ])
    .throwOnError();
  await page.goto(wedding + '/faqs');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const topic = (name: string) =>
    page.getByRole('list', { name, exact: true }).getByRole('listitem');
  await expect(
    page.getByRole('heading', { level: 2 }).filter({ hasText: /Travel|Menu/ }),
  ).toHaveText(['Menu', 'Travel']);
  const search = page.getByRole('searchbox', { name: 'Filter questions' });
  await search.fill('gate');
  await expect(topic('Menu')).toHaveCount(0);
  await expect(topic('Travel')).toHaveCount(1);
  await search.clear();
  await button('Reorder Lunch?').dragTo(topic('Menu').first(), {
    targetPosition: { x: 30, y: 4 },
  });
  await expect(topic('Menu').first()).toContainText('Lunch?');
  await button('Undo').click();
  await expect(topic('Menu').first()).toContainText('Dinner?');
  await button('Redo').click();
  await expect(topic('Menu').first()).toContainText('Lunch?');
  await button('Reorder Lunch?').dragTo(topic('Travel').first(), {
    targetPosition: { x: 30, y: 4 },
  });
  await expect(topic('Travel')).toHaveCount(2);
  await button('Undo').click();
  await expect(topic('Menu').first()).toContainText('Lunch?');
  await button('Redo').click();
  await expect(topic('Travel')).toHaveCount(2);
  await button('Edit Lunch?').click();
  await expect(page.getByLabel('Category', { exact: true })).toHaveValue(
    'Travel',
  );
  await page.getByLabel('Answer', { exact: true }).fill('On the train');
  await button('Save changes').click();
  await expect(page.getByText('On the train')).toBeVisible();
  await button('Undo').click();
  await expect(page.getByText('Picnic')).toBeVisible();
  await button('Redo').click();
  await expect(page.getByText('On the train')).toBeVisible();
  await page.reload();
  await expect(topic('Travel').first()).toContainText('On the train');
  await expect(topic('Menu')).toHaveCount(1);
});
