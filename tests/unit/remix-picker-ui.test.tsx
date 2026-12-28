// @vitest-environment jsdom
import { StrictMode } from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockRemixAction = vi.fn();

vi.mock('@/app/(saas)/(marketing)/gallery/[designId]/actions', () => ({
  remixDesignAction: (...args: unknown[]) => mockRemixAction(...args),
}));

import {
  RemixPickerDialog,
  type RemixTargetWedding,
} from '@/components/gallery/remix-picker-dialog';
import { defaultThemeConfig } from '@/lib/designs/theme-config';
import type { GalleryDesignDetail } from '@/lib/gallery/data';

const DESIGN_ID = '01950000-0000-7000-8000-000000000001';
const WEDDING_A = '01950000-0000-7000-8000-000000000011';
const WEDDING_B = '01950000-0000-7000-8000-000000000012';

const paidStudioDesign: GalleryDesignDetail = {
  designId: DESIGN_ID,
  designVersionId: '01950000-0000-7000-8000-000000000010',
  kind: 'studio',
  name: 'Silk Editorial',
  tier: 'open',
  studioPriceIdr: 99000,
  remixCount: 5,
  creatorDisplayName: 'ThyWedding Studio',
  creatorAvatarUrl: null,
  publishedAt: '2026-04-01T00:00:00Z',
  googleFonts: ['Cormorant Garamond'],
  themeConfig: defaultThemeConfig,
  sanitizerVersion: 'v1',
  canRemix: true,
};

const weddings: RemixTargetWedding[] = [
  {
    id: WEDDING_A,
    slug: 'alya-dimas',
    label: 'Alya & Dimas',
    role: 'owner',
    designCount: 3,
    isFull: false,
  },
  {
    id: WEDDING_B,
    slug: 'budi-citra',
    label: 'Budi & Citra',
    role: 'editor',
    designCount: 10,
    isFull: true,
  },
];

describe('RemixPickerDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('auto-opens when autoOpen is true and disables Weddings at the 10-Design cap', () => {
    render(
      <RemixPickerDialog
        design={paidStudioDesign}
        weddings={weddings}
        autoOpen
      />,
    );

    expect(screen.getByText('Choose Target Wedding')).toBeTruthy();
    expect(screen.getByText('3 / 10 Designs')).toBeTruthy();
    expect(screen.getByText('10 / 10 Designs')).toBeTruthy();

    const eligibleButton = screen.getByRole('button', {
      name: /Alya & Dimas/i,
      hidden: true,
    });
    const fullButton = screen.getByRole('button', {
      name: /Budi & Citra/i,
      hidden: true,
    });
    expect(eligibleButton.hasAttribute('disabled')).toBe(false);
    expect(fullButton.hasAttribute('disabled')).toBe(true);

    const newWeddingLink = screen.getByRole('link', {
      name: /\+ New Wedding with this Design/i,
      hidden: true,
    });
    expect(newWeddingLink.getAttribute('href')).toBe(
      `/dashboard/new?remix=${DESIGN_ID}`,
    );
  });

  it('shows empty-state guidance when the user has 0 Weddings', () => {
    render(
      <RemixPickerDialog design={paidStudioDesign} weddings={[]} autoOpen />,
    );

    expect(screen.getByText(/You don’t have any Weddings yet/i)).toBeTruthy();
    expect(
      screen.getByRole('link', {
        name: /\+ New Wedding with this Design/i,
        hidden: true,
      }),
    ).toBeTruthy();
  });

  it('invokes remixDesignAction for an eligible Wedding and displays returned errors', async () => {
    mockRemixAction.mockResolvedValue({
      error: 'Could not remix this Design.',
    });

    render(
      <RemixPickerDialog
        design={paidStudioDesign}
        weddings={weddings}
        autoOpen={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Remix This Design/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Alya & Dimas/i, hidden: true }),
    );

    await waitFor(() => {
      expect(mockRemixAction).toHaveBeenCalledWith({
        sourceDesignId: DESIGN_ID,
        targetWeddingId: WEDDING_A,
      });
    });

    expect(
      await screen.findByText('Could not remix this Design.'),
    ).toBeTruthy();
  });

  it('keeps autoOpen dialog open under React StrictMode double-effect invocation', () => {
    render(
      <StrictMode>
        <RemixPickerDialog
          design={paidStudioDesign}
          weddings={weddings}
          autoOpen
        />
      </StrictMode>,
    );

    expect(screen.getByText('Choose Target Wedding')).toBeTruthy();
  });
});
