// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createAgent } from '@ui-sdk/react/agent';
import { Tabbed } from '@/app/(saas)/prototype/event-editor/layouts';
import { SampleGuests } from '@/app/(saas)/prototype/event-editor/schedule';
import { Prototype } from '@/app/(saas)/prototype/event-editor/prototype';
import { instant } from '@/app/(saas)/prototype/event-editor/sample';

const saved = vi.hoisted(() => vi.fn());
vi.mock('@/components/ui/toast', () => ({
  toast: { success: saved, dismiss: vi.fn() },
}));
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
const follow = async (name: string) =>
  fireEvent.click(await screen.findByRole('link', { name }));
const click = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));
it('keeps the countdown pinned and restores focus without selecting a row after changing time zones', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(
    Date.parse('2027-06-10T10:00:00+07:00'),
  );
  render(<Prototype />);
  expect(JSON.stringify(createAgent().snapshot())).toContain('Edit Reception');
  await click('Edit Reception');
  fireEvent.change(await screen.findByLabelText('Time zone'), {
    target: { value: 'America/New_York' },
  });
  await click('Save details');
  await follow('Events');
  const rows = await screen.findAllByRole('listitem');
  expect(rows.at(-1)?.textContent).toContain('Reception');
  expect(rows.at(-1)?.textContent).toContain('Countdown pinned');
  expect(screen.queryByText(/Selected ·/)).toBeNull();
  expect(rows.at(-1)?.hasAttribute('aria-current')).toBe(false);
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Edit Reception' }),
    ),
  );
});
it('restores shared attire without changing wedding labels', async () => {
  render(<Prototype />);
  await click('Edit After party');
  await click('Dress Code');
  await click('Use default dress code');
  await click('Restore default dress code');
  await follow('Events');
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

it('keeps private visibility, a multiline venue and a moved item after saving', async () => {
  history.replaceState(null, '', '?variant=D');
  render(<Prototype />);
  await click('Edit Reception');
  fireEvent.click(await screen.findByRole('radio', { name: 'Private' }));
  fireEvent.change(screen.getByLabelText('Address'), {
    target: { value: 'Glasshouse\nFirst floor' },
  });
  await click('Save details');
  expect(saved).toHaveBeenCalledWith(
    'Reception saved.',
    expect.objectContaining({ id: 'event-editor' }),
  );
  expect(screen.queryByText('Reception saved.')).toBeNull();
  expect(screen.getByText('Private', { selector: 'header span' })).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Rundown' }));
  await click('Move Guest arrival down');
  await follow('Events');
  await click('Edit Reception');
  expect(
    (await screen.findByRole('radio', { name: 'Private' })).getAttribute(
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

it.each(['Start date', 'End date'])(
  'opens only the shared calendar from the %s field',
  async (label) => {
    history.replaceState(null, '', '?variant=D');
    render(<Prototype />);
    await click('Edit After party');
    const field = await screen.findByRole('textbox', { name: label });
    fireEvent.click(field);
    expect(field.matches('input[type="date"]')).toBe(false);
    const trigger = screen.getByRole('button', {
      name: 'Choose ' + label.toLowerCase(),
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    // JSDOM treats popovers as hidden even when open.
    expect(await screen.findByRole('grid', { hidden: true })).toBeTruthy();
  },
);

it('flags impossible typed dates before saving event details', async () => {
  history.replaceState(null, '', '?variant=D');
  render(<Prototype />);
  await click('Edit After party');
  const start = await screen.findByRole('textbox', { name: 'Start date' });
  const end = screen.getByRole('textbox', { name: 'End date' });
  fireEvent.change(start, { target: { value: '2027-02-29' } });
  fireEvent.change(end, { target: { value: '2027-06-31' } });
  await click('Save details');
  expect(start.getAttribute('aria-invalid')).toBe('true');
  expect(end.getAttribute('aria-invalid')).toBe('true');
});

it('opens the current guest list and returns to the guest information tab with drafts intact', async () => {
  history.replaceState(null, '', '?variant=D');
  render(<Prototype />);
  await click('Edit Reception');
  fireEvent.change(await screen.findByLabelText('Subtitle'), {
    target: { value: 'Draft' },
  });
  fireEvent.click(screen.getByRole('tab', { name: 'Guest Information' }));
  await follow('View guest list');
  expect(
    await screen.findByRole('heading', { name: 'Guest list' }),
  ).toBeTruthy();
  expect(screen.getByText('Sari Wijaya')).toBeTruthy();
  expect(screen.queryByText('Kevin Tan')).toBeNull();
  await follow('Guest Information');
  expect(screen.getByRole('tab', { selected: true }).textContent).toContain(
    'Guest Information',
  );
  fireEvent.click(screen.getByRole('tab', { name: /Details & Venue/ }));
  expect(screen.getByDisplayValue('Draft')).toBeTruthy();
});

it('ignores a pin from the instant an event starts and falls back per guest', async () => {
  history.replaceState(null, '', '?variant=D');
  const clock = vi
    .spyOn(Date, 'now')
    .mockReturnValue(Date.parse('2027-06-12T18:30:00+07:00'));
  render(<Prototype />);
  const pin = await screen.findByRole('button', {
    name: 'Pin countdown for Reception',
  });
  expect(pin.matches(':disabled')).toBe(true);
  await click('General Settings');
  fireEvent.click(screen.getByRole('tab', { name: 'Countdown' }));
  expect(
    await screen.findByText('No upcoming events are visible to this guest.'),
  ).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Preview as'), {
    target: { value: 'Nadia Putri' },
  });
  expect(
    await screen.findByRole('heading', { name: 'After party' }),
  ).toBeTruthy();
  clock.mockReturnValue(Date.parse('2027-06-12T23:00:00+07:00'));
  fireEvent(window, new Event('focus'));
  expect(
    await screen.findByText('No upcoming events are visible to this guest.'),
  ).toBeTruthy();
});

it('previews the upcoming pin and preserves it when the countdown is hidden', async () => {
  history.replaceState(null, '', '?variant=D');
  vi.spyOn(Date, 'now').mockReturnValue(
    Date.parse('2027-06-10T10:00:00+07:00'),
  );
  render(<Prototype />);
  await click('General Settings');
  fireEvent.click(screen.getByRole('tab', { name: 'Countdown' }));
  expect(
    await screen.findByRole('heading', { name: 'Reception' }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('switch', { name: 'Show countdown' }));
  expect(screen.queryByRole('heading', { name: 'Reception' })).toBeNull();
  await follow('Events');
  expect(
    screen.queryByRole('button', { name: 'Clear countdown for Reception' }),
  ).toBeNull();
  await click('General Settings');
  fireEvent.click(screen.getByRole('tab', { name: 'Countdown' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Show countdown' }));
  expect(
    await screen.findByRole('heading', { name: 'Reception' }),
  ).toBeTruthy();
});

it('uses a private pin only for invited guests and otherwise picks the earliest public event', async () => {
  history.replaceState(null, '', '?variant=D');
  vi.spyOn(Date, 'now').mockReturnValue(
    Date.parse('2027-06-10T10:00:00+07:00'),
  );
  render(<Prototype />);
  await click('Pin countdown for After party');
  await click('General Settings');
  fireEvent.click(screen.getByRole('tab', { name: 'Countdown' }));
  expect(
    await screen.findByRole('heading', { name: 'Akad Nikah' }),
  ).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Preview as'), {
    target: { value: 'Rafi Pratama' },
  });
  expect(
    await screen.findByRole('heading', { name: 'After party' }),
  ).toBeTruthy();
});

it('links to the filtered dashboard in a separate tab and protects drafts', async () => {
  history.replaceState(null, '', '?variant=D');
  render(<Prototype />);
  await click('Edit Reception');
  fireEvent.change(await screen.findByLabelText('Subtitle'), {
    target: { value: 'Draft' },
  });
  fireEvent.click(screen.getByRole('tab', { name: 'Guest Information' }));
  const link = await screen.findByRole('link', { name: 'View RSVP' });
  expect(link.getAttribute('href')).toBe(
    '/dashboard/weddings/event-editor-demo/guests?occasionId=event-2',
  );
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toContain('noopener');
  await follow('View guest list');
  const discard = vi.spyOn(window, 'confirm').mockReturnValue(false);
  await follow('Events');
  expect(discard).toHaveBeenCalledOnce();
  await follow('Guest Information');
  expect(screen.getByRole('tab', { selected: true }).textContent).toContain(
    'Guest Information',
  );
  fireEvent.click(screen.getByRole('tab', { name: /Details & Venue/ }));
  expect(screen.getByDisplayValue('Draft')).toBeTruthy();
});

it('clears only the saved tab marker when two event forms have drafts', () => {
  const sections = [
    { name: 'Details & Venue', dirty: true, summary: '', body: 'Details' },
    { name: 'Rundown', summary: '', body: 'Items' },
    { name: 'Dress Code', dirty: true, summary: '', body: 'Attire' },
  ];
  const go = vi.fn();
  const { rerender } = render(
    <Tabbed sections={sections} current={0} go={go} />,
  );
  expect(screen.getAllByRole('tab', { name: /Unsaved/ })).toHaveLength(2);
  const savedDetails = sections.map((s, index) =>
    index === 0 ? { ...s, dirty: false } : s,
  );
  rerender(<Tabbed sections={savedDetails} current={0} go={go} />);
  expect(screen.getByRole('tab', { name: /Unsaved/ }).textContent).toContain(
    'Dress Code',
  );
  expect(
    screen.getByRole('tab', { name: 'Details & Venue', selected: true }),
  ).toBeTruthy();
});

it('shows each sample guest’s response for the selected occasion', () => {
  const { rerender } = render(<SampleGuests occasionId="event-2" />);
  expect(screen.getByText('Sari Wijaya').closest('li')?.textContent).toContain(
    'Awaiting RSVP',
  );
  expect(screen.queryByText('Kevin Tan')).toBeNull();
  rerender(<SampleGuests occasionId="event-1" />);
  expect(screen.getByText('Sari Wijaya').closest('li')?.textContent).toContain(
    'Attending',
  );
  expect(screen.queryByText('Rafi Pratama')).toBeNull();
  rerender(<SampleGuests occasionId="all" />);
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  rerender(<SampleGuests occasionId="event-99" />);
  expect(screen.getByText(/No guests have been invited/)).toBeTruthy();
});
