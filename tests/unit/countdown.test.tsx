// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import {
  isFutureStart,
  pickCountdownTarget,
  resolveCountdownStarts,
} from '@/lib/events/countdown';
import { Home } from '@/components/invitation/home';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('countdown target resolution (#130)', () => {
  it('treats only strictly future instants as eligible, rejecting the exact start instant', () => {
    const start = '2030-06-15T18:00:00+07:00'; // 2030-06-15T11:00:00Z
    const exactMs = Date.parse('2030-06-15T11:00:00Z');
    expect(isFutureStart(start, exactMs - 1)).toBe(true);
    expect(isFutureStart(start, exactMs)).toBe(false);
    expect(isFutureStart(start, exactMs + 1)).toBe(false);
    expect(isFutureStart('not-a-date', exactMs)).toBe(false);
  });

  it('prefers a visible future pin and falls back to the earliest visible future start by absolute instant', () => {
    const events = [
      // 11:00Z (18:00+07:00)
      { id: 'reception', start_at: '2030-06-15T18:00:00+07:00', sort_order: 1 },
      // 10:30Z (19:30+09:00) — earlier absolute instant despite later local clock!
      { id: 'ceremony', start_at: '2030-06-15T19:30:00+09:00', sort_order: 0 },
      // 14:00Z (21:00+07:00)
      {
        id: 'after-party',
        start_at: '2030-06-15T21:00:00+07:00',
        sort_order: 2,
      },
    ];

    const startsWithPin = resolveCountdownStarts(events, 'after-party');
    expect(
      pickCountdownTarget(startsWithPin, Date.parse('2030-06-15T10:00:00Z')),
    ).toBe(Date.parse('2030-06-15T14:00:00Z'));

    // When pinned event is earlier and has passed, fall back to earliest remaining future event
    const startsPinnedEarlier = resolveCountdownStarts(events, 'ceremony');
    expect(
      pickCountdownTarget(
        startsPinnedEarlier,
        Date.parse('2030-06-15T10:30:00Z'),
      ),
    ).toBe(Date.parse('2030-06-15T11:00:00Z'));

    // Without pin, picks earliest absolute instant (10:30Z ceremony before 11:00Z reception)
    const startsAuto = resolveCountdownStarts(events, null);
    expect(
      pickCountdownTarget(startsAuto, Date.parse('2030-06-15T10:00:00Z')),
    ).toBe(Date.parse('2030-06-15T10:30:00Z'));

    // When pin is not among visible occasions (e.g. private event for public viewer), ignore it
    const publicOnly = resolveCountdownStarts(
      events.slice(0, 2),
      'after-party',
    );
    expect(
      pickCountdownTarget(publicOnly, Date.parse('2030-06-15T10:00:00Z')),
    ).toBe(Date.parse('2030-06-15T10:30:00Z'));
    expect(
      pickCountdownTarget(publicOnly, Date.parse('2030-06-15T11:00:00Z')),
    ).toBeNull();
  });
});

function makeWedding(overrides: Partial<Wedding> = {}): Wedding {
  return {
    id: 'w-1',
    slug: 'mia-lee',
    locale: 'en',
    default_timezone: 'Asia/Jakarta',
    fonts: [],
    occasions: [],
    faqs: [],
    gifts_config: { accounts: [], wishlist_items: [] },
    features: {
      hero: {},
      countdown: { display_title: 'Countdown', sort_order: 1 },
    },
    partners: [
      { nickname: 'Mia', full_name: 'Mia Rose' },
      { nickname: 'Lee', full_name: 'Lee Snow' },
    ],
    media: {},
    hero_media_id: null,
    opening_cover_enabled: false,
    primary_countdown_occasion_id: null,
    ...overrides,
  } as unknown as Wedding;
}

describe('Home Countdown controlled clock & visibility (#130, #96)', () => {
  const reception = {
    id: 'occ-reception',
    title: 'Reception',
    visibility: 'public',
    start_at: '2030-06-15T11:00:00Z',
    end_at: '2030-06-15T13:00:00Z',
    sort_order: 0,
  };
  const afterParty = {
    id: 'occ-after-party',
    title: 'After party',
    visibility: 'invite_only',
    start_at: '2030-06-15T14:00:00Z',
    end_at: '2030-06-15T16:00:00Z',
    sort_order: 1,
  };

  it('handles #96 Reception & private After party: public vanishes at Reception start; invited advances to After party then vanishes', () => {
    vi.useFakeTimers();
    // 10 seconds before Reception (10:59:50Z)
    vi.setSystemTime(new Date('2030-06-15T10:59:50Z'));

    const publicWedding = makeWedding({
      occasions: [reception] as Wedding['occasions'],
      primary_countdown_occasion_id: null,
    });
    const invitedWedding = makeWedding({
      occasions: [reception, afterParty] as Wedding['occasions'],
      primary_countdown_occasion_id: null,
    });

    const pub = render(
      <Home wedding={publicWedding} guest={null} wishes={[]} />,
    );
    const inv = render(
      <Home wedding={invitedWedding} guest={null} wishes={[]} />,
    );

    const readTimer = (container: HTMLElement) =>
      Array.from(container.querySelectorAll('.tw-countdown-value')).map(
        (el) => el.textContent,
      );

    // Both count down 10 seconds to Reception
    expect(pub.container.querySelector('#tw-countdown')).not.toBeNull();
    expect(readTimer(pub.container)).toEqual(['00', '00', '00', '10']);
    expect(readTimer(inv.container)).toEqual(['00', '00', '00', '10']);

    // Advance 10 seconds to exact Reception start instant (11:00:00Z)
    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    // Public viewer: no visible future event -> entire countdown section omitted
    expect(pub.container.querySelector('#tw-countdown')).toBeNull();

    // Invited viewer: advances to After party (3 hours = 00d 03h 00m 00s)
    expect(inv.container.querySelector('#tw-countdown')).not.toBeNull();
    expect(readTimer(inv.container)).toEqual(['00', '03', '00', '00']);

    // Advance to After party start instant (14:00:00Z)
    act(() => {
      vi.advanceTimersByTime(3 * 60 * 60 * 1000);
    });

    // Both timers vanished at final start
    expect(pub.container.querySelector('#tw-countdown')).toBeNull();
    expect(inv.container.querySelector('#tw-countdown')).toBeNull();
  });

  it('rechecks immediately on visibilitychange and focus without waiting for the next interval tick', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-06-15T10:59:50Z'));

    const wedding = makeWedding({
      occasions: [reception, afterParty] as Wedding['occasions'],
      primary_countdown_occasion_id: reception.id,
    });

    const { container } = render(
      <Home wedding={wedding} guest={null} wishes={[]} />,
    );
    expect(container.querySelector('#tw-countdown')).not.toBeNull();

    // Simulate system clock jumping past Reception while tab was backgrounded (no interval tick fired)
    vi.setSystemTime(new Date('2030-06-15T11:00:00Z'));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    const values = Array.from(
      container.querySelectorAll('.tw-countdown-value'),
    ).map((el) => el.textContent);
    expect(values).toEqual(['00', '03', '00', '00']);

    // Jump past After party and trigger window focus
    vi.setSystemTime(new Date('2030-06-15T14:00:00Z'));
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(container.querySelector('#tw-countdown')).toBeNull();
  });

  it('falls back to earliest visible future event when pinned event was rescheduled into the past', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-06-15T12:00:00Z'));

    const wedding = makeWedding({
      occasions: [reception, afterParty] as Wedding['occasions'],
      primary_countdown_occasion_id: reception.id,
    });

    const { container } = render(
      <Home wedding={wedding} guest={null} wishes={[]} />,
    );
    expect(container.querySelector('#tw-countdown')).not.toBeNull();
    const values = Array.from(
      container.querySelectorAll('.tw-countdown-value'),
    ).map((el) => el.textContent);
    expect(values).toEqual(['00', '02', '00', '00']);
  });

  it('omits countdown when countdown feature is disabled', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-06-15T10:00:00Z'));

    const wedding = makeWedding({
      features: { hero: {} } as unknown as Wedding['features'],
      occasions: [reception] as Wedding['occasions'],
      primary_countdown_occasion_id: reception.id,
    });

    const { container } = render(
      <Home wedding={wedding} guest={null} wishes={[]} />,
    );
    expect(container.querySelector('#tw-countdown')).toBeNull();
  });
});
