import { recordApiResponse } from './diagnostics';
import sharp from 'sharp';
import { expect } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { test } from './runtime';
import { createWedding, seedSession, sessionClient } from './setup';

test('edit a draft URL and keep it locked after first publication', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const id = page.url().split('/').at(-1)!;
  await page.goto(page.url() + '/settings');
  const url = page.getByRole('textbox', { name: 'Wedding URL' });
  const slug = 'new-' + crypto.randomUUID();
  const original = await url.inputValue();
  await url.fill('invalid--slug');
  await expect(page.getByText(/Use 3–80/)).toBeVisible();
  await url.fill(slug);
  await expect(page.getByText('Available', { exact: true })).toBeVisible();
  const post = page.waitForRequest(
    (request) => !!request.headers()['next-action'],
  );
  await page.getByRole('button', { name: 'Save settings' }).click();
  const request = await post;
  await expect(page.getByText('settings saved')).toBeVisible();
  await createSupabaseAdminClient()
    .from('weddings')
    .update({ published_at: new Date().toISOString() })
    .eq('id', id)
    .throwOnError();
  const response = await page.request
    .post(request.url(), {
      headers: {
        'next-action': request.headers()['next-action'],
        'content-type': request.headers()['content-type'],
        origin: baseURL!,
      },
      data: request
        .postData()!
        .replace(slug, 'changed-' + slug)
        .replace(original, slug),
    })
    .then(recordApiResponse);
  expect(await response.text()).toContain(
    'Slug locked after first publication.',
  );
  const direct = await sessionClient(page)
    .from('weddings')
    .update({ slug: 'changed-' + slug })
    .eq('id', id);
  expect(direct.error?.message).toMatch(/slug/i);
  await page.reload();
  await expect(url).toHaveValue(slug);
  await expect(url).not.toBeEditable();
  await expect(page.getByRole('main').getByText(/Slug locked/)).toBeVisible();
});

test('an editor can change invitation and RSVP defaults after publication', async ({
  page,
  baseURL,
  browser,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const id = page.url().split('/').at(-1)!;
  const editor = await browser.newPage();
  await seedSession(editor, baseURL!);
  const user = (await sessionClient(editor).auth.getUser()).data.user!;
  const admin = createSupabaseAdminClient();
  await admin
    .from('wedding_collaborators')
    .insert({ wedding_id: id, user_id: user.id, role: 'editor' })
    .throwOnError();
  await admin
    .from('weddings')
    .update({ published_at: new Date().toISOString(), locale: 'id' })
    .eq('id', id)
    .throwOnError();
  await editor.goto(page.url() + '/settings');
  const field = (name: string) => editor.getByLabel(name, { exact: true });
  const button = (name: string) => editor.getByRole('button', { name });
  const save = async () => {
    await button('Save settings').click();
    await expect(editor.getByText('settings saved')).toBeVisible();
    await editor.reload();
  };
  await field('Invitation language').selectOption('en');
  await field('Time zone').selectOption('Asia/Tokyo');
  await field('Maximum guests per invitation').fill('21');
  await button('Save settings').click();
  await expect(editor.getByText(/between 1 and 20/)).toBeVisible();
  await field('Maximum guests per invitation').fill('7');
  await field('RSVP deadline').fill('2030-02-03T15:00');
  await expect(
    editor.getByRole('switch', { name: 'Show opening cover' }),
  ).toHaveCount(0);
  await expect(button('Choose or upload sharing image')).toHaveCount(0);
  await save();
  await expect(field('Time zone')).toHaveValue('Asia/Tokyo');
  await expect(field('Invitation language')).toHaveValue('en');
  await expect(field('Maximum guests per invitation')).toHaveValue('7');
  await expect(field('RSVP deadline')).toHaveValue('2030-02-03T15:00');
  await button('Clear deadline').click();
  await save();
  await expect(field('RSVP deadline')).toHaveValue('');

  await editor.goto(page.url() + '/hero');
  await button('Choose or upload social preview').click();
  const sharingDialog = editor.getByRole('dialog', {
    name: 'Select social preview',
  });
  await expect(sharingDialog).toBeVisible();
  await sharingDialog.getByRole('tab', { name: 'Upload' }).click();
  const buffer = await sharp({
    create: { width: 80, height: 40, channels: 3, background: 'pink' },
  })
    .png()
    .toBuffer();
  await sharingDialog
    .locator('input[type="file"]')
    .setInputFiles({ name: 'invite.png', mimeType: 'image/png', buffer });
  const useSharing = sharingDialog.getByRole('button', { name: 'Use image' });
  await expect(useSharing).toBeEnabled();
  await useSharing.click();
  await expect(sharingDialog).toBeHidden();
  await expect(button('Remove social preview')).toBeVisible();
  await button('Save Cover & quote').click();
  await expect(editor.getByText('Cover & quote saved')).toBeVisible();
  await editor.reload();
  await expect(
    editor.getByRole('link', { name: 'social preview' }),
  ).toBeVisible();
  await button('Remove social preview').click();
  await button('Save Cover & quote').click();
  await expect(editor.getByText('Cover & quote saved')).toBeVisible();
  await editor.reload();
  await expect(button('Choose or upload social preview')).toBeVisible();
  await expect(button('Remove social preview')).toBeHidden();
  await editor.close();
});
