import { expect } from '@playwright/test';
import { test } from './runtime';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { seedSession, createWedding, sessionClient } from './setup';

test('repeated sidebar activation opens Content without interrupting the editor', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const content = page.getByRole('link', { name: 'Content & Layout' });
  await content.dblclick({ delay: 45 });
  await expect(content).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByRole('button', { name: 'Save Home order' }),
  ).toBeEnabled();
  await page
    .getByRole('link', { name: 'Overview', exact: true })
    .press('Enter');
  await expect(content).not.toHaveAttribute('aria-current', 'page');
  await content.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Save Home order' }),
  ).toBeEnabled();
});

test('reorders Home and edits feature metadata', async ({ page, baseURL }) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/content');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await button('Reorder Entourage').dragTo(
    button('Reorder Couple introduction'),
  );
  await expect(button('Move Entourage up')).toBeDisabled();
  await button('Move Couple introduction up').click();
  await expect(button('Move Couple introduction up')).toBeDisabled();
  await button('Move Couple introduction down').click();
  await button('Save Home order').click();
  await expect(page.getByText('Home order saved')).toBeVisible();
  await page.getByText('Edit Events', { exact: true }).last().click();
  await page.getByLabel('Events navigation label').fill('Places');
  await button('Save Events').click();
  await expect(page.getByText('Events saved')).toBeVisible();
  await page.reload();
  await expect(button('Move Entourage up')).toBeDisabled();
  await page.getByText('Edit Events', { exact: true }).last().click();
  await expect(page.getByLabel('Events navigation label')).toHaveValue(
    'Places',
  );
});
test('saves partner, entourage, quote, logo and Love Story', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.goto(page.url() + '/content');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const field = (name: string) =>
    page.getByRole('textbox', { name, exact: true });
  async function save(name: string) {
    await button('Save ' + name).click();
    await expect(
      page.getByText(name + ' saved', { exact: true }),
    ).toBeVisible();
  }
  await expect(field('Partner 1 full name')).toBeVisible();
  await field('Partner 1 full name').fill('Sam Jones');
  await save('Partners');
  await button('Add member').click();
  await field('Name').fill('Lee');
  await field('Role').fill('Friend');
  await save('Entourage members');
  await button('Add milestone').click();
  await field('Date label').fill('June');
  await field('Title').fill('Hello');
  await field('Story').fill('First date');
  await save('Milestones');
  await field('Quote').fill('Yes');
  await page.getByRole('switch', { name: /Adapt monochrome/ }).click();
  const chooser = page.waitForEvent('filechooser');
  await button('Upload logo').click();
  await (
    await chooser
  ).setFiles({
    name: 'mark.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1 1L8 8"/></svg>',
    ),
  });
  await expect(page.getByText('Upload complete')).toBeVisible();
  await save('Cover & quote');
  await page.reload();
  await expect(field('Partner 1 full name')).toHaveValue('Sam Jones');
  await expect(field('Name')).toHaveValue('Lee');
  await expect(field('Story')).toHaveValue('First date');
  await expect(field('Quote')).toHaveValue('Yes');
  await expect(
    page.getByRole('switch', { name: /Adapt monochrome/ }),
  ).toBeChecked();
  await expect(page.getByRole('link', { name: 'View logo' })).toBeVisible();
});

test('visibility saves for owners and paid toggles stay locked for editors', async ({
  page,
  baseURL,
  browser,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const id = page.url().split('/').at(-1)!;
  await page.goto(page.url() + '/content');
  const paid = { name: 'Show Love Story', exact: true };
  const toggle = page.getByRole('switch', paid);
  await expect(toggle).not.toBeChecked();
  const post = page.waitForRequest(
    (request) => !!request.headers()['next-action'],
  );
  await toggle.click();
  await expect(toggle).toBeChecked();
  const request = await post;
  const cover = page.getByRole('switch', { name: 'Show Opening cover' });
  await cover.click();
  await expect(cover).not.toBeChecked();
  await page.reload();
  await expect(toggle).toBeChecked();
  await expect(cover).not.toBeChecked();
  const editor = await browser.newPage();
  await seedSession(editor, baseURL!);
  const client = sessionClient(editor);
  const user = (await client.auth.getUser()).data.user!;
  await createSupabaseAdminClient()
    .from('wedding_collaborators')
    .insert({ wedding_id: id, user_id: user.id, role: 'editor' })
    .throwOnError();
  await editor.goto(page.url());
  await expect(editor.getByRole('switch', paid)).toBeDisabled();
  await expect(editor.getByText('Owner only').first()).toBeVisible();
  const response = await editor.request.post(request.url(), {
    headers: {
      'next-action': request.headers()['next-action'],
      'content-type': request.headers()['content-type'],
      origin: baseURL!,
    },
    data: request.postData()!.replace('"enabled":true', '"enabled":false'),
  });
  expect(await response.text()).toContain('Unable to save');
  await editor.reload();
  await expect(editor.getByRole('switch', paid)).toBeChecked();
  await editor.close();
});
