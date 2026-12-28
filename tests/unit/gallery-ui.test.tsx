// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  act,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GalleryCard } from '@/components/gallery/gallery-card';
import { GalleryPreviewStage } from '@/components/gallery/gallery-preview-stage';
import { defaultThemeConfig } from '@/lib/designs/theme-config';
import type { GalleryCardItem, GalleryDesignDetail } from '@/lib/gallery/data';

const DESIGN_ID = '01950000-0000-7000-8000-000000000001';
const VERSION_ID = '01950000-0000-7000-8000-000000000010';

const baseCard: GalleryCardItem = {
  designId: DESIGN_ID,
  designVersionId: VERSION_ID,
  kind: 'studio',
  name: 'Silk Editorial',
  tier: 'open',
  studioPriceIdr: 99000,
  remixCount: 12,
  creatorDisplayName: 'ThyWedding Studio',
  creatorAvatarUrl: null,
  publishedAt: '2026-04-01T00:00:00Z',
  canRemix: true,
};

const baseDetail: GalleryDesignDetail = {
  ...baseCard,
  googleFonts: ['Cormorant Garamond'],
  themeConfig: defaultThemeConfig,
  sanitizerVersion: 'v1',
};

let intersectionCallback: IntersectionObserverCallback | null = null;

class MockIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds = [];
  constructor(callback: IntersectionObserverCallback) {
    intersectionCallback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

describe('GalleryCard', () => {
  beforeEach(() => {
    intersectionCallback = null;
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('lazily mounts a sandbox="" Hero-fold iframe only after IntersectionObserver fires', () => {
    const { container } = render(<GalleryCard item={baseCard} />);
    expect(container.querySelector('iframe')).toBeNull();

    act(() => {
      intersectionCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });

    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute('sandbox')).toBe('');
    expect(iframe?.getAttribute('src')).toBe(
      `/preview/gallery/${DESIGN_ID}?page=home&thumb=1`,
    );
    expect(iframe?.className).toContain('pointer-events-none');
  });

  it('displays creator attribution, remix count, and tier/price badges', () => {
    const { rerender } = render(<GalleryCard item={baseCard} />);
    expect(screen.getByText('Silk Editorial')).toBeTruthy();
    expect(screen.getByText('ThyWedding Studio')).toBeTruthy();
    expect(screen.getByText('12 remixes')).toBeTruthy();
    expect(screen.getByText(/Rp\s99\.000/)).toBeTruthy();

    rerender(
      <GalleryCard
        item={{
          ...baseCard,
          kind: 'community',
          tier: 'exclusive',
          studioPriceIdr: 0,
          remixCount: 0,
          creatorDisplayName: 'Alya',
          canRemix: false,
        }}
      />,
    );
    expect(screen.getByText('Inspiration')).toBeTruthy();
    expect(screen.getByText('Alya')).toBeTruthy();
  });
});

describe('GalleryPreviewStage', () => {
  afterEach(() => {
    cleanup();
  });

  it('switches across all 5 anonymized pages and toggles Desktop/Mobile viewports', () => {
    const { container } = render(<GalleryPreviewStage design={baseDetail} />);

    const iframe = () => container.querySelector('iframe');
    expect(iframe()?.getAttribute('src')).toBe(
      `/preview/gallery/${DESIGN_ID}?page=home`,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Events' }));
    expect(iframe()?.getAttribute('src')).toBe(
      `/preview/gallery/${DESIGN_ID}?page=events`,
    );

    fireEvent.click(screen.getByRole('button', { name: 'RSVP' }));
    expect(iframe()?.getAttribute('src')).toBe(
      `/preview/gallery/${DESIGN_ID}?page=rsvp`,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Gifts' }));
    expect(iframe()?.getAttribute('src')).toBe(
      `/preview/gallery/${DESIGN_ID}?page=gifts`,
    );

    fireEvent.click(screen.getByRole('button', { name: 'FAQ' }));
    expect(iframe()?.getAttribute('src')).toBe(
      `/preview/gallery/${DESIGN_ID}?page=faq`,
    );

    const frameWrap = container.querySelector('[data-slot="preview-viewport"]');
    expect(frameWrap?.getAttribute('data-mobile')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Mobile' }));
    expect(frameWrap?.getAttribute('data-mobile')).toBe('true');
  });

  it('shows draft-free unlock note on paid Studio Designs and disables Remix on Exclusive Designs', () => {
    const { rerender } = render(<GalleryPreviewStage design={baseDetail} />);
    expect(
      screen.getByText(
        /Free to customize in draft — unlock Rp\s99\.000 before publishing/,
      ),
    ).toBeTruthy();
    const remixLink = screen.getByRole('link', { name: /Remix This Design/i });
    expect(remixLink.getAttribute('href')).toBe(
      `/login?next=${encodeURIComponent(`/gallery/${DESIGN_ID}?remix=1`)}`,
    );

    rerender(
      <GalleryPreviewStage
        design={{
          ...baseDetail,
          kind: 'community',
          tier: 'exclusive',
          studioPriceIdr: 0,
          canRemix: false,
        }}
      />,
    );
    expect(screen.getByText('Exclusive')).toBeTruthy();
    expect(
      screen.getByText('Exclusive design — inspiration preview only'),
    ).toBeTruthy();
    const disabledButton = screen.getByRole('button', {
      name: /Remix This Design/i,
    });
    expect(disabledButton.hasAttribute('disabled')).toBe(true);
  });
});
