// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls, verifyAgentControls } from './agent-controls';

const { mockCheckSlug, mockCreateWedding, mockSearchParams } = vi.hoisted(
  () => ({
    mockCheckSlug: vi.fn(),
    mockCreateWedding: vi.fn(),
    mockSearchParams: { value: new URLSearchParams() },
  }),
);

vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams.value,
}));
vi.mock('@/lib/wedding/actions', () => ({
  checkSlug: mockCheckSlug,
  createWedding: mockCreateWedding,
}));

import { Wizard } from '@/components/wedding/wizard';

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
document.elementFromPoint = () => null;
document.elementsFromPoint = () => [];
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const catalog = [
  { code: 'base_wedding', label: 'Base Wedding', price_idr: 99_000 },
  { code: 'feature_smart_rsvp', label: 'Smart RSVP', price_idr: 79_000 },
  { code: 'feature_photo_gallery', label: 'Photo Gallery', price_idr: 39_000 },
];
const designs = [
  { id: '11111111-1111-4111-8111-111111111111', label: 'studio · Garden' },
];
const timeZones = ['UTC', 'Asia/Jakarta'];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mockSearchParams.value = new URLSearchParams();
});

describe('Wedding setup Wizard', () => {
  it('suggests a live normalized URL from first names then nicknames without fictitious placeholders', () => {
    render(
      <Wizard
        askName={false}
        catalog={catalog}
        designs={designs}
        timeZones={timeZones}
      />,
    );

    expect(screen.queryByPlaceholderText(/sam-and-alex/i)).toBeNull();
    expect(screen.getByText(/Assigned when you create/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Bride full name'), {
      target: { value: 'Renée Lestari' },
    });
    fireEvent.change(screen.getByLabelText('Groom full name'), {
      target: { value: 'Budi Santoso' },
    });
    expect(screen.getByText('/wedding/renee-and-budi')).toBeTruthy();

    // Nickname takes precedence over first name in Partner order.
    fireEvent.change(screen.getByLabelText('Bride nickname'), {
      target: { value: 'Nana' },
    });
    expect(screen.getByText('/wedding/nana-and-budi')).toBeTruthy();

    // Non-Latin names clear the preview and keep creation assignment notice.
    fireEvent.change(screen.getByLabelText('Bride full name'), {
      target: { value: '🌸' },
    });
    fireEvent.change(screen.getByLabelText('Bride nickname'), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText('Groom full name'), {
      target: { value: '✨' },
    });
    expect(screen.queryByText(/\/wedding\//)).toBeNull();
    expect(screen.getByText(/Assigned when you create/i)).toBeTruthy();
  });

  it('stops automatic URL replacement on Customize, checks availability, and resumes on Reset to suggested URL', async () => {
    mockCheckSlug.mockResolvedValue({ available: true, message: 'Available' });
    render(
      <Wizard
        askName={false}
        catalog={catalog}
        designs={designs}
        timeZones={timeZones}
      />,
    );

    fireEvent.change(screen.getByLabelText('Bride full name'), {
      target: { value: 'Ayu Lestari' },
    });
    fireEvent.change(screen.getByLabelText('Groom full name'), {
      target: { value: 'Budi Santoso' },
    });
    expect(screen.getByText('/wedding/ayu-and-budi')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));

    const urlInput = screen.getByRole('textbox', {
      name: 'Wedding URL',
    }) as HTMLInputElement;
    expect(urlInput.value).toBe('ayu-and-budi');
    expect(urlInput.getAttribute('placeholder')).toBeFalsy();

    // Changing a custom URL stops automatic replacement when partner names change.
    fireEvent.change(urlInput, { target: { value: 'our-custom-day' } });
    fireEvent.change(screen.getByLabelText('Bride nickname'), {
      target: { value: 'Nana' },
    });
    expect(urlInput.value).toBe('our-custom-day');

    await waitFor(() => {
      expect(mockCheckSlug).toHaveBeenCalledWith('our-custom-day');
    });
    expect(await screen.findByText('Available')).toBeTruthy();

    // Resetting resumes automatic suggestion from current names/nicknames.
    fireEvent.click(
      screen.getByRole('button', { name: 'Reset to suggested URL' }),
    );
    expect(screen.queryByRole('textbox', { name: 'Wedding URL' })).toBeNull();
    expect(screen.getByText('/wedding/nana-and-budi')).toBeTruthy();
  });

  it('validates required fields inline, focuses the first invalid field, and explains required markers once', () => {
    render(
      <Wizard
        askName={false}
        catalog={catalog}
        designs={designs}
        timeZones={timeZones}
      />,
    );

    expect(screen.getAllByText(/marked with/i)).toHaveLength(1);

    const brideFullName = screen.getByLabelText('Bride full name');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(document.activeElement).toBe(brideFullName);
    expect(brideFullName.getAttribute('aria-invalid')).toBe('true');
    const describedBy = brideFullName.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)?.textContent).toMatch(
      /Bride full name/i,
    );

    // Identical roles disambiguate with names.
    fireEvent.change(screen.getByLabelText('Groom role'), {
      target: { value: 'Bride' },
    });
    fireEvent.change(screen.getByLabelText('First bride full name'), {
      target: { value: 'Maya' },
    });
    fireEvent.change(screen.getByLabelText('Second bride full name'), {
      target: { value: 'Sari' },
    });
    expect(screen.getByLabelText('Bride (Maya) full name')).toBeTruthy();
    expect(screen.getByLabelText('Bride (Sari) full name')).toBeTruthy();
  });

  it('preserves inputs, incoming features, and selected design across steps and recovers from a custom URL conflict', async () => {
    mockSearchParams.value = new URLSearchParams(
      'features=smart_rsvp&remix=11111111-1111-4111-8111-111111111111',
    );
    mockCheckSlug.mockResolvedValue({ available: true, message: 'Available' });
    mockCreateWedding.mockResolvedValue({
      field: 'slug',
      message:
        'This URL is taken. Choose another or reset to the suggested URL.',
    });

    render(
      <Wizard
        askName
        catalog={catalog}
        designs={designs}
        timeZones={timeZones}
      />,
    );

    fireEvent.change(screen.getByLabelText('Display name'), {
      target: { value: 'Ayu & Budi' },
    });
    fireEvent.change(screen.getByLabelText('Bride full name'), {
      target: { value: 'Ayu Lestari' },
    });
    fireEvent.change(screen.getByLabelText('Groom full name'), {
      target: { value: 'Budi Santoso' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Wedding URL' }), {
      target: { value: 'taken-url' },
    });

    // Step 0 -> Step 1
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2031-05-01T10:00' },
    });
    fireEvent.change(screen.getByLabelText('Venue name'), {
      target: { value: 'Pendopo' },
    });

    // Step 1 -> Step 2 (incoming feature preserved)
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const rsvpCheckbox = screen.getByRole('checkbox', { name: /Smart RSVP/ });
    expect(rsvpCheckbox.getAttribute('aria-checked')).toBe('true');

    // Step 2 -> Step 3 (incoming remix preserved)
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const remixRadio = screen.getByRole('radio', { name: /Garden/ });
    expect(remixRadio.getAttribute('aria-checked')).toBe('true');

    // Submit -> server returns slug conflict -> returns to Step 0 preserving everything
    fireEvent.click(screen.getByRole('button', { name: 'Create wedding' }));

    expect(
      await screen.findByText(
        'This URL is taken. Choose another or reset to the suggested URL.',
      ),
    ).toBeTruthy();
    const urlInput = screen.getByRole('textbox', {
      name: 'Wedding URL',
    }) as HTMLInputElement;
    expect(urlInput.value).toBe('taken-url');
    expect(
      (screen.getByLabelText('Bride full name') as HTMLInputElement).value,
    ).toBe('Ayu Lestari');
    expect(
      (screen.getByLabelText('Display name') as HTMLInputElement).value,
    ).toBe('Ayu & Budi');
  });

  it('exposes named accessible controls for agents', async () => {
    render(
      <Wizard
        askName={false}
        catalog={catalog}
        designs={designs}
        timeZones={timeZones}
      />,
    );

    const agent = createAgent();
    const names = expectNamedControls(agent);
    expect(names).toContain('Bride role');
    expect(names).toContain('Bride full name');
    expect(names).toContain('Customize');
    await verifyAgentControls(agent, [['Bride full name', 'Ayu Lestari']]);
  });
});
