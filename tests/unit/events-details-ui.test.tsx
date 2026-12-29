// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';
import { Core } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/core';
import {
  blankDetails,
  type DetailsDraft,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/drafts';

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockVenueMap({
      value,
      onChange,
    }: {
      value: string;
      onChange: (next: string) => void;
    }) {
      return (
        <div data-testid="venue-map" data-coords={value}>
          <button
            type="button"
            onClick={() => onChange('-6.257500, 106.802500')}>
            Move pin
          </button>
        </div>
      );
    },
}));

afterEach(cleanup);

function Harness({
  initial = blankDetails(),
  isNew = false,
  onSave = vi.fn(),
}: {
  initial?: DetailsDraft;
  isNew?: boolean;
  onSave?: (draft: DetailsDraft) => void;
}) {
  const [draft, setDraft] = useState<DetailsDraft>(initial);
  return (
    <Core
      zone="Asia/Jakarta"
      locale="en"
      draft={draft}
      onChange={setDraft}
      dirty
      isNew={isNew}
      onSave={() => onSave(draft)}
    />
  );
}

describe('Details & Venue form (#124)', () => {
  it('renders Public/Private icon radios, editable YYYY-MM-DD calendar popover, inherited zone, and overnight controls', () => {
    const onSave = vi.fn();
    render(
      <Harness
        initial={{
          ...blankDetails(),
          title: 'Dancing',
          startDate: '2027-06-12',
          startTime: '23:40',
        }}
        onSave={onSave}
      />,
    );

    // Public / Private radio group
    const publicRadio = screen.getByRole('radio', { name: 'Public' });
    const privateRadio = screen.getByRole('radio', { name: 'Private' });
    expect(publicRadio.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(privateRadio);
    expect(privateRadio.getAttribute('aria-checked')).toBe('true');

    // No native date picker; editable YYYY-MM-DD input
    const startDate = screen.getByLabelText(/^Start date/i) as HTMLInputElement;
    expect(startDate.type).toBe('text');
    expect(startDate.placeholder).toBe('YYYY-MM-DD');

    // Clicking date input opens Calendar popover
    const chooseBtn = screen.getByRole('button', { name: 'Choose start date' });
    expect(chooseBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(startDate);
    expect(chooseBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('grid', { hidden: true })).toBeTruthy();

    // Closing with Enter and clicking calendar icon button opens the same Calendar popover
    fireEvent.keyDown(startDate, { key: 'Enter' });
    expect(chooseBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(chooseBtn);
    expect(chooseBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('grid', { hidden: true })).toBeTruthy();
    fireEvent.click(chooseBtn);
    expect(chooseBtn.getAttribute('aria-expanded')).toBe('false');

    // Inherited Wedding zone visible
    const tzSelect = screen.getByLabelText(/Time zone/i) as HTMLSelectElement;
    expect(tzSelect.options[0]?.textContent).toContain('Asia/Jakarta');

    // Ending modes: omitted -> Until finish -> Same day -> Later date
    const endsSelect = screen.getByLabelText(/^Ends/i) as HTMLSelectElement;
    expect(screen.queryByLabelText(/^End time/i)).toBeNull();
    expect(screen.queryByLabelText(/^End date/i)).toBeNull();

    fireEvent.change(endsSelect, { target: { value: 'same_day' } });
    expect(screen.getByLabelText(/^End time/i)).toBeTruthy();
    expect(screen.queryByLabelText(/^End date/i)).toBeNull();

    fireEvent.change(endsSelect, { target: { value: 'later_date' } });
    const endDate = screen.getByLabelText(/^End date/i) as HTMLInputElement;
    expect(endDate.type).toBe('text');
    expect(screen.getByLabelText(/^End time/i)).toBeTruthy();

    // Reject end before start and preserve user inputs + zone
    fireEvent.change(tzSelect, { target: { value: 'Asia/Tokyo' } });
    fireEvent.change(endDate, { target: { value: '2027-06-12' } });
    fireEvent.change(screen.getByLabelText(/^End time/i), {
      target: { value: '01:20' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save/i }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(
      /after the start date/i,
    );
    expect(endDate.value).toBe('2027-06-12');
    expect(tzSelect.value).toBe('Asia/Tokyo');

    // Fix end date to overnight 2027-06-13 and save
    fireEvent.change(endDate, { target: { value: '2027-06-13' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/i }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        visibility: 'invite_only',
        timezone: 'Asia/Tokyo',
        startDate: '2027-06-12',
        startTime: '23:40',
        ending: 'later_date',
        endDate: '2027-06-13',
        endTime: '01:20',
      }),
    );

    expectNamedControls(createAgent());
  });

  it('synchronizes venue map pin and editable coordinates in one draft with multiline address and example Maps link', () => {
    const onSave = vi.fn();
    render(
      <Harness
        initial={{
          ...blankDetails(),
          title: 'Reception',
          startDate: '2027-06-12',
          startTime: '19:00',
        }}
        onSave={onSave}
      />,
    );

    const address = screen.getByLabelText(/Address/i);
    expect(address.tagName).toBe('TEXTAREA');

    const mapsLink = screen.getByLabelText(
      /Google Maps link/i,
    ) as HTMLInputElement;
    expect(mapsLink.placeholder).toContain('https://maps.app.goo.gl/');

    const coords = screen.getByLabelText(/Coordinates/i) as HTMLInputElement;
    expect(coords.value).toBe('');

    // Moving pin updates coordinates in the same draft without auto-saving
    fireEvent.click(screen.getByRole('button', { name: 'Move pin' }));
    expect(coords.value).toBe('-6.257500, 106.802500');
    expect(onSave).not.toHaveBeenCalled();

    // Editing coordinates updates map prop in the same draft
    fireEvent.change(coords, { target: { value: '-6.2000, 106.8167' } });
    expect(screen.getByTestId('venue-map').getAttribute('data-coords')).toBe(
      '-6.2000, 106.8167',
    );
  });

  it('allows touch users to focus and edit YYYY-MM-DD in EventDate while opening the calendar popover', () => {
    render(
      <Harness
        initial={{
          ...blankDetails(),
          title: 'Dancing',
          startDate: '2027-06-12',
          startTime: '23:40',
        }}
      />,
    );

    const startDate = screen.getByLabelText(/^Start date/i) as HTMLInputElement;
    const pointerDown = new Event('pointerdown', {
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(pointerDown, 'pointerType', { value: 'touch' });
    startDate.dispatchEvent(pointerDown);

    expect(pointerDown.defaultPrevented).toBe(false);

    fireEvent.click(startDate);
    expect(
      screen
        .getByRole('button', { name: 'Choose start date' })
        .getAttribute('aria-expanded'),
    ).toBe('true');

    fireEvent.change(startDate, { target: { value: '2027-06-13' } });
    expect(startDate.value).toBe('2027-06-13');
  });
});
