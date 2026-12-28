import { recordApiResponse } from './diagnostics';
import { expect } from '@playwright/test';
import { test } from './runtime';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { seedSession, createWedding, sessionClient } from './setup';

test('reorders Home and edits feature metadata', async ({ page, baseURL }) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();
  await page.goto(wedding + '/layout');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await button('Reorder Entourage').dragTo(
    button('Reorder Couple introduction'),
  );
  await expect(page.getByRole('status')).toHaveText('Order saved');
  await expect(button('Move Entourage up')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await button('Move Couple introduction up').click();
  await expect(page.getByRole('status')).toHaveText('Order saved');
  await expect(button('Move Couple introduction up')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await button('Move Couple introduction down').click();
  await expect(page.getByRole('status')).toHaveText('Order saved');
  await page.reload();
  await expect(button('Move Entourage up')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.goto(wedding + '/faqs');
  await page.getByText('Edit FAQ', { exact: true }).last().click();
  await page.getByLabel('FAQ navigation label').fill('Questions');
  await button('Save FAQ').click();
  await expect(page.getByText('FAQ saved')).toBeVisible();
  await page.reload();
  await page.getByText('Edit FAQ', { exact: true }).last().click();
  await expect(page.getByLabel('FAQ navigation label')).toHaveValue(
    'Questions',
  );
});
test('saves partner, entourage, quote, logo and Love Story', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();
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
  await page.goto(wedding + '/partners');
  await expect(field('Partner 1 full name')).toBeVisible();
  await field('Partner 1 full name').fill('Sam Jones');
  await save('Partners');
  await page.goto(wedding + '/entourage');
  await button('Add member').click();
  const entourageSheet = page.getByRole('dialog');
  await entourageSheet.getByLabel(/Name/).fill('Lee');
  await entourageSheet.getByLabel(/Role/).fill('Friend');
  await entourageSheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Member saved')).toBeVisible();
  await page.goto(wedding + '/love-story');
  await button('Add milestone').click();
  const storySheet = page.getByRole('dialog');
  await storySheet.getByLabel(/Date label/).fill('June');
  await storySheet.getByLabel(/Title/).fill('Hello');
  await storySheet.getByLabel(/Story/).fill('First date');
  await storySheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Milestone saved')).toBeVisible();
  await page.goto(wedding + '/hero');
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
  await expect(field('Quote')).toHaveValue('Yes');
  await expect(
    page.getByRole('switch', { name: /Adapt monochrome/ }),
  ).toBeChecked();
  await expect(page.getByRole('link', { name: 'View logo' })).toBeVisible();
  await page.goto(wedding + '/partners');
  await expect(field('Partner 1 full name')).toHaveValue('Sam Jones');
  await page.goto(wedding + '/entourage');
  await expect(page.getByText('Lee')).toBeVisible();
  await page.goto(wedding + '/love-story');
  await expect(page.getByText('Hello')).toBeVisible();
});

test('visibility saves for owners and paid toggles stay locked for editors', async ({
  page,
  baseURL,
  browser,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const id = page.url().split('/').at(-1)!;
  await page.goto(page.url() + '/layout');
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
  const response = await editor.request
    .post(request.url(), {
      headers: {
        'next-action': request.headers()['next-action'],
        'content-type': request.headers()['content-type'],
        origin: baseURL!,
      },
      data: request.postData()!.replace('"enabled":true', '"enabled":false'),
    })
    .then(recordApiResponse);
  expect(await response.text()).toContain('Unable to save');
  await editor.reload();
  await expect(editor.getByRole('switch', paid)).toBeChecked();
  await editor.close();
});
