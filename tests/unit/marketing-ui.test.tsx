// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FaqSection } from '@/components/marketing/faq-section';
import {
  FeaturedGalleryGrid,
  VisualShowcaseSection,
} from '@/components/marketing/landing-sections';
import { PricingCalculator } from '@/components/marketing/pricing-calculator';
import type { GalleryCardItem } from '@/lib/gallery/data';
import { mapPricingCatalogRows } from '@/lib/marketing/pricing';

const catalog = mapPricingCatalogRows([
  {
    code: 'base_wedding',
    item_type: 'base_wedding',
    label: 'Base Wedding Invitation',
    description: 'Core sections, custom slug, and 5 starter AI credits.',
    price_idr: 99000,
  },
  {
    code: 'feature_smart_rsvp',
    item_type: 'feature',
    label: 'Smart RSVP & Guest Management',
    description: 'Personalized guest RSVP links and attendance tracking.',
    price_idr: 79000,
  },
  {
    code: 'feature_love_story',
    item_type: 'feature',
    label: 'Love Story Timeline',
    description: 'Illustrated relationship milestones.',
    price_idr: 29000,
  },
  {
    code: 'feature_photo_gallery',
    item_type: 'feature',
    label: 'Photo Gallery & Lightbox',
    description: 'Editorial photo gallery with lightbox.',
    price_idr: 39000,
  },
  {
    code: 'feature_video_embed',
    item_type: 'feature',
    label: 'Video Cover & Embed',
    description: 'Embedded pre-wedding film section.',
    price_idr: 29000,
  },
  {
    code: 'feature_cash_fund_registry',
    item_type: 'feature',
    label: 'Cash Fund & Gift Registry',
    description: 'Bank transfer accounts, QRIS, and gift wishlist.',
    price_idr: 49000,
  },
  {
    code: 'feature_wishes',
    item_type: 'feature',
    label: 'Wedding Wishes Guestbook',
    description: 'Guestbook wishes with couple replies.',
    price_idr: 29000,
  },
]);

const featuredDesigns: GalleryCardItem[] = [
  {
    designId: '01950000-0000-7000-8000-000000000001',
    designVersionId: '01950000-0000-7000-8000-000000000010',
    kind: 'studio',
    name: 'Silk Editorial',
    tier: 'open',
    studioPriceIdr: 99000,
    remixCount: 14,
    creatorDisplayName: 'ThyWedding Studio',
    creatorAvatarUrl: null,
    publishedAt: '2026-04-01T00:00:00Z',
    canRemix: true,
  },
  {
    designId: '01950000-0000-7000-8000-000000000002',
    designVersionId: '01950000-0000-7000-8000-000000000011',
    kind: 'community',
    name: 'Garden Minimal',
    tier: 'open',
    studioPriceIdr: 0,
    remixCount: 6,
    creatorDisplayName: 'Alya',
    creatorAvatarUrl: null,
    publishedAt: '2026-04-02T00:00:00Z',
    canRemix: true,
  },
];

describe('PricingCalculator', () => {
  afterEach(() => {
    cleanup();
  });

  it('updates live integer-IDR totals when toggling paid features and builds /login handoff URL', () => {
    render(<PricingCalculator catalog={catalog} isAuthenticated={false} />);

    expect(
      screen.getByText(/Draft & design for free — pay only when publishing/),
    ).toBeTruthy();

    const total = screen.getByTestId('calculator-total');
    expect(total.textContent).toMatch(/Rp\s99\.000/);

    const cta = screen.getByRole('link', {
      name: /Start with these Features/i,
    });
    expect(cta.getAttribute('href')).toBe('/login?next=%2Fonboarding');

    fireEvent.click(
      screen.getByRole('checkbox', { name: /Smart RSVP & Guest Management/i }),
    );
    expect(total.textContent).toMatch(/Rp\s178\.000/);

    fireEvent.click(
      screen.getByRole('checkbox', { name: /Photo Gallery & Lightbox/i }),
    );
    expect(total.textContent).toMatch(/Rp\s217\.000/);
    expect(cta.getAttribute('href')).toBe(
      '/login?next=%2Fonboarding%3Ffeatures%3Dsmart_rsvp%2Cphoto_gallery',
    );

    fireEvent.click(
      screen.getByRole('checkbox', { name: /Smart RSVP & Guest Management/i }),
    );
    expect(total.textContent).toMatch(/Rp\s138\.000/);
    expect(cta.getAttribute('href')).toBe(
      '/login?next=%2Fonboarding%3Ffeatures%3Dphoto_gallery',
    );
  });

  it('links directly to /onboarding?features=... when already authenticated', () => {
    render(<PricingCalculator catalog={catalog} isAuthenticated={true} />);

    fireEvent.click(
      screen.getByRole('checkbox', { name: /Wedding Wishes Guestbook/i }),
    );

    const cta = screen.getByRole('link', {
      name: /Start with these Features/i,
    });
    expect(cta.getAttribute('href')).toBe('/onboarding?features=wishes');
  });
});

describe('FaqSection', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders V1 FAQ accordion items and toggles panels on click', () => {
    render(<FaqSection />);

    const trigger = screen.getByRole('button', {
      name: /Can we draft and design our wedding invitation for free/i,
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    const exclusiveTrigger = screen.getByRole('button', {
      name: /Open and Exclusive Community Designs/i,
    });
    fireEvent.click(exclusiveTrigger);
    expect(exclusiveTrigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/Jane & John Doe/i)).toBeTruthy();
  });
});

describe('VisualShowcaseSection & FeaturedGalleryGrid', () => {
  afterEach(() => {
    cleanup();
  });

  it('presents the 3-step workflow and 5-page Guest invitation experience', () => {
    render(<VisualShowcaseSection />);

    expect(screen.getByText(/Pick Modular Features/i)).toBeTruthy();
    expect(screen.getByText(/Style in AI Design Canvas/i)).toBeTruthy();
    expect(screen.getByText(/Share & Track Smart RSVP/i)).toBeTruthy();

    for (const pageName of ['Home', 'Events', 'RSVP', 'Gifts', 'FAQ']) {
      expect(screen.getByText(pageName)).toBeTruthy();
    }
  });

  it('renders featured Shared Gallery cards linking directly to /gallery/[designId]', () => {
    render(<FeaturedGalleryGrid items={featuredDesigns} />);

    const silkLink = screen.getByRole('link', { name: 'Silk Editorial' });
    expect(silkLink.getAttribute('href')).toBe(
      '/gallery/01950000-0000-7000-8000-000000000001',
    );
    const gardenLink = screen.getByRole('link', { name: 'Garden Minimal' });
    expect(gardenLink.getAttribute('href')).toBe(
      '/gallery/01950000-0000-7000-8000-000000000002',
    );
  });
});
