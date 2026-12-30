// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  withNuqsTestingAdapter,
  type UrlUpdateEvent,
} from 'nuqs/adapters/testing';
import { expectNamedControls, verifyAgentControls } from './agent-controls';
import { createAgent } from '@ui-sdk/react/agent';
import type { Tables } from '@/lib/supabase/database.types';
import { BaseQuickLinkWorkspace } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/guests/base-quick-link';
import { GuestsWorkspace } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/guests/guests-workspace';
import type {
  GuestRecord,
  MealOptionSummary,
  OccasionSummary,
} from '@/lib/guests/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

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

const agent = createAgent();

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

const smartRsvpFeature: Tables<'wedding_features'> = {
  id: 'feat-smart-rsvp',
  wedding_id: 'wed-1',
  feature_key: 'smart_rsvp',
  is_paid_feature: true,
  enabled: true,
  billing_status: 'paid',
  sort_order: 11,
  display_title: 'RSVP',
  subtitle: '',
  nav_label: 'RSVP',
  banner_media_id: null,
  show_banner: false,
  updated_at: '2026-04-01T00:00:00Z',
};

function renderWorkspace(
  searchParams = '',
  rows = guests,
  onUrlUpdate?: (event: UrlUpdateEvent) => void,
) {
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
      guests={rows}
      feature={smartRsvpFeature}
      media={{ weddingId: 'wed-1', urls: {} }}
      owner
    />,
    {
      wrapper: withNuqsTestingAdapter({
        searchParams,
        hasMemory: true,
        onUrlUpdate,
      }),
    },
  );
}

describe('Guests & RSVP Dashboard UI', () => {
  it('filters a group literally named all independently of All groups', () => {
    renderWorkspace('?group=all', [
      { ...guests[0]!, group_label: 'all' },
      guests[1]!,
    ]);
    expect(
      screen
        .getByRole('tablist', { name: 'Guest workspace sections' })
        .getAttribute('data-variant'),
    ).toBe('line');
    expect(screen.getAllByText('Ayu Family').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Budi Colleague')).toHaveLength(0);
  });

  it('lets an agent find and change each guest filter', async () => {
    renderWorkspace();
    await verifyAgentControls(agent, [
      ['Search guests by name or phone', 'Budi'],
      ['Filter by group', 'Office'],
      ['Filter by Event', 'Reception'],
      ['Filter by RSVP status', 'Awaiting RSVP'],
      ['Filter by invitation sent', 'Sent'],
    ]);
    expect(screen.queryAllByText('Ayu Family')).toHaveLength(0);
    expect(screen.getAllByText('Budi Colleague').length).toBeGreaterThan(0);
  });

  it('loads all five filters from a shared URL and combines them', async () => {
    renderWorkspace(
      '?query=Budi+Colleague&group=Office&occasionId=occ-2&status=pending&sent=sent',
    );
    expect(screen.getByDisplayValue('Budi Colleague')).toBeTruthy();
    for (const [label, value] of [
      ['group', 'Office'],
      ['Event', 'Reception'],
      ['RSVP status', 'Awaiting RSVP'],
      ['invitation sent', 'Sent'],
    ]) {
      expect(
        screen.getByRole('combobox', { name: 'Filter by ' + label })
          .textContent,
      ).toBe(value);
    }
    expect(screen.queryAllByText('Ayu Family')).toHaveLength(0);
    expect(screen.getAllByText('Budi Colleague').length).toBeGreaterThan(0);
    await verifyAgentControls(agent, [['Filter by RSVP status', 'Attending']]);
    expect(screen.queryAllByText('Budi Colleague')).toHaveLength(0);
  });

  it('ignores unsupported values and other weddings’ groups and occasions', () => {
    renderWorkspace(
      '?group=Unknown&occasionId=foreign&status=unknown&sent=maybe',
    );
    expect(
      screen.getAllByRole('combobox').map((filter) => filter.textContent),
    ).toEqual(['All groups', 'All Events', 'All statuses', 'All sent states']);
    expect(screen.getAllByText('Ayu Family').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Budi Colleague').length).toBeGreaterThan(0);
  });

  it('persists occasionId in URL and clears only occasionId while preserving search and unrelated params', async () => {
    const updates: UrlUpdateEvent[] = [];
    renderWorkspace('?query=Budi&utm_source=invite', guests, (event) => {
      updates.push(event);
    });

    await verifyAgentControls(agent, [['Filter by Event', 'Reception']]);
    const afterSelect = updates.at(-1);
    expect(afterSelect?.searchParams.get('occasionId')).toBe('occ-2');
    expect(afterSelect?.searchParams.get('query')).toBe('Budi');
    expect(afterSelect?.searchParams.get('utm_source')).toBe('invite');

    // Simulate reload with the persisted URL query string.
    cleanup();
    renderWorkspace(afterSelect!.queryString, guests, (event) => {
      updates.push(event);
    });
    expect(
      screen.getByRole('combobox', { name: 'Filter by Event' }).textContent,
    ).toBe('Reception');
    expect(screen.getByDisplayValue('Budi')).toBeTruthy();

    // Clearing Event removes only occasionId while retaining search and unrelated params.
    await verifyAgentControls(agent, [['Filter by Event', 'All Events']]);
    const afterClear = updates.at(-1);
    expect(afterClear?.searchParams.has('occasionId')).toBe(false);
    expect(afterClear?.searchParams.get('query')).toBe('Budi');
    expect(afterClear?.searchParams.get('utm_source')).toBe('invite');
  });

  it('renders Smart RSVP workspace with KPIs, filters, wa.me links, and accessible controls', () => {
    renderWorkspace();

    expect(screen.getByText('Invited Parties')).toBeTruthy();
    expect(screen.getByText('Attending People')).toBeTruthy();
    expect(screen.getAllByText('Awaiting RSVP').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ayu Family').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Budi Colleague').length).toBeGreaterThan(0);

    const searchInput = screen.getByLabelText('Search guests by name or phone');
    fireEvent.change(searchInput, { target: { value: '0812999' } });
    expect(screen.getByText('Showing 1 of 2 parties')).toBeTruthy();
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

    expectNamedControls(agent);
  });

  it('displays per-guest event summaries in chronological order with Awaiting RSVP and partial response badges', () => {
    renderWorkspace('', [
      {
        ...guests[0]!,
        rsvps: [
          {
            id: 'rsvp-late',
            occasion_id: 'occ-2',
            max_pax: 3,
            status: 'attending',
            attending_pax: 2,
            dietary_notes: null,
            responded_at: '2026-04-02T00:00:00Z',
            meals: [],
          },
          {
            id: 'rsvp-early',
            occasion_id: 'occ-1',
            max_pax: 2,
            status: 'pending',
            attending_pax: null,
            dietary_notes: null,
            responded_at: null,
            meals: [],
          },
        ],
      },
    ]);

    expect(
      screen.getAllByText('Attending · 1 Event unanswered').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Holy Matrimony: Awaiting RSVP · Reception: 2/3')
        .length,
    ).toBeGreaterThan(0);
  });

  it('shows per-Event status when filtered by Event, handles partial decline and unassigned parties, and uses Awaiting RSVP in breakdown sheet', async () => {
    const scenarioGuests: GuestRecord[] = [
      {
        ...guests[0]!,
        id: 'g-partial-attending',
        display_name: 'Dewi Partial',
        invitation_sent_at: null,
        rsvps: [
          {
            id: 'r-pa-1',
            occasion_id: 'occ-1',
            max_pax: 3,
            status: 'attending',
            attending_pax: 2,
            dietary_notes: null,
            responded_at: '2026-04-02T00:00:00Z',
            meals: [],
          },
          {
            id: 'r-pa-2',
            occasion_id: 'occ-2',
            max_pax: 3,
            status: 'pending',
            attending_pax: null,
            dietary_notes: null,
            responded_at: null,
            meals: [],
          },
        ],
      },
      {
        ...guests[1]!,
        id: 'g-partial-declined',
        display_name: 'Eko Decline Partial',
        invitation_sent_at: '2026-04-03T00:00:00Z',
        rsvps: [
          {
            id: 'r-pd-1',
            occasion_id: 'occ-1',
            max_pax: 2,
            status: 'declined',
            attending_pax: null,
            dietary_notes: null,
            responded_at: '2026-04-04T00:00:00Z',
            meals: [],
          },
          {
            id: 'r-pd-2',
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
      {
        ...guests[1]!,
        id: 'g-unassigned',
        display_name: 'Fajar Unassigned',
        invitation_sent_at: '2026-04-03T00:00:00Z',
        rsvps: [],
      },
    ];

    renderWorkspace('', scenarioGuests);

    expect(
      screen.getAllByText('Attending · 1 Event unanswered').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Awaiting RSVP · 1 Event unanswered').length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('No Events').length).toBeGreaterThan(0);

    // Open Event & Meal Breakdown sheet and verify Awaiting RSVP label
    fireEvent.click(
      screen.getByRole('button', { name: 'Event & Meal Breakdown' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Event & Meal Breakdown' }),
    ).toBeTruthy();
    expect(screen.queryByText('Pending')).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });

    // Filter by Reception (occ-2): both partial guests are Awaiting RSVP for Reception, unassigned excluded
    await verifyAgentControls(agent, [['Filter by Event', 'Reception']]);
    expect(screen.getByText('Showing 2 of 3 parties')).toBeTruthy();
    expect(screen.queryAllByText('Fajar Unassigned')).toHaveLength(0);
    expect(
      screen.queryAllByText('Attending · 1 Event unanswered'),
    ).toHaveLength(0);
    expect(
      screen.queryAllByText('Awaiting RSVP · 1 Event unanswered'),
    ).toHaveLength(0);

    // Filter by Holy Matrimony (occ-1) + Declined: Eko Decline Partial shows Declined
    await verifyAgentControls(agent, [
      ['Filter by Event', 'Holy Matrimony'],
      ['Filter by RSVP status', 'Declined'],
    ]);
    expect(screen.getByText('Showing 1 of 3 parties')).toBeTruthy();
    expect(screen.getAllByText('Eko Decline Partial').length).toBeGreaterThan(
      0,
    );
    expect(screen.queryAllByText('Dewi Partial')).toHaveLength(0);
  });

  it('renders Guests header with canonical order (Add Guest -> More actions CSV menu -> Display & page settings -> Switch)', () => {
    renderWorkspace();

    const addButton = screen.getByRole('button', { name: 'Add Guest' });
    const moreButton = screen.getByRole('button', { name: 'More actions' });
    const settingsButton = screen.getByRole('button', {
      name: 'Display & page settings',
    });
    const toggle = screen.getByRole('switch', { name: 'Show Smart RSVP' });

    expect(
      addButton.compareDocumentPosition(moreButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      moreButton.compareDocumentPosition(settingsButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      settingsButton.compareDocumentPosition(toggle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(moreButton);
    expect(screen.getByRole('menuitem', { name: 'Import CSV' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Export CSV' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Import CSV' }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    expectNamedControls(agent);
  });

  it('renders Base-tier ?to= Quick Link Generator with sanitization, header display settings trigger, and Billing link', () => {
    render(
      <BaseQuickLinkWorkspace
        weddingId="wed-1"
        slug="ayu-budi"
        locale="en"
        coupleName="Ayu & Budi"
        initialTemplate="Hi {guest_name}, {link}"
        feature={{ ...smartRsvpFeature, enabled: false }}
        media={{ weddingId: 'wed-1', urls: {} }}
        owner
      />,
    );

    const settingsButton = screen.getByRole('button', {
      name: 'Display & page settings',
    });
    expect(settingsButton.closest('header')).toBeTruthy();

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

    expectNamedControls(agent);
  });
});
