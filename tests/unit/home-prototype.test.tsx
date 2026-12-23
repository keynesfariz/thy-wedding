// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HomePrototype } from '@/app/(saas)/prototype/home-order/home-prototype';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(location.search),
}));
afterEach(cleanup);
const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const names = () =>
  screen
    .getAllByRole('listitem')
    .map((row) => row.querySelector('button')?.ariaLabel);
it('restores the exact previous order after a saved move', async () => {
  render(<HomePrototype />);
  const before = names();
  click('Move Events up');
  await screen.findByText('Order saved');
  expect(names()[0]).toBe('Reorder Events');
  click('Undo');
  await waitFor(() => expect(names()).toEqual(before));
});
