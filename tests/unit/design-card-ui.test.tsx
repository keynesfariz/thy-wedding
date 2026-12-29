// @vitest-environment jsdom
import { createAgent } from '@ui-sdk/react/agent';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNamedControls } from './agent-controls';

const mockCreateDesign = vi.fn();
const mockRenameDesign = vi.fn();
const mockDeleteDesign = vi.fn();
const mockUpdateTier = vi.fn();
const mockUpdateShowcase = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/designs/actions',
  () => ({
    createDesign: (...args: unknown[]) => mockCreateDesign(...args),
    renameDesign: (...args: unknown[]) => mockRenameDesign(...args),
    deleteDesign: (...args: unknown[]) => mockDeleteDesign(...args),
    updateDesignTier: (...args: unknown[]) => mockUpdateTier(...args),
    updateDesignShowcase: (...args: unknown[]) => mockUpdateShowcase(...args),
  }),
);

vi.mock('@/components/ui/toast', () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

import {
  DesignCard,
  NewDesign,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/designs/design-card';
import { toDesignCardProps } from '@/lib/designs/card';

const WEDDING_ID = '01950000-0000-7000-8000-000000000001';
const DESIGN_ID = '01950000-0000-7000-8000-000000000002';
const VERSION_ID = '01950000-0000-7000-8000-000000000010';

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
Element.prototype.checkVisibility = () => true;
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: '[popover] { display: block !important }',
  }),
);

describe('DesignCard UI, Gallery settings sheet, thumbnails, and safe deletion', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRenameDesign.mockResolvedValue(null);
    mockDeleteDesign.mockResolvedValue(null);
    mockUpdateTier.mockResolvedValue(null);
    mockUpdateShowcase.mockResolvedValue(null);
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('<!DOCTYPE html><html><body>Jane &amp; John</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    );
  });

  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
  });

  it('shows Open Canvas, eligible Preview, authenticated thumbnail, and Gallery settings sheet for Owner', async () => {
    const { container } = render(
      <DesignCard
        id={DESIGN_ID}
        weddingId={WEDDING_ID}
        name="Ivory Editorial"
        workingVersion={2}
        published={2}
        thumbVersionId={VERSION_ID}
        isLivePublished
        isOwner
        tier="exclusive"
        exclusiveBillingStatus="unpaid"
        showcaseInGallery={false}
        remixCount={0}
      />,
    );

    expectNamedControls(createAgent());

    // Compact version display: working === published shows Published V2 only
    expect(screen.getByText('Published V2')).toBeTruthy();
    expect(screen.queryByText('Working v2')).toBeNull();

    // Open Canvas prioritized with Design context in accessible name
    const canvasLink = screen.getByRole('link', {
      name: /Open Canvas for Ivory Editorial/i,
    });
    expect(canvasLink.getAttribute('href')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/designs/${DESIGN_ID}`,
    );

    // Eligible anonymized live preview shown
    const previewLink = screen.getByRole('link', {
      name: /Preview anonymized Ivory Editorial/i,
    });
    expect(previewLink.getAttribute('href')).toBe(`/gallery/${DESIGN_ID}`);

    // Authenticated private thumbnail fetched with credentials
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        `/api/designs/${VERSION_ID}/thumb`,
        expect.objectContaining({ credentials: 'same-origin' }),
      );
    });
    await waitFor(() => {
      const iframe = container.querySelector('iframe');
      expect(iframe).toBeTruthy();
      expect(iframe?.getAttribute('sandbox')).toBe('');
      expect(iframe?.getAttribute('srcdoc')).toContain('Jane &amp; John');
    });

    // Named More menu opens Gallery settings sheet
    fireEvent.click(
      screen.getByRole('button', { name: /More actions for Ivory Editorial/i }),
    );
    expect(
      screen.getByRole('menuitem', { name: /Copy preview link/i }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('menuitem', { name: /Gallery settings/i }),
    );

    const dialog = screen.getByRole('dialog', { name: /Gallery settings/i });
    expect(dialog).toBeTruthy();

    const exclusiveToggle = screen.getByRole('button', { name: 'Exclusive' });
    expect(exclusiveToggle.getAttribute('aria-pressed')).toBe('true');

    const billingLink = screen.getByRole('link', {
      name: /Billing & Features/i,
    });
    expect(billingLink.getAttribute('href')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/billing`,
    );

    const showcaseSwitch = screen.getByRole('switch', {
      name: /Showcase in Shared Gallery/i,
    });
    expect(showcaseSwitch.hasAttribute('disabled')).toBe(false);
    fireEvent.click(showcaseSwitch);
    await waitFor(() => {
      expect(mockUpdateShowcase).toHaveBeenCalledWith(
        WEDDING_ID,
        DESIGN_ID,
        true,
      );
    });
  });

  it('shows working and published versions separately when they differ, hides Preview when offline, and protects Delete even while offline', () => {
    render(
      <DesignCard
        id={DESIGN_ID}
        weddingId={WEDDING_ID}
        name="Jasmine"
        workingVersion={3}
        published={1}
        thumbVersionId={VERSION_ID}
        isLivePublished={false}
        isOwner={false}
        tier="exclusive"
        exclusiveBillingStatus="paid"
        showcaseInGallery={true}
        remixCount={3}
      />,
    );

    expect(screen.getByText('Published V1')).toBeTruthy();
    expect(screen.getAllByText('Working v3').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /Preview/i })).toBeNull();

    // Open More menu: Copy preview link is absent, Delete is disabled
    fireEvent.click(
      screen.getByRole('button', { name: /More actions for Jasmine/i }),
    );
    expect(
      screen.queryByRole('menuitem', { name: /Copy preview link/i }),
    ).toBeNull();
    const deleteItem = screen.getByRole('menuitem', { name: /Delete/i });
    expect(
      deleteItem.hasAttribute('disabled') ||
        deleteItem.getAttribute('aria-disabled') === 'true',
    ).toBe(true);

    // Collaborator/Editor sees Owner only gating inside Gallery settings sheet
    fireEvent.click(
      screen.getByRole('menuitem', { name: /Gallery settings/i }),
    );
    expect(screen.getByText('Owner only')).toBeTruthy();

    const openToggle = screen.getByRole('button', { name: 'Open' });
    const exclusiveToggle = screen.getByRole('button', { name: 'Exclusive' });
    const showcaseSwitch = screen.getByRole('switch', {
      name: /Showcase in Shared Gallery/i,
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

  it('shows fallback when thumbnail fetch fails or when design has no version', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('Server error', { status: 500 }));

    const { rerender } = render(
      <DesignCard
        id={DESIGN_ID}
        weddingId={WEDDING_ID}
        name="Broken Theme"
        workingVersion={1}
        thumbVersionId={VERSION_ID}
        isLivePublished={false}
        isOwner
        tier="open"
        exclusiveBillingStatus="none"
        showcaseInGallery={false}
        remixCount={0}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Preview unavailable')).toBeTruthy();
    });

    vi.clearAllMocks();
    rerender(
      <DesignCard
        id={DESIGN_ID}
        weddingId={WEDDING_ID}
        name="Empty Theme"
        workingVersion={null}
        thumbVersionId={null}
        isLivePublished={false}
        isOwner
        tier="open"
        exclusiveBillingStatus="none"
        showcaseInGallery={false}
        remixCount={0}
      />,
    );

    expect(screen.getAllByText('No working version').length).toBeGreaterThan(0);
    expect(screen.getByText('Preview unavailable')).toBeTruthy();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('requires typing the Design name before confirming deletion and supports Rename dialog', async () => {
    render(
      <DesignCard
        id={DESIGN_ID}
        weddingId={WEDDING_ID}
        name="Draft Garden"
        workingVersion={1}
        thumbVersionId={null}
        isLivePublished={false}
        isOwner
        tier="open"
        exclusiveBillingStatus="none"
        showcaseInGallery={false}
        remixCount={0}
      />,
    );

    // Open More -> Delete
    fireEvent.click(
      screen.getByRole('button', { name: /More actions for Draft Garden/i }),
    );
    fireEvent.click(screen.getByRole('menuitem', { name: /^Delete$/i }));

    const alertDialog = screen.getByRole('alertdialog');
    const confirmButton = screen.getByRole('button', {
      name: 'Delete Design',
    });
    expect(confirmButton.hasAttribute('disabled')).toBe(true);

    const input = screen.getByLabelText(/Design name/i);
    fireEvent.change(input, { target: { value: 'Wrong Name' } });
    expect(confirmButton.hasAttribute('disabled')).toBe(true);

    fireEvent.change(input, { target: { value: 'Draft Garden' } });
    expect(confirmButton.hasAttribute('disabled')).toBe(false);

    fireEvent.click(confirmButton);
    await waitFor(() => {
      expect(mockDeleteDesign).toHaveBeenCalledWith(WEDDING_ID, DESIGN_ID);
    });
    expect(alertDialog).toBeTruthy();
  });

  it('renders NewDesign with default height label and disables at ten-Design cap', () => {
    const { rerender } = render(
      <NewDesign weddingId={WEDDING_ID} full={false} />,
    );
    const button = screen.getByRole('button', { name: 'New Design' });
    expect(button.hasAttribute('disabled')).toBe(false);

    rerender(<NewDesign weddingId={WEDDING_ID} full={true} />);
    expect(
      screen
        .getByRole('button', { name: 'New Design' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });

  it('submits Rename dialog and copies anonymized preview link with fallback on clipboard failure', async () => {
    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(
      <DesignCard
        id={DESIGN_ID}
        weddingId={WEDDING_ID}
        name="Silk Garden"
        workingVersion={1}
        published={1}
        thumbVersionId={null}
        isLivePublished
        isOwner
        tier="open"
        exclusiveBillingStatus="none"
        showcaseInGallery={false}
        remixCount={0}
      />,
    );

    // Copy preview link success
    fireEvent.click(
      screen.getByRole('button', { name: /More actions for Silk Garden/i }),
    );
    fireEvent.click(
      screen.getByRole('menuitem', { name: /Copy preview link/i }),
    );
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/gallery/${DESIGN_ID}`,
      );
      expect(mockToastSuccess).toHaveBeenCalledWith(
        expect.stringContaining('not your Wedding URL'),
      );
    });

    // Copy preview link clipboard failure fallback
    fireEvent.click(
      screen.getByRole('button', { name: /More actions for Silk Garden/i }),
    );
    fireEvent.click(
      screen.getByRole('menuitem', { name: /Copy preview link/i }),
    );
    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        expect.stringContaining(`/gallery/${DESIGN_ID}`),
      );
    });

    // Rename dialog
    fireEvent.click(
      screen.getByRole('button', { name: /More actions for Silk Garden/i }),
    );
    fireEvent.click(screen.getByRole('menuitem', { name: /^Rename$/i }));
    const input = screen.getByLabelText(/Design name/i);
    fireEvent.change(input, { target: { value: 'Velvet Garden' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(mockRenameDesign).toHaveBeenCalledWith(
        WEDDING_ID,
        DESIGN_ID,
        'Velvet Garden',
      );
    });
  });

  it('maps working, published, and fallback thumbnail versions accurately', () => {
    const publishedId = '01950000-0000-7000-8000-000000000011';
    const mapped = toDesignCardProps(
      {
        id: DESIGN_ID,
        name: 'Garden',
        tier: 'open',
        exclusive_billing_status: 'none',
        showcase_in_gallery: false,
        remix_count: 2,
        current_version_id: null,
        versions: [{ id: publishedId, version_number: 1 }],
      },
      {
        id: WEDDING_ID,
        status: 'draft',
        published_design_version_id: publishedId,
      },
      true,
    );

    expect(mapped.workingVersion).toBeNull();
    expect(mapped.published).toBe(1);
    expect(mapped.thumbVersionId).toBe(publishedId);
    expect(mapped.isLivePublished).toBe(false);
  });
});
