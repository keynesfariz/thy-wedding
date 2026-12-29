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
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: '[popover]:not([hidden]) { display: block !important }',
  }),
);

const STUDIO_ID = '11111111-1111-4111-8111-111111111111';
const COMMUNITY_ID = '22222222-2222-4222-8222-222222222222';

const catalog = [
  { code: 'base_wedding', label: 'Base Wedding', price_idr: 99_000 },
  { code: 'feature_smart_rsvp', label: 'Smart RSVP', price_idr: 79_000 },
  { code: 'feature_photo_gallery', label: 'Photo Gallery', price_idr: 39_000 },
];
const designs = [
  {
    id: STUDIO_ID,
    name: 'Garden',
    kind: 'studio' as const,
    creatorDisplayName: null,
    studioPriceIdr: 149_000,
  },
  {
    id: COMMUNITY_ID,
    name: 'Kembang',
    kind: 'community' as const,
    creatorDisplayName: 'Nadia',
    studioPriceIdr: 0,
  },
];
const timeZones = ['UTC', 'Asia/Jakarta'];

function advanceToStartingDesignStep() {
  fireEvent.change(screen.getByLabelText('Bride full name'), {
    target: { value: 'Ayu Lestari' },
  });
  fireEvent.change(screen.getByLabelText('Groom full name'), {
    target: { value: 'Budi Santoso' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.change(screen.getByLabelText('Date and time'), {
    target: { value: '2031-05-01T10:00' },
  });
  fireEvent.change(screen.getByLabelText('Venue name'), {
    target: { value: 'Pendopo' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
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

    advanceToStartingDesignStep();
    const stepThreeNames = expectNamedControls(agent);
    expect(stepThreeNames).toContain('Starting design');
    expect(stepThreeNames).toContain('Preview Garden');
    expect(stepThreeNames).toContain('Preview Kembang');
  });
});

describe('Wedding setup Wizard — starting designs', () => {
  it('renders a keyboard-operated starting design grid with distinct Blank and AI illustrations, sandboxed thumbnails, and independent enlarged preview', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes(COMMUNITY_ID)) {
        return new Response('Server error', {
          status: 500,
          headers: { 'content-type': 'text/plain' },
        });
      }
      return new Response('<!doctype html><html><body>Garden</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <Wizard
        askName={false}
        catalog={catalog}
        designs={designs}
        timeZones={timeZones}
      />,
    );

    // Thumbnails stay unmounted and unfetched until Step 3 is active.
    expect(document.querySelectorAll('iframe')).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();

    advanceToStartingDesignStep();

    // Distinct Blank and Start with AI illustrations.
    expect(document.querySelector('[data-illustration="blank"]')).toBeTruthy();
    expect(document.querySelector('[data-illustration="ai"]')).toBeTruthy();

    // Blank starter is selected by default with checkmark and border marker.
    const blankRadio = screen.getByRole('radio', { name: /Blank starter/i });
    expect(blankRadio.getAttribute('aria-checked')).toBe('true');
    expect(
      blankRadio
        .closest('[data-slot="starting-design-card"]')
        ?.getAttribute('data-selected'),
    ).toBe('true');

    // Eligible Studio and Open Community Designs fetch thumbnails and render sandboxed srcDoc iframes.
    await waitFor(() => {
      const gardenThumb = document.querySelector(
        'iframe[title="Garden thumbnail"]',
      );
      expect(gardenThumb).toBeTruthy();
      expect(gardenThumb?.getAttribute('sandbox')).toBe('');
      expect(gardenThumb?.getAttribute('srcdoc')).toContain('Garden');
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `/preview/gallery/${STUDIO_ID}?page=home&thumb=1`,
      expect.objectContaining({ credentials: 'same-origin' }),
    );
    expect(screen.getByText('ThyWedding Studio')).toBeTruthy();
    expect(screen.getByText('Nadia')).toBeTruthy();
    expect(screen.getByText(/Rp\s*149\.000/)).toBeTruthy();

    // HTTP 500 thumbnail response falls back cleanly without changing selection.
    expect(await screen.findByText(/Preview unavailable/i)).toBeTruthy();
    expect(blankRadio.getAttribute('aria-checked')).toBe('true');

    // Separate enlarged Preview opens a dialog without changing the selected design.
    fireEvent.click(screen.getByRole('button', { name: 'Preview Garden' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    const previewFrame = document.querySelector(
      'iframe[title="Garden enlarged preview"]',
    );
    expect(previewFrame?.getAttribute('src')).toBe(
      `/preview/gallery/${STUDIO_ID}?page=home`,
    );
    expect(blankRadio.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(
      document.querySelector('iframe[title="Garden enlarged preview"]'),
    ).toBeNull();
    expect(blankRadio.getAttribute('aria-checked')).toBe('true');

    // Keyboard navigation moves selection within the radio group.
    blankRadio.focus();
    fireEvent.keyDown(blankRadio, { key: 'ArrowRight' });
    const aiRadio = screen.getByRole('radio', { name: /Start with AI/i });
    expect(aiRadio.getAttribute('aria-checked')).toBe('true');
  });

  it('shows Preview unavailable when thumbnail fetch rejects with a network error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );

    render(
      <Wizard
        askName={false}
        catalog={catalog}
        designs={[designs[0]]}
        timeZones={timeZones}
      />,
    );

    advanceToStartingDesignStep();

    expect(await screen.findByText(/Preview unavailable/i)).toBeTruthy();
    expect(
      screen
        .getByRole('radio', { name: /Blank starter/i })
        .getAttribute('aria-checked'),
    ).toBe('true');
  });

  it('updates the estimate when a paid Studio Design is selected or deselected and explains payment timing', () => {
    render(
      <Wizard
        askName={false}
        catalog={catalog}
        designs={designs}
        timeZones={timeZones}
      />,
    );

    advanceToStartingDesignStep();

    // Base wedding only (Rp 99.000) when Blank is selected.
    expect(screen.getByText(/Estimated total Rp\s*99\.000/)).toBeTruthy();
    expect(screen.getByText(/pay only when publishing/i)).toBeTruthy();

    // Selecting paid Studio Design adds Rp 149.000 -> Rp 248.000.
    fireEvent.click(screen.getByRole('radio', { name: /Garden/i }));
    expect(screen.getByText(/Estimated total Rp\s*248\.000/)).toBeTruthy();
    expect(screen.getByText(/Includes Garden/i)).toBeTruthy();
    expect(screen.getByText(/pay only when publishing/i)).toBeTruthy();

    // Switching to Free Community Design removes the Studio Design charge.
    fireEvent.click(screen.getByRole('radio', { name: /Kembang/i }));
    expect(screen.getByText(/Estimated total Rp\s*99\.000/)).toBeTruthy();
    expect(screen.queryByText(/Includes Garden/i)).toBeNull();
  });

  it('retains Blank and Start with AI when the gallery is empty and explains an unavailable incoming remix', () => {
    mockSearchParams.value = new URLSearchParams(
      'remix=33333333-3333-4333-8333-333333333333',
    );
    render(
      <Wizard
        askName={false}
        catalog={catalog}
        designs={[]}
        timeZones={timeZones}
      />,
    );

    advanceToStartingDesignStep();

    expect(
      screen
        .getByRole('radio', { name: /Blank starter/i })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(screen.getByRole('radio', { name: /Start with AI/i })).toBeTruthy();
    expect(screen.getByText(/no longer available/i)).toBeTruthy();
    expect(screen.getByText(/No Shared Gallery designs/i)).toBeTruthy();
  });

  it('explains availability loss on submit, removes the unavailable design, and allows reselection', async () => {
    mockSearchParams.value = new URLSearchParams(`remix=${STUDIO_ID}`);
    mockCreateWedding.mockResolvedValueOnce({
      field: 'design',
      unavailableDesignId: STUDIO_ID,
      message:
        'This starting design is no longer available in the Shared Gallery. Choose another starting design to continue.',
    });

    render(
      <Wizard
        askName={false}
        catalog={catalog}
        designs={designs}
        timeZones={timeZones}
      />,
    );

    advanceToStartingDesignStep();
    expect(
      screen
        .getByRole('radio', { name: /Garden/i })
        .getAttribute('aria-checked'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Create wedding' }));

    expect(
      await screen.findByText(
        /This starting design is no longer available in the Shared Gallery/i,
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('radio', { name: /Garden/i })).toBeNull();
    expect(
      screen
        .getByRole('radio', { name: /Blank starter/i })
        .getAttribute('aria-checked'),
    ).toBe('true');
    // Paid Studio Design charge is removed from the estimate after fallback to Blank.
    expect(screen.getByText(/Estimated total Rp\s*99\.000/)).toBeTruthy();
  });
});
