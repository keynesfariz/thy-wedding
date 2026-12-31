// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';

const publishWeddingLiveActionMock = vi.fn();
const transitionWeddingStatusActionMock = vi.fn();

vi.mock('@/lib/billing/publish-actions', () => ({
  publishWeddingLiveAction: (...args: unknown[]) =>
    publishWeddingLiveActionMock(...args),
  transitionWeddingStatusAction: (...args: unknown[]) =>
    transitionWeddingStatusActionMock(...args),
}));

import { PublishReadinessCard } from '@/components/billing/publish-controls';
import { OverviewHero } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/overview-hero';

const writeTextMock = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  writeTextMock.mockReset();
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: writeTextMock },
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('OverviewHero', () => {
  it('shows couple names, future pinned Event countdown, and offline address text with Offline', () => {
    const futureStart = new Date(
      Date.now() + (5 * 86400 + 2 * 3600 + 15 * 60) * 1000,
    ).toISOString();

    render(
      <OverviewHero
        coupleName="Ada & Grace"
        slug="ada-grace"
        isPublished={false}
        pinnedEvent={{ title: 'Akad Nikah', startAt: futureStart }}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Ada & Grace' })).toBeTruthy();
    expect(screen.getByText('Akad Nikah')).toBeTruthy();
    expect(screen.getByText(/5d 2h 1[45]m/)).toBeTruthy();
    expect(screen.getByText('/wedding/ada-grace')).toBeTruthy();
    expect(screen.getByText('Offline')).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: /\/wedding\/ada-grace/ }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull();
  });

  it('omits countdown when no pinned Event or pinned Event is in the past', () => {
    const pastStart = new Date(Date.now() - 3600 * 1000).toISOString();

    const { rerender } = render(
      <OverviewHero
        coupleName="Ada & Grace"
        slug="ada-grace"
        isPublished={false}
        pinnedEvent={{ title: 'Past Ceremony', startAt: pastStart }}
      />,
    );

    expect(screen.queryByText('Past Ceremony')).toBeNull();

    rerender(
      <OverviewHero
        coupleName="Ada & Grace"
        slug="ada-grace"
        isPublished={false}
        pinnedEvent={null}
      />,
    );

    expect(screen.queryByText('Past Ceremony')).toBeNull();
  });

  it('caches countdown snapshot across back-to-back getSnapshot calls without warning', () => {
    const baseNow = Date.parse('2026-12-29T10:00:00.000Z');
    const futureStart = '2027-01-03T12:15:00.000Z';
    let tick = 0;
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => {
      tick += 1;
      return baseNow + tick;
    });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      render(
        <OverviewHero
          coupleName="Ada & Grace"
          slug="ada-grace"
          isPublished={false}
          pinnedEvent={{ title: 'Akad Nikah', startAt: futureStart }}
        />,
      );

      expect(screen.getByText('Akad Nikah')).toBeTruthy();
      const snapshotWarnings = errorSpy.mock.calls.filter((args) =>
        String(args[0]).includes('getSnapshot should be cached'),
      );
      expect(snapshotWarnings).toHaveLength(0);
    } finally {
      nowSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it('renders published link opening in a new tab with separate Copy link and manual clipboard fallback', async () => {
    writeTextMock.mockResolvedValueOnce(undefined);

    render(
      <OverviewHero
        coupleName="Ada & Grace"
        slug="ada-grace"
        isPublished={true}
        pinnedEvent={null}
      />,
    );

    const publicLink = screen.getByRole('link', {
      name: /\/wedding\/ada-grace.*opens in a new tab/i,
    });
    expect(publicLink.getAttribute('href')).toBe('/wedding/ada-grace');
    expect(publicLink.getAttribute('target')).toBe('_blank');
    expect(publicLink.getAttribute('rel')).toContain('noopener');
    expect(screen.queryByText('Offline')).toBeNull();

    const copyButton = screen.getByRole('button', { name: 'Copy link' });
    fireEvent.click(copyButton);

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        `${window.location.origin}/wedding/ada-grace`,
      );
      expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    });

    const agent = createAgent();
    expectNamedControls(agent);

    // Simulate clipboard failure -> shows manual copy fallback input
    writeTextMock.mockRejectedValueOnce(new Error('NotAllowedError'));
    fireEvent.click(screen.getByRole('button', { name: 'Copied' }));

    await waitFor(() => {
      const fallbackInput = screen.getByRole('textbox', {
        name: 'Invitation URL',
      }) as HTMLInputElement;
      expect(fallbackInput.value).toBe(
        `${window.location.origin}/wedding/ada-grace`,
      );
      expect(fallbackInput.readOnly).toBe(true);
      expect(screen.getByText(/Clipboard unavailable/i)).toBeTruthy();
    });
  });
});

const WEDDING_ID = '01900000-0000-7000-8000-000000000042';

describe('PublishReadinessCard (#133)', () => {
  it('lists each blocker once with a fix link and distinguishes optional setup from requirements', () => {
    render(
      <PublishReadinessCard
        weddingId={WEDDING_ID}
        weddingStatus="draft"
        isOwner={true}
        optionalSetup={{ coupleDetails: true, primaryEvent: false }}
        readiness={{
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
        }}
      />,
    );

    expect(screen.getByText('Required to publish')).toBeTruthy();
    expect(screen.getByText('Optional setup')).toBeTruthy();

    // Each blocker appears once with its fix link
    expect(
      screen.getAllByText(
        'Base Wedding payment must be verified before publishing.',
      ),
    ).toHaveLength(1);
    expect(
      screen.getAllByText(
        'Publish a Design Version in the Design Canvas before going live.',
      ),
    ).toHaveLength(1);
    expect(screen.queryByText('Payment verified')).toBeNull();
    expect(screen.queryByText('Published Design Version')).toBeNull();

    expect(
      screen
        .getByRole('link', { name: 'Go to Billing & Features' })
        .getAttribute('href'),
    ).toBe(`/dashboard/weddings/${WEDDING_ID}/billing`);
    expect(
      screen.getByRole('link', { name: 'Open Designs' }).getAttribute('href'),
    ).toBe(`/dashboard/weddings/${WEDDING_ID}/designs`);
    expect(
      screen.getByRole('link', { name: 'Choose Event' }).getAttribute('href'),
    ).toBe(`/dashboard/weddings/${WEDDING_ID}/events`);
  });

  it('requires confirmation before taking a live Wedding offline', async () => {
    transitionWeddingStatusActionMock.mockResolvedValueOnce({});
    render(
      <PublishReadinessCard
        weddingId={WEDDING_ID}
        weddingStatus="published"
        isOwner={true}
        optionalSetup={{ coupleDetails: false, primaryEvent: true }}
        readiness={{ canPublish: true, blockers: [] }}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Unpublish Wedding' });
    fireEvent.click(trigger);
    expect(screen.getByRole('alertdialog', { hidden: true })).toBeTruthy();
    expectNamedControls(createAgent());
    fireEvent.click(
      screen.getByRole('button', { name: 'Cancel', hidden: true }),
    );
    expect(transitionWeddingStatusActionMock).not.toHaveBeenCalled();
    fireEvent.click(trigger);
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm Unpublish', hidden: true }),
    );
    await waitFor(() =>
      expect(transitionWeddingStatusActionMock).toHaveBeenCalledExactlyOnceWith(
        { weddingId: WEDDING_ID, status: 'unpublished' },
      ),
    );
  });

  it('shows all checks after publication and preserves owner-only unpublish', () => {
    render(
      <PublishReadinessCard
        weddingId={WEDDING_ID}
        weddingStatus="published"
        isOwner={false}
        optionalSetup={{ coupleDetails: true, primaryEvent: true }}
        readiness={{ canPublish: true, blockers: [] }}
      />,
    );

    expect(
      screen.queryByRole('button', { name: /Completed checks/i }),
    ).toBeNull();
    expect(screen.getByText('Base payment verified')).toBeTruthy();
    expect(screen.getByText('Published Design Version')).toBeTruthy();
    expect(screen.getByText('Couple details')).toBeTruthy();
    expect(screen.getByText('Primary Event')).toBeTruthy();

    expect(
      screen
        .getByRole('button', { name: 'Unpublish Wedding' })
        .hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.getByText('Owner only')).toBeTruthy();
  });
});
