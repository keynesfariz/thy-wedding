// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountView } from '@/app/(saas)/(dashboard)/dashboard/account/account-view';
import { expectNamedControls } from './agent-controls';

vi.mock('@/app/(saas)/(dashboard)/dashboard/account/save', () => ({
  saveName: vi.fn(),
}));
vi.mock('@/lib/billing/account-actions', () => ({
  submitCreditTopupAction: vi.fn(),
  cancelCreditTopupAction: vi.fn(),
}));

afterEach(cleanup);

const account = {
  name: 'Sam',
  email: 'sam@example.org',
  balance: 17,
  packs: [],
  orders: [],
  page: 1,
  transactions: [],
};

it('opens Wallet Credits and keeps the balance visible through all account tabs', () => {
  render(<AccountView {...account} />);
  const tabs = screen.getByRole('tablist', { name: 'Account & AI Wallet' });
  expect(tabs.getAttribute('data-variant')).toBe('line');
  expect(
    within(tabs)
      .getAllByRole('tab')
      .map((tab) => tab.textContent),
  ).toEqual(['Wallet Credits', 'Top-Up Packs', 'Order History', 'Profile']);
  expect(
    screen.getByRole('tabpanel', { name: 'Wallet Credits' }).textContent,
  ).toContain('No transactions yet.');
  const agent = createAgent();
  for (const name of ['Top-Up Packs', 'Order History', 'Profile']) {
    fireEvent.keyDown(within(tabs).getByRole('tab', { selected: true }), {
      key: 'ArrowRight',
    });
    expectNamedControls(agent);
    expect(screen.getByRole('tabpanel', { name })).toBeDefined();
    expect(
      within(screen.getByRole('banner')).getByText('17 AI Credits'),
    ).toBeDefined();
  }
});

it('describes where the personal name is shown and preserves a draft between tabs', () => {
  render(<AccountView {...account} />);
  const profile = screen.getByRole('tab', { name: 'Profile' });
  fireEvent.click(profile);
  const field = screen.getByRole('textbox', {
    name: 'Your Name',
    description:
      'Shown to collaborators and as your creator credit in the Shared Gallery',
  });
  expect(field).toHaveProperty('value', 'Sam');
  fireEvent.change(field, { target: { value: 'Sam Lee' } });
  fireEvent.click(screen.getByRole('tab', { name: 'Order History' }));
  expect(screen.getByText('No AI Credit top-up orders yet.')).toBeTruthy();
  fireEvent.click(profile);
  expect(screen.getByLabelText('Your Name')).toHaveProperty('value', 'Sam Lee');
});

it('shows 50 wallet entries with links to adjacent pages when more are available', () => {
  const transactions = Array.from({ length: 51 }, (_, index) => ({
    id: String(index),
    bucket: 'user_wallet',
    reason: 'topup_purchase',
    delta: 10,
    created_at: '2026-10-01T00:00:00Z',
    note: 'Entry ' + index,
  }));
  render(<AccountView {...account} page={2} transactions={transactions} />);
  expect(screen.getByText('Entry 49')).toBeDefined();
  expect(screen.queryByText('Entry 50')).toBeNull();
  expect(screen.getByRole('link', { name: 'Newer' }).getAttribute('href')).toBe(
    '?page=1',
  );
  expect(screen.getByRole('link', { name: 'Older' }).getAttribute('href')).toBe(
    '?page=3',
  );
});
