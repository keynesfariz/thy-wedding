import { test } from './runtime';
import { expect, type Page } from '@playwright/test';
import { createWedding, login, authenticate, sessionClient } from './setup';

test('Journey 6: Owner invites an Editor and transfers ownership', async ({
  page,
  request,
  runtime,
  browser,
}) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    '/login',
  );
  await expect(
    page.getByRole('link', { name: 'Start Designing Free' }),
  ).toHaveAttribute('href', '/login');
  await login({ page, request });
  await page.goto('/');
  await expect(page.locator('a[href="/dashboard"]').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Open dashboard' }).first().click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole('button', { name: 'Customize' }).click();
  runtime.abortSlugCheck(page);
  await page.route('**/onboarding', (route) => route.abort(), { times: 1 });
  const slugInput = page.getByRole('textbox', { name: 'Wedding URL' });
  await slugInput.fill('custom-wedding');
  await expect(page.getByText('Check failed. Try again.')).toBeVisible();
  await page.getByRole('button', { name: 'Reset to suggested URL' }).click();
  await createWedding(page, 0);
  const wedding = page.url();
  await page.getByRole('link', { name: 'Settings & Collaborators' }).click();
  await page.getByRole('tab', { name: 'Collaborators' }).click();
  await expect(page.getByLabel('Collaborator email')).toBeVisible();
  const email = crypto.randomUUID() + '@example.com';
  async function invite() {
    await page.getByLabel('Collaborator email').fill(email, { timeout: 4000 });
    await page.getByRole('button', { name: 'Invite Collaborator' }).click();
    await expect(page.getByRole('button', { name: 'Revoke' })).toBeVisible();
    await expect(
      page.getByText(/Invited .* GMT · Expires .* GMT/),
    ).toBeVisible();
    return page.getByLabel('Invite link').inputValue();
  }
  const editor = await browser.newPage();
  await editor.goto(await invite());
  await page.getByRole('button', { name: 'Revoke' }).click();
  await expect(page.getByRole('button', { name: 'Revoke' })).toHaveCount(0);
  await editor.reload();
  await expect(editor.getByText(/revoked/)).toBeVisible();
  const url = await invite();
  await page.bringToFront();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  await editor.goto(url);
  await editor.getByRole('link', { name: /Sign in/ }).click();
  await authenticate(editor, email, request);
  await expect(editor).toHaveURL(url);
  await editor.getByRole('button', { name: 'Accept Invite' }).click();
  await expect(editor).toHaveURL(wedding);
  await verifyEditorPermissions(editor, wedding.split('/').at(-1)!);
  for (const suffix of ['', '/billing', '/settings']) {
    await editor.goto(wedding + suffix);
    if (suffix === '/settings') {
      await editor.getByRole('tab', { name: 'Collaborators' }).click();
    }
    await expect(editor.getByText('Owner only').first()).toBeVisible();
  }
  for (const name of [
    'Invite Collaborator',
    'Transfer Ownership',
    'Remove Collaborator',
    'Delete Wedding',
  ]) {
    await expect(editor.getByRole('button', { name })).toBeDisabled();
  }
  await page.reload();
  await page.getByRole('tab', { name: 'Collaborators' }).click();
  await page.getByRole('button', { name: 'Transfer Ownership' }).click();
  await page.getByRole('button', { name: 'Confirm transfer' }).click();
  await expect(page.getByText('Owner only').first()).toBeVisible();
  await editor.reload();
  await editor.getByRole('tab', { name: 'Collaborators' }).click();
  await expect(
    editor.getByRole('button', { name: 'Invite Collaborator' }),
  ).toBeEnabled();
  await page.getByRole('button', { name: 'Leave Wedding' }).click();
  await page.getByRole('button', { name: 'Confirm leave' }).click();
  await expect(page).toHaveURL(/dashboard\/new$/);
  await editor.reload();
  await editor.getByRole('tab', { name: 'Collaborators' }).click();
  await expect(
    editor.getByRole('button', { name: 'Remove Collaborator' }),
  ).toHaveCount(0);
  await editor.close();
});

async function verifyEditorPermissions(page: Page, id: string) {
  const editor = sessionClient(page);
  const { data: member } = await editor
    .from('wedding_collaborators')
    .select('user_id')
    .eq('wedding_id', id)
    .eq('role', 'editor')
    .single()
    .throwOnError();
  const results = await Promise.all([
    editor.from('weddings').update({ status: 'published' }).eq('id', id),
    editor
      .from('wedding_features')
      .update({ enabled: true })
      .eq('wedding_id', id)
      .eq('is_paid_feature', true)
      .eq('enabled', false),
    editor.rpc('transfer_wedding_ownership', {
      p_wedding_id: id,
      p_new_owner_id: member.user_id,
    }),
    editor.from('wedding_invites').insert({
      wedding_id: id,
      email: 'other@example.com',
      token_hash: crypto.randomUUID(),
    }),
  ]);
  for (const result of results) expect(result.error?.code).toBe('42501');
}
