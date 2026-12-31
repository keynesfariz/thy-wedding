// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls, verifyAgentControls } from './agent-controls';
import { derivePartnerLabels } from '@/lib/content/partner-labels';
import { PartnersSection } from '@/components/content/partners';
import { StorageProvider } from '@/components/media-upload';
import { Couple } from '@/components/wedding/wedding-details';
import type { LibraryImage } from '@/lib/media/common';

const { mockSaveContent } = vi.hoisted(() => ({
  mockSaveContent: vi.fn(),
}));
vi.mock('@/lib/content/actions', () => ({ saveContent: mockSaveContent }));
vi.mock('@/lib/wedding/actions', () => ({ checkSlug: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  mockSaveContent.mockReset();
});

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
    textContent: '[popover] { display: block !important }',
  }),
);

const weddingId = crypto.randomUUID();
const portraitA: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/portrait-a.png',
  label: 'portrait-a.png',
  category: 'partner',
  mime_type: 'image/png',
  uses: [],
};
const portraitB: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/portrait-b.webp',
  label: 'portrait-b.webp',
  category: 'gallery',
  mime_type: 'image/webp',
  uses: [],
};
const media = {
  weddingId,
  urls: { [portraitA.id]: portraitA.url, [portraitB.id]: portraitB.url },
};

describe('derivePartnerLabels', () => {
  it('derives labels from distinct roles including free text', () => {
    const labels = derivePartnerLabels([
      { role_label: 'Bride', full_name: 'Ayu Lestari', nickname: 'Ayu' },
      { role_label: 'Groom', full_name: 'Budi Santoso', nickname: 'Budi' },
    ]);

    expect(labels[0]).toEqual({
      group: 'Bride',
      role: 'Bride role',
      fullName: 'Bride full name',
      nickname: 'Bride nickname',
      socialHandle: 'Bride social handle (optional)',
      parentAttribution: 'Bride parent attribution (optional)',
      portrait: 'Bride portrait',
    });
    expect(labels[1]).toEqual({
      group: 'Groom',
      role: 'Groom role',
      fullName: 'Groom full name',
      nickname: 'Groom nickname',
      socialHandle: 'Groom social handle (optional)',
      parentAttribution: 'Groom parent attribution (optional)',
      portrait: 'Groom portrait',
    });

    const freeText = derivePartnerLabels([
      { role_label: 'Mempelai Wanita', full_name: 'Nadia', nickname: 'Nadia' },
      { role_label: 'Celebrant', full_name: 'Raka', nickname: 'Raka' },
    ]);
    expect(freeText[0].fullName).toBe('Mempelai Wanita full name');
    expect(freeText[1].nickname).toBe('Celebrant nickname');
  });

  it('disambiguates identical roles by nickname or full name without numbered labels', () => {
    const byNickname = derivePartnerLabels([
      { role_label: 'Bride', full_name: 'Maya Putri', nickname: 'Maya' },
      { role_label: 'bride', full_name: 'Sari Dewi', nickname: 'Sari' },
    ]);

    expect(byNickname[0].group).toBe('Bride (Maya)');
    expect(byNickname[0].fullName).toBe('Bride (Maya) full name');
    expect(byNickname[1].group).toBe('bride (Sari)');
    expect(byNickname[1].nickname).toBe('bride (Sari) nickname');

    const byFullName = derivePartnerLabels([
      { role_label: 'Partner', full_name: 'Alex Tan', nickname: 'Alex' },
      { role_label: 'Partner', full_name: 'Alex Lim', nickname: 'Alex' },
    ]);

    expect(byFullName[0].group).toBe('Partner (Alex Tan)');
    expect(byFullName[1].group).toBe('Partner (Alex Lim)');
  });

  it('uses descriptive non-numbered groups when roles are identical or empty with no names', () => {
    const identicalEmpty = derivePartnerLabels([
      { role_label: 'Partner', full_name: '', nickname: '' },
      { role_label: 'Partner', full_name: '', nickname: '' },
    ]);

    expect(identicalEmpty[0].group).toBe('First partner');
    expect(identicalEmpty[0].fullName).toBe('First partner full name');
    expect(identicalEmpty[1].group).toBe('Second partner');
    expect(identicalEmpty[1].fullName).toBe('Second partner full name');

    const emptyRoles = derivePartnerLabels([
      { role_label: '   ', full_name: '', nickname: '' },
      { role_label: '', full_name: 'Jordan Lee', nickname: 'Jordan' },
    ]);

    expect(emptyRoles[0].group).toBe('First partner');
    expect(emptyRoles[0].role).toBe('First partner role');
    expect(emptyRoles[1].group).toBe('Jordan');
    expect(emptyRoles[1].fullName).toBe('Jordan full name');

    for (const entry of [...identicalEmpty, ...emptyRoles]) {
      expect(entry.group).not.toMatch(/Partner\s*[12]/i);
      expect(entry.fullName).not.toMatch(/Partner\s*[12]/i);
    }
  });
});

describe('PartnersSection', () => {
  it('places editable role first, derives dynamic labels, and explains required markers once', () => {
    render(
      <StorageProvider full={false} images={[portraitA, portraitB]}>
        <PartnersSection
          media={media}
          partners={[
            {
              role_label: 'Bride',
              full_name: 'Ayu Lestari',
              nickname: 'Ayu',
              photo_media_id: portraitA.id,
            },
            {
              role_label: 'Groom',
              full_name: 'Budi Santoso',
              nickname: 'Budi',
              photo_media_id: null,
            },
          ]}
        />
      </StorageProvider>,
    );

    expect(screen.getAllByText(/marked with/i)).toHaveLength(1);

    const brideRole = screen.getByLabelText('Bride role');
    const brideFullName = screen.getByLabelText('Bride full name');
    expect(
      brideRole.compareDocumentPosition(brideFullName) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    screen.getByLabelText('Groom role').focus();
    fireEvent.click(screen.getByRole('button', { name: 'Swap order' }));
    expect(document.activeElement).toBe(screen.getByLabelText('Groom role'));

    // Changing Groom to Bride disambiguates both groups by nickname.
    fireEvent.change(screen.getByLabelText('Groom role'), {
      target: { value: 'Bride' },
    });
    expect(screen.getByLabelText('Bride (Ayu) full name')).toBeTruthy();
    expect(screen.getByLabelText('Bride (Budi) full name')).toBeTruthy();

    // Free text role updates labels immediately.
    fireEvent.change(screen.getByLabelText('Bride (Budi) role'), {
      target: { value: 'Mempelai Pria' },
    });
    expect(screen.getByLabelText('Mempelai Pria full name')).toBeTruthy();
    expect(screen.getByLabelText('Bride full name')).toBeTruthy();
  });

  it('keeps portrait selection, replacement, and removal local until saved and restores prior values on Cancel', async () => {
    mockSaveContent.mockResolvedValue(null);
    render(
      <StorageProvider full images={[portraitA, portraitB]}>
        <PartnersSection
          media={media}
          partners={[
            {
              role_label: 'Bride',
              full_name: 'Ayu Lestari',
              nickname: 'Ayu',
              photo_media_id: portraitA.id,
            },
            {
              role_label: 'Groom',
              full_name: 'Budi Santoso',
              nickname: 'Budi',
              photo_media_id: null,
            },
          ]}
        />
      </StorageProvider>,
    );

    // Existing portrait is shown.
    expect(screen.getByRole('img', { name: 'Bride portrait' })).toBeTruthy();

    // Replace Bride portrait with portraitB at full quota — must stay local.
    fireEvent.click(
      screen.getByRole('button', { name: 'Replace Bride portrait' }),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Select Bride portrait',
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /portrait-b/i }),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Use image' }));
    expect(mockSaveContent).not.toHaveBeenCalled();

    // Also edit a text field, then Cancel — restores original text and portraitA.
    fireEvent.change(screen.getByLabelText('Bride full name'), {
      target: { value: 'Temporary Name' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      (screen.getByLabelText('Bride full name') as HTMLInputElement).value,
    ).toBe('Ayu Lestari');
    expect(
      screen.getByRole('img', { name: 'Bride portrait' }).getAttribute('src'),
    ).toBe(portraitA.url);
    expect(mockSaveContent).not.toHaveBeenCalled();

    // Now remove Bride portrait and select portraitB for Groom, then Save.
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Bride portrait' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Choose or upload Groom portrait' }),
    );
    const groomDialog = screen.getByRole('dialog', {
      name: 'Select Groom portrait',
    });
    fireEvent.click(
      within(groomDialog).getByRole('button', { name: /portrait-b/i }),
    );
    fireEvent.click(
      within(groomDialog).getByRole('button', { name: 'Use image' }),
    );
    expect(mockSaveContent).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Save Couple' }));
    await screen.findByText('Couple saved');
    expect(mockSaveContent).toHaveBeenCalledWith(weddingId, {
      partners: [
        expect.objectContaining({
          role_label: 'Bride',
          full_name: 'Ayu Lestari',
          nickname: 'Ayu',
          photo_media_id: null,
        }),
        expect.objectContaining({
          role_label: 'Groom',
          full_name: 'Budi Santoso',
          nickname: 'Budi',
          photo_media_id: portraitB.id,
        }),
      ],
    });
  });

  it('associates required errors, focuses the first invalid field, and preserves input on validation or server failure', async () => {
    mockSaveContent.mockResolvedValueOnce('Unable to save. Try again.');
    render(
      <StorageProvider full={false} images={[]}>
        <PartnersSection
          media={media}
          partners={[
            { role_label: 'Bride', full_name: 'Ayu Lestari', nickname: 'Ayu' },
            {
              role_label: 'Groom',
              full_name: 'Budi Santoso',
              nickname: 'Budi',
            },
          ]}
        />
      </StorageProvider>,
    );

    const brideFullName = screen.getByLabelText('Bride full name');
    expect(brideFullName.hasAttribute('required')).toBe(true);
    expect(brideFullName.getAttribute('aria-required')).toBe('true');

    // Clear required fields to trigger client validation.
    fireEvent.change(brideFullName, { target: { value: '   ' } });
    fireEvent.change(screen.getByLabelText('Groom nickname'), {
      target: { value: '' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save Couple' }));
    expect(mockSaveContent).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(brideFullName);
    expect(brideFullName.getAttribute('aria-invalid')).toBe('true');
    const describedBy = brideFullName.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)?.textContent).toMatch(
      /Bride full name/i,
    );

    // Fill missing fields, submit, and simulate server failure — values remain intact.
    fireEvent.change(brideFullName, { target: { value: 'Ayu Lestari' } });
    fireEvent.change(screen.getByLabelText('Groom nickname'), {
      target: { value: 'Budi' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Couple' }));

    await screen.findByText('Unable to save. Try again.');
    expect((brideFullName as HTMLInputElement).value).toBe('Ayu Lestari');
    expect(
      (screen.getByLabelText('Groom nickname') as HTMLInputElement).value,
    ).toBe('Budi');
  });

  it('exposes named accessible controls for agents', async () => {
    render(
      <StorageProvider full={false} images={[portraitA]}>
        <PartnersSection
          media={media}
          partners={[
            { role_label: 'Bride', full_name: 'Ayu', nickname: 'Ayu' },
            { role_label: 'Groom', full_name: 'Budi', nickname: 'Budi' },
          ]}
        />
      </StorageProvider>,
    );

    const agent = createAgent();
    const names = expectNamedControls(agent);
    expect(names).toContain('Bride role');
    expect(names).toContain('Groom full name');
    await verifyAgentControls(agent, [
      ['Groom nickname', 'Bud'],
      ['Swap order'],
    ]);
  });
});

describe('Wedding creation Couple form', () => {
  it('puts editable role first and derives labels without numbered Partner headings', () => {
    render(<Couple askName={false} locale="en" onLocaleChange={() => {}} />);

    const brideRole = screen.getByLabelText('Bride role');
    const brideFullName = screen.getByLabelText('Bride full name');
    expect(
      brideRole.compareDocumentPosition(brideFullName) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText(/Partner 1/i)).toBeNull();
    expect(screen.queryByText(/Partner 2/i)).toBeNull();

    fireEvent.change(screen.getByLabelText('Groom role'), {
      target: { value: 'Bride' },
    });
    fireEvent.change(brideFullName, { target: { value: 'Maya' } });
    fireEvent.change(screen.getByLabelText('Second bride full name'), {
      target: { value: 'Sari' },
    });
    expect(screen.getByLabelText('Bride (Maya) full name')).toBeTruthy();
    expect(screen.getByLabelText('Bride (Sari) full name')).toBeTruthy();
  });
});
