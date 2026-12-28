import { expect } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

async function openFaqEditor(page: import('@playwright/test').Page) {
  const sectionsTab = page.getByRole('tab', { name: 'Sections & FAQ' });
  if (await sectionsTab.isVisible().catch(() => false)) {
    await sectionsTab.click();
  }
}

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

  await page.goto(`${baseURL}/dashboard/weddings/${weddingId}/content`);
  await openFaqEditor(page);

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
  await button('Add question').click();
  await field('Question').fill('What is the dinner dress code?');
  await field('Answer').fill('Black tie optional.');
  await field('Audience').selectOption(privateOccasion.id);
  await button('Save changes').click();
  await expect(page.getByText('What is the dinner dress code?')).toBeVisible();
  await expect(page.getByText('Private Dinner · Invite-only')).toBeVisible();

  // Reorder: move invite-only FAQ above general FAQ (independent of Occasion chronology)
  await button('Move What is the dinner dress code? up').click();
  await page.reload();
  await openFaqEditor(page);
  const rows = page.getByRole('listitem');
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
  await expect(page.getByText('Is parking available?')).toBeVisible();
  await expect(page.getByText('What is the dinner dress code?')).toHaveCount(0);

  // Uninvited guest: still does NOT see invite-only FAQ
  await page.goto(
    `${baseURL}/wedding/${wedding.slug}/faq?invite=${uninvitedToken}`,
  );
  await expect(page.getByText('Is parking available?')).toBeVisible();
  await expect(page.getByText('What is the dinner dress code?')).toHaveCount(0);

  // Invited guest: sees both FAQs in FAQ sort_order
  await page.goto(
    `${baseURL}/wedding/${wedding.slug}/faq?invite=${invitedToken}`,
  );
  await expect(page.getByText('What is the dinner dress code?')).toBeVisible();
  await expect(page.getByText('Is parking available?')).toBeVisible();
});
