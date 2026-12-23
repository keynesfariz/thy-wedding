// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createAgent } from '@ui-sdk/react/agent';
import { Prototype } from '@/app/(saas)/prototype/event-editor/prototype';
import { instant } from '@/app/(saas)/prototype/event-editor/sample';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(location.search),
}));
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  history.replaceState(null, '', '?variant=A');
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const click = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));
it('keeps the countdown and the selected event together after changing time zones', async () => {
  render(<Prototype />);
  expect(JSON.stringify(createAgent().snapshot())).toContain('Edit Reception');
  await click('Edit Reception');
  fireEvent.change(await screen.findByLabelText('Time zone'), {
    target: { value: 'America/New_York' },
  });
  await click('Save details');
  await click('Events');
  const rows = await screen.findAllByRole('listitem');
  expect(rows.at(-1)?.textContent).toContain('Reception');
  expect(rows.at(-1)?.textContent).toContain('Countdown pinned');
  expect(rows.at(-1)?.getAttribute('aria-current')).toBe('true');
});
it('restores shared attire without changing wedding labels', async () => {
  render(<Prototype />);
  await click('Edit After party');
  await click('Dress Code');
  await click('Use Wedding default');
  await click('Restore Wedding default');
  await click('Events');
  await click('Edit After party');
  await click('Dress Code');
  expect(await screen.findByText('Garden formal')).toBeTruthy();
  expect(screen.getByText('Untuk Wanita')).toBeTruthy();
});
it('rejects skipped and repeated wall times', () => {
  expect(instant('2027-03-14', '02:30', 'America/New_York')).toBeNaN();
  expect(instant('2027-11-07', '01:30', 'America/New_York')).toBeNaN();
});

it('keeps the unsaved details separate from a Rundown change in tabs', async () => {
  history.replaceState(null, '', '?variant=D');
  render(<Prototype />);
  await click('Edit Reception');
  const subtitle = await screen.findByLabelText('Subtitle');
  fireEvent.change(subtitle, { target: { value: 'Evening celebration' } });
  fireEvent.click(screen.getByRole('tab', { name: 'Rundown' }));
  expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
  await click('Move Guest arrival down');
  fireEvent.click(screen.getByRole('tab', { name: /Details & Venue/ }));
  expect(screen.getByDisplayValue('Evening celebration')).toBeTruthy();
  expect(
    screen
      .getByRole('tab', { name: /Details & Venue/ })
      .getAttribute('aria-selected'),
  ).toBe('true');
});

it('keeps invite-only visibility, a multiline venue and a moved item after saving', async () => {
  history.replaceState(null, '', '?variant=D');
  render(<Prototype />);
  await click('Edit Reception');
  fireEvent.click(await screen.findByRole('radio', { name: 'Invite only' }));
  fireEvent.change(screen.getByLabelText('Address'), {
    target: { value: 'Glasshouse\nFirst floor' },
  });
  await click('Save details');
  fireEvent.click(screen.getByRole('tab', { name: 'Rundown' }));
  await click('Move Guest arrival down');
  await click('Events');
  await click('Edit Reception');
  expect(
    (await screen.findByRole('radio', { name: 'Invite only' })).getAttribute(
      'aria-checked',
    ),
  ).toBe('true');
  expect((screen.getByLabelText('Address') as HTMLTextAreaElement).value).toBe(
    'Glasshouse\nFirst floor',
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Rundown' }));
  expect(screen.getAllByRole('listitem')[0].textContent).toContain(
    'Welcome speech',
  );
});
