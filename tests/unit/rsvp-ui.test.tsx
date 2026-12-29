// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  GuestPersonalizationContext,
  WeddingInvitationViewModel,
} from '@/lib/invitation/model';
import { Rsvp } from '@/components/invitation/rsvp';

const CEREMONY_ID = '00000000-0000-0000-0000-000000000201';
const DINNER_ID = '00000000-0000-0000-0000-000000000202';
const BEEF_ID = '00000000-0000-0000-0000-000000000301';
const SALMON_ID = '00000000-0000-0000-0000-000000000302';

function makeWedding(
  overrides: Partial<WeddingInvitationViewModel> = {},
): WeddingInvitationViewModel {
  return {
    id: '00000000-0000-0000-0000-000000000101',
    slug: 'demo-wedding',
    locale: 'en',
    default_timezone: 'Asia/Jakarta',
    rsvp_deadline: '2035-01-01T18:00:00Z',
    features: { smart_rsvp: { feature_key: 'smart_rsvp' } },
    occasions: [
      { id: CEREMONY_ID, title: 'Holy Matrimony' },
      { id: DINNER_ID, title: 'Reception Dinner' },
    ],
    partners: [],
    entourage: [],
    gallery_items: [],
    love_story_items: [],
    faqs: [],
    media: {},
    fonts: [],
    gifts_config: { accounts: [], wishlist_items: [] },
    ...overrides,
  } as unknown as WeddingInvitationViewModel;
}

function makeGuest(
  overrides: Partial<GuestPersonalizationContext> = {},
): GuestPersonalizationContext {
  return {
    name: 'Budi Santoso',
    invalid: false,
    query: '?invite=LiveToken001',
    rsvps: [
      {
        occasion_id: CEREMONY_ID,
        status: 'pending',
        attending_pax: null,
        max_pax: 2,
        dietary_notes: null,
        responded_at: null,
        meal_selections: [],
        meal_options: [],
      },
      {
        occasion_id: DINNER_ID,
        status: 'attending',
        attending_pax: 1,
        max_pax: 3,
        dietary_notes: 'No nuts',
        responded_at: '2026-12-20T00:00:00Z',
        meal_selections: [{ meal_option_id: BEEF_ID, quantity: 1 }],
        meal_options: [
          {
            id: BEEF_ID,
            label: 'Beef Rendang',
            description: 'Spicy',
            sort_order: 0,
          },
          {
            id: SALMON_ID,
            label: 'Grilled Salmon',
            description: null,
            sort_order: 1,
          },
        ],
      },
    ],
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Interactive Guest /rsvp UI', () => {
  it('collapses meals to single-select at pax=1, switches to steppers at pax>1, and submits to POST /api/guest/rsvp', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, rsvps: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    render(<Rsvp wedding={makeWedding()} guest={makeGuest()} />);

    // Dinner starts at pax=1 -> radio single-select
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(radios[0].getAttribute('aria-checked')).toBe('true');

    // Increase Dinner pax from 1 to 2 -> switches to meal quantity steppers
    const increaseDinnerPax = screen.getByRole('button', {
      name: /increase guests for reception dinner/i,
    });
    fireEvent.click(increaseDinnerPax);

    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByText(/1 meal remaining/i)).toBeTruthy();

    // Add 1 Grilled Salmon -> sum = 2
    fireEvent.click(
      screen.getByRole('button', { name: /add grilled salmon/i }),
    );
    expect(screen.getByText(/all meals selected/i)).toBeTruthy();

    // Decline Holy Matrimony
    const unableButtons = screen.getAllByRole('button', {
      name: /unable to join us/i,
    });
    fireEvent.click(unableButtons[0]);

    // Submit (revisit-to-edit shows "Update RSVP")
    fireEvent.click(screen.getByRole('button', { name: /update rsvp/i }));

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/guest/rsvp');
    const body = JSON.parse(String(init?.body));
    expect(body).toEqual({
      slug: 'demo-wedding',
      rsvpToken: 'LiveToken001',
      locale: 'en',
      responses: [
        {
          occasionId: CEREMONY_ID,
          status: 'declined',
          attendingPax: null,
          dietaryNotes: null,
          mealSelections: [],
        },
        {
          occasionId: DINNER_ID,
          status: 'attending',
          attendingPax: 2,
          dietaryNotes: 'No nuts',
          mealSelections: [
            { mealOptionId: BEEF_ID, quantity: 1 },
            { mealOptionId: SALMON_ID, quantity: 1 },
          ],
        },
      ],
    });

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toMatch(/saved/i),
    );
  });

  it('locks into a localized read-only summary after rsvp_deadline has passed', () => {
    render(
      <Rsvp
        wedding={makeWedding({
          locale: 'id',
          rsvp_deadline: '2020-01-01T00:00:00Z',
        })}
        guest={makeGuest()}
      />,
    );

    expect(screen.queryByRole('button', { name: /simpan|save/i })).toBeNull();
    expect(
      screen.getByText(/batas waktu konfirmasi telah berakhir/i),
    ).toBeTruthy();
    expect(screen.getByText(/Beef Rendang/i)).toBeTruthy();
    expect(screen.getByText(/No nuts/i)).toBeTruthy();
  });

  it('renders previously selected inactive meal labels in read-only summary without exposing raw UUIDs', () => {
    const guestWithInactiveSelection = makeGuest({
      rsvps: [
        {
          occasion_id: DINNER_ID,
          status: 'attending',
          attending_pax: 2,
          max_pax: 3,
          dietary_notes: null,
          responded_at: '2026-12-20T00:00:00Z',
          meal_selections: [
            { meal_option_id: BEEF_ID, quantity: 2, label: 'Beef Rendang' },
          ],
          meal_options: [
            {
              id: SALMON_ID,
              label: 'Grilled Salmon',
              description: null,
              sort_order: 1,
            },
          ],
        },
      ],
    });

    render(
      <Rsvp
        wedding={makeWedding({ rsvp_deadline: '2020-01-01T00:00:00Z' })}
        guest={guestWithInactiveSelection}
      />,
    );

    expect(screen.getByText(/Beef Rendang × 2/)).toBeTruthy();
    expect(screen.queryByText(new RegExp(BEEF_ID))).toBeNull();
  });

  it('hides unavailable meals from RSVP selection while showing retained inactive selections before deadline', () => {
    const guestWithInactiveSelection = makeGuest({
      rsvps: [
        {
          occasion_id: DINNER_ID,
          status: 'attending',
          attending_pax: 1,
          max_pax: 2,
          dietary_notes: null,
          responded_at: '2026-12-20T00:00:00Z',
          meal_selections: [
            { meal_option_id: BEEF_ID, quantity: 1, label: 'Beef Rendang' },
          ],
          meal_options: [
            {
              id: SALMON_ID,
              label: 'Grilled Salmon',
              description: null,
              sort_order: 1,
            },
          ],
        },
      ],
    });

    render(<Rsvp wedding={makeWedding()} guest={guestWithInactiveSelection} />);

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(1);
    expect(radios[0].getAttribute('aria-label')).toBe('Grilled Salmon');
    expect(screen.getByText(/Beef Rendang × 1/)).toBeTruthy();
  });
});
