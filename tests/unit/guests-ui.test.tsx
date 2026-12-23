// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import { createAgent } from '@ui-sdk/react/agent';
import { BaseQuickLinkWorkspace } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/guests/base-quick-link';
import { GuestsWorkspace } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/guests/guests-workspace';
import type {
  GuestRecord,
  MealOptionSummary,
  OccasionSummary,
} from '@/lib/guests/types';

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/guests/actions',
  () => ({
    createGuestAction: vi.fn().mockResolvedValue({ id: 'new-guest' }),
    updateGuestAction: vi.fn().mockResolvedValue({}),
    deleteGuestAction: vi.fn().mockResolvedValue({}),
    regenerateTokenAction: vi.fn().mockResolvedValue({ token: 'Zz99Yy88Xx77' }),
    toggleInvitationSentAction: vi.fn().mockResolvedValue({}),
    saveWhatsappTemplateAction: vi.fn().mockResolvedValue({}),
    importGuestsBatchAction: vi.fn().mockResolvedValue({ importedCount: 1 }),
  }),
);

afterEach(cleanup);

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

const occasions: OccasionSummary[] = [
  {
    id: 'occ-1',
    title: 'Holy Matrimony',
    visibility: 'invite_only',
    sort_order: 0,
  },
  { id: 'occ-2', title: 'Reception', visibility: 'public', sort_order: 1 },
];

const mealOptions: MealOptionSummary[] = [
  {
    id: 'meal-1',
    occasion_id: 'occ-2',
    label: 'Beef Rendang',
    is_active: true,
    sort_order: 0,
  },
];

const guests: GuestRecord[] = [
  {
    id: 'guest-1',
    display_name: 'Ayu Family',
    phone: '08123456789',
    group_label: 'Family',
    rsvp_token: 'Ab12Cd34Ef56',
    invitation_sent_at: null,
    created_at: '2026-04-01T00:00:00Z',
    rsvps: [
      {
        id: 'rsvp-1',
        occasion_id: 'occ-2',
        max_pax: 3,
        status: 'attending',
        attending_pax: 2,
        dietary_notes: null,
        responded_at: '2026-04-02T00:00:00Z',
        meals: [{ meal_option_id: 'meal-1', quantity: 2 }],
      },
    ],
  },
  {
    id: 'guest-2',
    display_name: 'Budi Colleague',
    phone: '08129999999',
    group_label: 'Office',
    rsvp_token: 'Gh78Ij90Kl12',
    invitation_sent_at: '2026-04-03T00:00:00Z',
    created_at: '2026-04-02T00:00:00Z',
    rsvps: [
      {
        id: 'rsvp-2',
        occasion_id: 'occ-2',
        max_pax: 2,
        status: 'pending',
        attending_pax: null,
        dietary_notes: null,
        responded_at: null,
        meals: [],
      },
    ],
  },
];

function renderWorkspace(searchParams = '') {
  render(
    <GuestsWorkspace
      wedding={{
        id: 'wed-1',
        slug: 'ayu-budi',
        locale: 'en',
        coupleName: 'Ayu & Budi',
        defaultMaxPax: 2,
        initialTemplate: 'Hi {guest_name}, welcome to {couple_name}: {link}',
      }}
      occasions={occasions}
      mealOptions={mealOptions}
      guests={guests}
    />,
    { wrapper: withNuqsTestingAdapter({ searchParams, hasMemory: true }) },
  );
}

describe('Guests & RSVP Dashboard UI', () => {
  it('loads all five filters from a shared URL and combines them', () => {
    renderWorkspace(
      '?query=Budi+Colleague&group=Office&occasionId=occ-2&status=pending&sent=sent',
    );
    expect(screen.getByDisplayValue('Budi Colleague')).toBeTruthy();
    for (const [label, value] of [
      ['group', 'Office'],
      ['Occasion', 'occ-2'],
      ['RSVP status', 'pending'],
      ['invitation sent', 'sent'],
    ]) {
      expect(screen.getByLabelText('Filter by ' + label)).toHaveProperty(
        'value',
        value,
      );
    }
    expect(screen.queryAllByText('Ayu Family')).toHaveLength(0);
    expect(screen.getAllByText('Budi Colleague').length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Filter by RSVP status'), {
      target: { value: 'attending' },
    });
    expect(screen.queryAllByText('Budi Colleague')).toHaveLength(0);
  });

  it('ignores unsupported values and other weddings’ groups and occasions', () => {
    renderWorkspace(
      '?group=Unknown&occasionId=foreign&status=unknown&sent=maybe',
    );
    for (const filter of screen.getAllByLabelText(/^Filter by /)) {
      expect(filter).toHaveProperty('value', 'all');
    }
    expect(screen.getAllByText('Ayu Family').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Budi Colleague').length).toBeGreaterThan(0);
  });

  it('renders Smart RSVP workspace with KPIs, filters, wa.me links, and accessible controls', () => {
    renderWorkspace();

    expect(screen.getByText('Invited Parties')).toBeTruthy();
    expect(screen.getByText('Attending Pax')).toBeTruthy();
    expect(screen.getAllByText('Ayu Family').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Budi Colleague').length).toBeGreaterThan(0);

    const searchInput = screen.getByLabelText('Search guests by name or phone');
    fireEvent.change(searchInput, { target: { value: '0812999' } });
    expect(screen.queryAllByText('Ayu Family')).toHaveLength(0);
    expect(screen.getAllByText('Budi Colleague').length).toBeGreaterThan(0);

    const whatsappLinks = screen.getAllByLabelText(
      'Send WhatsApp to Budi Colleague',
    );
    expect(whatsappLinks[0]?.getAttribute('href')).toContain(
      'https://wa.me/628129999999?text=',
    );

    const deleteButtons = screen.getAllByLabelText('Delete Budi Colleague');
    fireEvent.click(deleteButtons[0]!);
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    const unlabeled = createAgent()
      .snapshot()
      .filter(
        (entry) =>
          !entry.offPage &&
          entry.component !== 'more' &&
          entry.component !== 'closed' &&
          !entry.label,
      );
    expect(unlabeled).toEqual([]);
  });

  it('renders Base-tier ?to= Quick Link Generator with sanitization and Billing link', () => {
    render(
      <BaseQuickLinkWorkspace
        weddingId="wed-1"
        slug="ayu-budi"
        locale="en"
        coupleName="Ayu & Budi"
        initialTemplate="Hi {guest_name}, {link}"
      />,
    );

    const nameInput = screen.getByLabelText('Guest Name');
    fireEvent.change(nameInput, {
      target: { value: '  Rina\u200B & Family  ' },
    });

    expect(
      screen.getByText(/\/wedding\/ayu-budi\?to=Rina%20%26%20Family/),
    ).toBeTruthy();
    const billingLink = screen.getByText('Explore Billing & Features');
    expect(billingLink.getAttribute('href')).toBe(
      '/dashboard/weddings/wed-1/billing',
    );

    const unlabeled = createAgent()
      .snapshot()
      .filter(
        (entry) =>
          !entry.offPage &&
          entry.component !== 'more' &&
          entry.component !== 'closed' &&
          !entry.label,
      );
    expect(unlabeled).toEqual([]);
  });
});
