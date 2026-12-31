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
  const orderStatus = page
    .locator('[data-home-order-status]')
    .getByRole('status');
  await button('Reorder Entourage').dragTo(
    button('Reorder Couple introduction'),
  );
  await expect(orderStatus).toHaveText('Order saved');
  await expect(button('Move Entourage up')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await button('Move Couple introduction up').click();
  await expect(orderStatus).toHaveText('Order saved');
  await expect(button('Move Couple introduction up')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await button('Move Couple introduction down').click();
  await expect(orderStatus).toHaveText('Order saved');
  await page.reload();
  await expect(button('Move Entourage up')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.goto(wedding + '/faqs');
  await button('Display & page settings').click();
  const drawer = page.getByRole('dialog', { name: 'Display & page settings' });
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveAttribute('data-side', 'right');
  await drawer.getByLabel('FAQ navigation label').fill('Questions');
  await drawer.getByRole('button', { name: 'Save FAQ', exact: true }).click();
  await expect(drawer.getByText('FAQ saved')).toBeVisible();
  // Toggling visibility inside the drawer syncs header switch & shows muted dashed banner
  await drawer.getByRole('switch', { name: 'Show on invitation' }).click();
  await expect(
    page.getByRole('switch', { name: 'Show FAQ', exact: true }),
  ).not.toBeChecked();
  await expect(page.locator('[data-feature-banner="disabled"]')).toBeVisible();
  await drawer.getByRole('switch', { name: 'Show on invitation' }).click();
  await expect(
    page.getByRole('switch', { name: 'Show FAQ', exact: true }),
  ).toBeChecked();
  await drawer.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(drawer).toBeHidden();
  await page.reload();
  await button('Display & page settings').click();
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
  const field = (name: string) => page.getByRole('textbox', { name });
  async function save(name: string) {
    await button('Save ' + name).click();
    await expect(
      page.getByText(name + ' saved', { exact: true }),
    ).toBeVisible();
  }
  await page.goto(wedding + '/partners');
  await expect(field('Bride full name')).toBeVisible();
  await field('Bride full name').fill('Sam Jones');
  await save('Couple');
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
  await button('Choose or upload logo').click();
  const logoDialog = page.getByRole('dialog', { name: 'Select logo' });
  await expect(logoDialog).toBeVisible();
  await logoDialog.getByRole('tab', { name: 'Upload' }).click();
  await logoDialog.locator('input[type="file"]').setInputFiles({
    name: 'mark.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1 1L8 8"/></svg>',
    ),
  });
  const useLogo = logoDialog.getByRole('button', { name: 'Use image' });
  await expect(useLogo).toBeEnabled();
  await useLogo.click();
  await expect(logoDialog).toBeHidden();
  await save('Cover & quote');
  await page.reload();
  await expect(field('Quote')).toHaveValue('Yes');
  await expect(
    page.getByRole('switch', { name: /Adapt monochrome/ }),
  ).toBeChecked();
  await expect(page.getByRole('link', { name: 'logo' })).toBeVisible();
  await page.goto(wedding + '/partners');
  await expect(field('Bride full name')).toHaveValue('Sam Jones');
  await page.goto(wedding + '/entourage');
  await expect(
    page.getByRole('list', { name: 'Entourage members' }).getByText('Lee'),
  ).toBeVisible();
  await page.goto(wedding + '/love-story');
  await expect(page.getByRole('main').getByText('Hello')).toBeVisible();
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
  const coverResponse = page.waitForResponse(
    (res) =>
      res.request().method() === 'POST' &&
      res.request().headers()['next-action'] !== undefined,
  );
  await cover.click();
  await expect(cover).not.toBeChecked();
  await (await coverResponse).finished();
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
