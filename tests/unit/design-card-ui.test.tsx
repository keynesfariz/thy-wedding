// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockUpdateTier = vi.fn();
const mockUpdateShowcase = vi.fn();

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/designs/actions',
  () => ({
    createDesign: vi.fn(),
    renameDesign: vi.fn(),
    deleteDesign: vi.fn(),
    updateDesignTier: (...args: unknown[]) => mockUpdateTier(...args),
    updateDesignShowcase: (...args: unknown[]) => mockUpdateShowcase(...args),
  }),
);

import { DesignCard } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/designs/design-card';

const WEDDING_ID = '01950000-0000-7000-8000-000000000001';
const DESIGN_ID = '01950000-0000-7000-8000-000000000002';

describe('DesignCard Shared Gallery visibility controls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateTier.mockResolvedValue(null);
    mockUpdateShowcase.mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
  });

  it('shows Owner-only Exclusive upgrade guidance, Showcase switch, and direct anonymized preview link for published Exclusive designs', () => {
    render(
      <DesignCard
        id={DESIGN_ID}
        weddingId={WEDDING_ID}
        name="Ivory Editorial"
        working="Working v2"
        published={2}
        isLivePublished
        isOwner
        tier="exclusive"
        exclusiveBillingStatus="unpaid"
        showcaseInGallery={false}
        remixCount={0}
      />,
    );

    const exclusiveToggle = screen.getByRole('button', { name: 'Exclusive' });
    expect(exclusiveToggle.getAttribute('aria-pressed')).toBe('true');
    const billingLink = screen.getByRole('link', {
      name: /Billing & Features/i,
    });
    expect(billingLink.getAttribute('href')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/billing`,
    );

    const showcaseSwitch = screen.getByRole('switch', {
      name: /Showcase your design/i,
    });
    expect(showcaseSwitch.hasAttribute('disabled')).toBe(false);
    fireEvent.click(showcaseSwitch);
    expect(mockUpdateShowcase).toHaveBeenCalledWith(
      WEDDING_ID,
      DESIGN_ID,
      true,
    );

    const previewLink = screen.getByRole('link', {
      name: /Anonymized Preview/i,
    });
    expect(previewLink.getAttribute('href')).toBe(`/gallery/${DESIGN_ID}`);
  });

  it('disables tier and showcase controls with Owner only gating for Editors', () => {
    render(
      <DesignCard
        id={DESIGN_ID}
        weddingId={WEDDING_ID}
        name="Ivory Editorial"
        working="Working v1"
        isLivePublished={false}
        isOwner={false}
        tier="exclusive"
        exclusiveBillingStatus="paid"
        showcaseInGallery={true}
        remixCount={3}
      />,
    );

    expect(screen.getByText('Owner only')).toBeTruthy();
    const openToggle = screen.getByRole('button', { name: 'Open' });
    const exclusiveToggle = screen.getByRole('button', { name: 'Exclusive' });
    const showcaseSwitch = screen.getByRole('switch', {
      name: /Showcase your design/i,
    });

    expect(
      openToggle.hasAttribute('disabled') ||
        openToggle.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    expect(
      exclusiveToggle.hasAttribute('disabled') ||
        exclusiveToggle.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    expect(
      showcaseSwitch.hasAttribute('disabled') ||
        showcaseSwitch.getAttribute('aria-disabled') === 'true',
    ).toBe(true);

    fireEvent.click(openToggle);
    fireEvent.click(showcaseSwitch);
    expect(mockUpdateTier).not.toHaveBeenCalled();
    expect(mockUpdateShowcase).not.toHaveBeenCalled();
  });
});
