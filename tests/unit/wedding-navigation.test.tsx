// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';

const { mockSegment, mockRedirect, mockGetWedding } = vi.hoisted(() => ({
  mockSegment: vi.fn<() => string | null>(() => null),
  mockRedirect: vi.fn((url: string) => {
    throw new Error('NEXT_REDIRECT:' + url);
  }),
  mockGetWedding: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => mockSegment(),
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: (id: string) => mockGetWedding(id),
}));

import {
  Breadcrumb,
  Navigation,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/navigation';
import LegacyContent from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/content/page';

const BASE = '/dashboard/weddings/w-123';

beforeEach(() => {
  mockSegment.mockReset();
  mockSegment.mockReturnValue(null);
  mockRedirect.mockClear();
  mockGetWedding.mockReset();
});

afterEach(cleanup);

describe('Wedding dashboard navigation (#112, #176)', () => {
  it('renders Wedding, Invitation, Guests, and Manage groups with canonical GLOSSARY labels', () => {
    mockSegment.mockReturnValue('hero');
    render(<Navigation base={BASE} />);

    for (const group of ['Wedding', 'Invitation', 'Guests', 'Manage']) {
      expect(screen.getByText(group)).toBeTruthy();
    }

    expect(screen.queryByRole('link', { name: 'Content & Layout' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Settings & Team' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Gifts & FAQs' })).toBeNull();

    const topLevelLinks: [string, string][] = [
      ['Overview', BASE],
      ['Designs', `${BASE}/designs`],
      ['Hero & Branding', `${BASE}/hero`],
      ['Home Order & Features', `${BASE}/layout`],
      ['Events', `${BASE}/events`],
      ['Guests & RSVP', `${BASE}/guests`],
      ['Wishes', `${BASE}/wishes`],
      ['Billing & Features', `${BASE}/billing`],
      ['Settings & Collaborators', `${BASE}/settings`],
    ];

    for (const [name, href] of topLevelLinks) {
      const link = screen.getByRole('link', { name });
      expect(link.getAttribute('href')).toBe(href);
    }

    expect(
      screen
        .getByRole('link', { name: 'Hero & Branding' })
        .getAttribute('aria-current'),
    ).toBe('page');

    // Expand the three nested groups independently and verify their destinations.
    const nestedGroups: [string, [string, string][]][] = [
      [
        'Couple & People',
        [
          ['Couple', `${BASE}/partners`],
          ['Entourage', `${BASE}/entourage`],
          ['Love Story', `${BASE}/love-story`],
        ],
      ],
      [
        'Gallery & Media',
        [
          ['Photo Gallery', `${BASE}/gallery`],
          ['Video Embed', `${BASE}/video`],
          ['Media Library', `${BASE}/media`],
        ],
      ],
      [
        'Cash Fund & FAQ',
        [
          ['Cash Fund & Registry', `${BASE}/gifts`],
          ['FAQ', `${BASE}/faqs`],
        ],
      ],
    ];

    for (const [groupName, links] of nestedGroups) {
      const trigger = screen.getByRole('button', { name: groupName });
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
      fireEvent.click(trigger);
      expect(trigger.getAttribute('aria-expanded')).toBe('true');

      for (const [name, href] of links) {
        const link = screen.getByRole('link', { name });
        expect(link.getAttribute('href')).toBe(href);
      }
    }

    expect(screen.queryByRole('link', { name: 'Partners' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'FAQs' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Gifts' })).toBeNull();

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('auto-expands the nested group containing the active route and marks it current', () => {
    mockSegment.mockReturnValue('love-story');
    render(<Navigation base={BASE} />);

    expect(
      screen
        .getByRole('button', { name: 'Couple & People' })
        .getAttribute('aria-expanded'),
    ).toBe('true');
    expect(
      screen
        .getByRole('button', { name: 'Gallery & Media' })
        .getAttribute('aria-expanded'),
    ).toBe('false');
    expect(
      screen
        .getByRole('button', { name: 'Cash Fund & FAQ' })
        .getAttribute('aria-expanded'),
    ).toBe('false');

    expect(
      screen
        .getByRole('link', { name: 'Love Story' })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('renders breadcrumbs with canonical terminology for top-level and nested destinations', () => {
    mockSegment.mockReturnValue('hero');
    const { rerender } = render(<Breadcrumb base={BASE} slug="ada-grace" />);
    expect(screen.getByText('Hero & Branding')).toBeTruthy();

    mockSegment.mockReturnValue('partners');
    rerender(<Breadcrumb base={BASE} slug="ada-grace" />);
    expect(screen.getByText('Couple & People')).toBeTruthy();
    expect(screen.getByText('Couple')).toBeTruthy();

    mockSegment.mockReturnValue('media');
    rerender(<Breadcrumb base={BASE} slug="ada-grace" />);
    expect(screen.getByText('Gallery & Media')).toBeTruthy();
    expect(screen.getByText('Media Library')).toBeTruthy();

    mockSegment.mockReturnValue('gifts');
    rerender(<Breadcrumb base={BASE} slug="ada-grace" />);
    expect(screen.getByText('Cash Fund & FAQ')).toBeTruthy();
    expect(screen.getByText('Cash Fund & Registry')).toBeTruthy();

    mockSegment.mockReturnValue('faqs');
    rerender(<Breadcrumb base={BASE} slug="ada-grace" />);
    expect(screen.getByText('Cash Fund & FAQ')).toBeTruthy();
    expect(screen.getByText('FAQ')).toBeTruthy();

    mockSegment.mockReturnValue('settings');
    rerender(<Breadcrumb base={BASE} slug="ada-grace" />);
    expect(screen.getByText('Settings & Collaborators')).toBeTruthy();
  });

  it('redirects /content to /hero on the server after verifying Wedding membership', async () => {
    mockGetWedding.mockResolvedValue({
      wedding: { id: 'w-123' },
      role: 'owner',
    });

    await expect(
      LegacyContent({
        params: Promise.resolve({ weddingId: 'w-123' }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow('NEXT_REDIRECT:/dashboard/weddings/w-123/hero');

    expect(mockGetWedding).toHaveBeenCalledWith('w-123');
    expect(mockRedirect).toHaveBeenCalledWith('/dashboard/weddings/w-123/hero');
  });

  it('blocks unauthorized users before redirecting /content', async () => {
    mockGetWedding.mockRejectedValue(new Error('NEXT_NOT_FOUND'));

    await expect(
      LegacyContent({
        params: Promise.resolve({ weddingId: 'w-999' }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow('NEXT_NOT_FOUND');

    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
