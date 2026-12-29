import { describe, expect, it } from 'vitest';
import type { GuestRecord } from '@/lib/guests/types';
import {
  buildOverviewMetrics,
  buildReadinessSections,
  formatCountdownRemaining,
} from '@/lib/wedding/overview';

const WEDDING_ID = '01900000-0000-7000-8000-000000000042';

function makeGuest(
  id: string,
  rsvps: Array<{
    occasion_id: string;
    status: 'attending' | 'declined' | 'pending';
    attending_pax?: number | null;
    max_pax?: number;
  }>,
): GuestRecord {
  return {
    id,
    display_name: `Guest ${id}`,
    phone: null,
    group_label: null,
    rsvp_token: `tok-${id}`,
    invitation_sent_at: null,
    created_at: '2026-01-01T00:00:00Z',
    rsvps: rsvps.map((r, idx) => ({
      id: `${id}-r-${idx}`,
      occasion_id: r.occasion_id,
      max_pax: r.max_pax ?? 2,
      status: r.status,
      attending_pax: r.attending_pax ?? null,
      dietary_notes: null,
      responded_at: r.status === 'pending' ? null : '2026-01-02T00:00:00Z',
      meals: [],
    })),
  };
}

describe('buildOverviewMetrics', () => {
  it('omits all metrics when both Smart RSVP and Wishes are disabled', () => {
    const metrics = buildOverviewMetrics({
      weddingId: WEDDING_ID,
      smartRsvpEnabled: false,
      wishesEnabled: false,
      guests: [],
      pendingWishesCount: 0,
    });

    expect(metrics).toEqual([]);
  });

  it('shows genuine zeroes with deep links when Smart RSVP and Wishes are enabled but empty', () => {
    const metrics = buildOverviewMetrics({
      weddingId: WEDDING_ID,
      smartRsvpEnabled: true,
      wishesEnabled: true,
      guests: [],
      pendingWishesCount: 0,
    });

    expect(metrics).toEqual([
      {
        id: 'guest_parties',
        label: 'Guest parties',
        value: 0,
        unit: 'parties',
        href: `/dashboard/weddings/${WEDDING_ID}/guests`,
      },
      {
        id: 'attending_people',
        label: 'Attending people',
        value: 0,
        unit: 'people',
        href: `/dashboard/weddings/${WEDDING_ID}/guests?status=attending`,
      },
      {
        id: 'awaiting_rsvp',
        label: 'Awaiting RSVP',
        value: 0,
        unit: 'parties',
        href: `/dashboard/weddings/${WEDDING_ID}/guests?status=pending`,
      },
      {
        id: 'wishes_pending',
        label: 'Wishes awaiting approval',
        value: 0,
        unit: 'Wishes',
        href: `/dashboard/weddings/${WEDDING_ID}/wishes?queue=pending`,
      },
    ]);
  });

  it('matches Guests & RSVP partial response rules and Wishes pending queue count', () => {
    const guests: GuestRecord[] = [
      // Accepted Event 1 (3 pax), unanswered Event 2 -> overall Attending (3 pax), NOT awaiting
      makeGuest('g1', [
        {
          occasion_id: 'o1',
          status: 'attending',
          attending_pax: 3,
          max_pax: 4,
        },
        { occasion_id: 'o2', status: 'pending', max_pax: 2 },
      ]),
      // Declined Event 1, unanswered Event 2 -> overall Awaiting RSVP
      makeGuest('g2', [
        { occasion_id: 'o1', status: 'declined', max_pax: 2 },
        { occasion_id: 'o2', status: 'pending', max_pax: 2 },
      ]),
      // Declined all assigned events -> overall Declined (not attending, not awaiting)
      makeGuest('g3', [
        { occasion_id: 'o1', status: 'declined', max_pax: 2 },
        { occasion_id: 'o2', status: 'declined', max_pax: 2 },
      ]),
      // No RSVPs yet -> overall Awaiting RSVP
      makeGuest('g4', []),
    ];

    const metrics = buildOverviewMetrics({
      weddingId: WEDDING_ID,
      smartRsvpEnabled: true,
      wishesEnabled: true,
      guests,
      pendingWishesCount: 1,
    });

    expect(metrics).toEqual([
      {
        id: 'guest_parties',
        label: 'Guest parties',
        value: 4,
        unit: 'parties',
        href: `/dashboard/weddings/${WEDDING_ID}/guests`,
      },
      {
        id: 'attending_people',
        label: 'Attending people',
        value: 3,
        unit: 'people',
        href: `/dashboard/weddings/${WEDDING_ID}/guests?status=attending`,
      },
      {
        id: 'awaiting_rsvp',
        label: 'Awaiting RSVP',
        value: 2,
        unit: 'parties',
        href: `/dashboard/weddings/${WEDDING_ID}/guests?status=pending`,
      },
      {
        id: 'wishes_pending',
        label: 'Wishes awaiting approval',
        value: 1,
        unit: 'Wish',
        href: `/dashboard/weddings/${WEDDING_ID}/wishes?queue=pending`,
      },
    ]);
  });

  it('omits Guest metrics when only Wishes is enabled', () => {
    const metrics = buildOverviewMetrics({
      weddingId: WEDDING_ID,
      smartRsvpEnabled: false,
      wishesEnabled: true,
      guests: [makeGuest('g1', [{ occasion_id: 'o1', status: 'pending' }])],
      pendingWishesCount: 2,
    });

    expect(metrics).toEqual([
      {
        id: 'wishes_pending',
        label: 'Wishes awaiting approval',
        value: 2,
        unit: 'Wishes',
        href: `/dashboard/weddings/${WEDDING_ID}/wishes?queue=pending`,
      },
    ]);
  });
});

describe('formatCountdownRemaining', () => {
  const now = Date.parse('2026-06-01T10:00:00Z');

  it('returns null for past or invalid timestamps', () => {
    expect(formatCountdownRemaining('2026-06-01T09:59:59Z', now)).toBeNull();
    expect(formatCountdownRemaining('2026-06-01T10:00:00Z', now)).toBeNull();
    expect(formatCountdownRemaining('not-a-date', now)).toBeNull();
  });

  it('formats days, hours, and minutes for future events', () => {
    // 12 days, 4 hours, 30 minutes ahead
    const startAt = new Date(
      now + (12 * 86400 + 4 * 3600 + 30 * 60) * 1000,
    ).toISOString();
    expect(formatCountdownRemaining(startAt, now)).toBe('12d 4h 30m');
  });

  it('formats hours and minutes when less than a day remains', () => {
    const startAt = new Date(now + (3 * 3600 + 15 * 60) * 1000).toISOString();
    expect(formatCountdownRemaining(startAt, now)).toBe('3h 15m');
  });

  it('formats under one minute clearly', () => {
    const startAt = new Date(now + 20 * 1000).toISOString();
    expect(formatCountdownRemaining(startAt, now)).toBe('< 1m');
  });
});

describe('buildReadinessSections', () => {
  it('lists each blocker once with its fix link and keeps optional setup separate', () => {
    const sections = buildReadinessSections({
      weddingId: WEDDING_ID,
      readiness: {
        canPublish: false,
        blockers: [
          {
            code: 'base_unpaid',
            label: 'Base Wedding payment must be verified before publishing.',
            target: 'billing',
            actionLabel: 'Go to Billing & Features',
          },
          {
            code: 'missing_design',
            label:
              'Publish a Design Version in the Design Canvas before going live.',
            target: 'designs',
            actionLabel: 'Open Designs',
          },
        ],
      },
      optionalSetup: {
        coupleDetails: true,
        primaryEvent: false,
      },
    });

    expect(sections.blockers).toEqual([
      {
        code: 'base_unpaid',
        label: 'Base Wedding payment must be verified before publishing.',
        href: `/dashboard/weddings/${WEDDING_ID}/billing`,
        actionLabel: 'Go to Billing & Features',
      },
      {
        code: 'missing_design',
        label:
          'Publish a Design Version in the Design Canvas before going live.',
        href: `/dashboard/weddings/${WEDDING_ID}/designs`,
        actionLabel: 'Open Designs',
      },
    ]);
    expect(sections.completedRequired).toEqual([]);
    expect(sections.optionalSetup).toEqual([
      {
        id: 'couple_details',
        label: 'Couple details',
        done: true,
        href: `/dashboard/weddings/${WEDDING_ID}/partners`,
        actionLabel: 'Edit Partners',
      },
      {
        id: 'primary_event',
        label: 'Primary Event',
        done: false,
        href: `/dashboard/weddings/${WEDDING_ID}/events`,
        actionLabel: 'Choose Event',
      },
    ]);
  });

  it('marks base payment and published design version complete when no matching blockers exist', () => {
    const sections = buildReadinessSections({
      weddingId: WEDDING_ID,
      readiness: { canPublish: true, blockers: [] },
      optionalSetup: { coupleDetails: true, primaryEvent: true },
    });

    expect(sections.blockers).toEqual([]);
    expect(sections.completedRequired).toEqual([
      { id: 'base_paid', label: 'Base payment verified' },
      { id: 'design_ready', label: 'Published Design Version' },
    ]);
  });
});
