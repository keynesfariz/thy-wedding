import { expect } from '@playwright/test';
import { test } from './runtime';
import { seedSession, createWedding } from './setup';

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

test('browser history keeps the selected wedding and editor in sync', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();
  const current = page
    .getByRole('navigation', { name: 'Wedding' })
    .locator('[aria-current="page"]');
  const content = page.getByRole('link', { name: 'Content & Layout' });
  await content.click();
  await expect(
    page.getByRole('button', { name: 'Save Home order' }),
  ).toBeEnabled();
  await page.getByRole('link', { name: 'Settings & Team' }).press('Enter');
  await expect(
    page.getByRole('textbox', { name: 'Wedding URL' }),
  ).toBeEditable();
  await page.goBack();
  await expect(page).toHaveURL(wedding + '/content');
  await expect(current).toHaveText('Content & Layout');
  await expect(
    page.getByRole('button', { name: 'Save Home order' }),
  ).toBeEnabled();
  await page.goForward();
  await expect(page).toHaveURL(wedding + '/settings');
  await expect(current).toHaveText('Settings & Team');
  await expect(
    page.getByRole('textbox', { name: 'Wedding URL' }),
  ).toBeEditable();
});

test('leaving an editor closes its picker when browser history restores it', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  await page.getByRole('link', { name: 'Content & Layout' }).click();
  const picker = page.getByRole('button', {
    name: 'Choose hero photo from library',
  });
  await picker.click();
  const dialog = page.getByRole('dialog', { name: 'Wedding Media Library' });
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(page).not.toHaveURL(/\/content$/);
  await page.goForward();
  await expect(picker).toBeVisible();
  await expect(dialog).toBeHidden();
});
