// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CreditTopupSection,
  TopupOrderHistoryCard,
} from '@/app/(saas)/(dashboard)/dashboard/account/credit-topup-section';
import { Team } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/settings/team';
import { PaymentsQueue } from '@/app/(saas)/(admin)/admin/payments/payments-queue';
import { PricingCatalogManager } from '@/app/(saas)/(admin)/admin/pricing/pricing-manager';
import { StudioDesignsManager } from '@/app/(saas)/(admin)/admin/studio-designs/studio-designs-manager';
import { WeddingsConsole } from '@/app/(saas)/(admin)/admin/weddings/weddings-console';
import { GalleryCard } from '@/components/gallery/gallery-card';
import { RemixPickerDialog } from '@/components/gallery/remix-picker-dialog';
import { Gifts } from '@/components/invitation/gifts';
import { Venue } from '@/components/invitation/venue';
import { rsvpCopy } from '@/components/invitation/rsvp-copy';
import { wishesCopy } from '@/components/invitation/wishes-copy';
import { DeleteMedia } from '@/components/media-upload';
import { VisualShowcaseSection } from '@/components/marketing/landing-sections';
import { BASE_INCLUDED_CAPABILITIES } from '@/lib/billing/payment-instructions';
import { defaultThemeConfig } from '@/lib/designs/theme-config';
import { validateCsvImport } from '@/lib/guests/csv';
import { guestInputSchema } from '@/lib/guests/schema';
import type { WeddingInvitationViewModel } from '@/lib/invitation/model';
import { rsvpErrorMessage } from '@/lib/rsvp/messages';
import { wishErrorMessage } from '@/lib/wishes/messages';

vi.mock('@/components/invitation/venue-controls', () => ({
  VenueMap: () => <div data-testid="venue-map" />,
}));

vi.mock('@/lib/media/client', () => ({
  deleteMedia: vi.fn(),
  uploadMedia: vi.fn(),
}));

vi.mock('@/lib/billing/account-actions', () => ({
  cancelCreditTopupAction: vi.fn(),
  submitCreditTopupAction: vi.fn(),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/settings/actions',
  () => ({
    changeTeam: vi.fn(),
  }),
);

vi.mock('@/app/(saas)/(marketing)/gallery/[designId]/actions', () => ({
  remixDesignAction: vi.fn(),
}));

vi.mock('@/app/(saas)/(admin)/admin/payments/actions', () => ({
  markBillingOrderPaidAction: vi.fn(),
  rejectBillingOrderAction: vi.fn(),
}));

vi.mock('@/app/(saas)/(admin)/admin/pricing/actions', () => ({
  updatePricingCatalogItemAction: vi.fn(),
}));

vi.mock('@/app/(saas)/(admin)/admin/studio-designs/actions', () => ({
  createStudioDesignAction: vi.fn(),
  toggleStudioDesignPublishAction: vi.fn(),
  updateStudioDesignAction: vi.fn(),
}));

vi.mock('@/app/(saas)/(admin)/admin/weddings/actions', () => ({
  adminAdjustCreditsAction: vi.fn(),
  adminOverrideWeddingSlugAction: vi.fn(),
  adminRecordPaymentAdjustmentAction: vi.fn(),
  adminUpdateWeddingLifecycleAction: vi.fn(),
}));

afterEach(() => {
  cleanup();
});

function makeWedding(locale: 'en' | 'id'): WeddingInvitationViewModel {
  return {
    id: 'w-1',
    slug: 'nadia-dimas',
    locale,
    default_timezone: 'Asia/Jakarta',
    partners: [
      { nickname: 'Nadia', full_name: 'Nadia Putri', role: 'Bride', bio: '' },
      { nickname: 'Dimas', full_name: 'Dimas Pratama', role: 'Groom', bio: '' },
    ],
    hero_media_id: null,
    logo_media_id: null,
    logo_adapt_monochrome: false,
    og_image_media_id: null,
    opening_cover_enabled: true,
    opening_cover_subtitle: null,
    quote: null,
    quote_author: null,
    rsvp_deadline: null,
    default_max_pax: 2,
    theme: null,
    primary_countdown_occasion_id: null,
    home_section_order: [],
    features: [],
    occasions: [
      {
        id: 'occ-1',
        title: 'Akad Nikah',
        subtitle: 'Intimate morning ceremony',
        start_at: '2026-10-18T02:00:00Z',
        end_at: '2026-10-18T04:00:00Z',
        until_finish: false,
        timezone: 'Asia/Jakarta',
        venue_name: 'Pendopo Agung',
        venue_address: 'Jl. Kemang Raya No. 12, Jakarta',
        venue_lat: null,
        venue_lng: null,
        google_maps_url: 'https://maps.google.com/?q=Pendopo+Agung',
        sort_order: 0,
        is_private: false,
        rundown_items: [],
        dress_code: null,
        information_items: [],
        travel_blocks: [],
      },
      {
        id: 'occ-2',
        title: 'Resepsi',
        subtitle: 'Evening celebration',
        start_at: '2026-10-18T11:00:00Z',
        end_at: null,
        until_finish: true,
        timezone: 'Asia/Jakarta',
        venue_name: 'Ballroom Harmoni',
        venue_address: 'Jl. Sudirman No. 88, Jakarta',
        venue_lat: null,
        venue_lng: null,
        google_maps_url: 'https://maps.google.com/?q=Ballroom+Harmoni',
        sort_order: 1,
        is_private: false,
        rundown_items: [],
        dress_code: null,
        information_items: [],
        travel_blocks: [],
      },
    ],
    entourage: [],
    love_story: [],
    gallery_items: [],
    video_embed: null,
    faqs: [],
    gifts_config: {
      accounts: [
        {
          id: 'acc-1',
          provider: 'BCA',
          account_number: '1234567890',
          account_holder: 'Nadia Putri',
        },
        {
          id: 'acc-2',
          provider: 'Mandiri',
          account_number: '9876543210',
          account_holder: 'Dimas Pratama',
        },
      ],
      qris_media_id: null,
      shipping_address: {
        recipient_name: 'Nadia Putri',
        phone: '+62 811-0000-1111',
        address: 'Jl. Melati No. 5, Jakarta',
      },
      wishlist_items: [
        {
          id: 'wish-1',
          item_name: 'Espresso Machine',
          category: 'Kitchen',
          url: 'https://shop.example.com/espresso',
          price_hint: 'Rp 3.500.000',
          note: 'Matte black finish please',
          photo_media_id: null,
        },
        {
          id: 'wish-2',
          item_name: 'Linen Duvet Set',
          category: 'Bedroom',
          url: 'https://shop.example.com/linen',
          price_hint: 'Rp 1.800.000',
          note: null,
          photo_media_id: null,
        },
      ],
    },
    media: {},
    wishes_config: {
      require_approval: false,
      allow_public_wishes: true,
    },
    event_labels: null,
  } as unknown as WeddingInvitationViewModel;
}

describe('Remaining Events & Features UI terminology', () => {
  it('uses Events instead of Occasions in base capabilities, guest CSV/schema, and marketing showcase', () => {
    expect(BASE_INCLUDED_CAPABILITIES.join(' ')).not.toMatch(/\bOccasions?\b/i);
    expect(BASE_INCLUDED_CAPABILITIES).toContain('Live Countdown & Events');

    const csv = validateCsvImport(
      'display_name,Ceremony\nBudi Santoso,\n',
      [{ id: 'occ-1', title: 'Ceremony' }],
      2,
    );
    expect(csv.rows[0]?.warnings).toEqual(['No Events assigned']);

    const dup = guestInputSchema.safeParse({
      display_name: 'Budi',
      occasions: [
        { occasion_id: '019c0000-0000-7000-8000-000000000001', max_pax: 2 },
        { occasion_id: '019c0000-0000-7000-8000-000000000001', max_pax: 2 },
      ],
    });
    expect(dup.success).toBe(false);
    if (!dup.success) {
      expect(dup.error.issues[0]?.message).toBe('Duplicate Event assignment');
    }

    render(<VisualShowcaseSection />);
    expect(document.body.textContent).not.toMatch(/\bper-occasion\b/i);
    expect(document.body.textContent).not.toMatch(/\bModular\b/i);
  });
});

describe('Localized invitation copy (en & id) and contextual accessible names', () => {
  it.each(['en', 'id'] as const)(
    'distinguishes repeated Venue copy & map controls in %s while preserving authored venue details',
    (locale) => {
      const wedding = makeWedding(locale);
      render(
        <>
          <Venue event={wedding.occasions[0]!} wedding={wedding} />
          <Venue event={wedding.occasions[1]!} wedding={wedding} />
        </>,
      );

      const copyPrefix = locale === 'id' ? 'Salin alamat' : 'Copy address';
      expect(
        screen.getByRole('button', {
          name: new RegExp(`${copyPrefix}.*Akad Nikah`, 'i'),
        }),
      ).toBeTruthy();
      expect(
        screen.getByRole('button', {
          name: new RegExp(`${copyPrefix}.*Resepsi`, 'i'),
        }),
      ).toBeTruthy();

      expect(
        screen.getByRole('link', { name: /Google Maps.*Akad Nikah/i }),
      ).toBeTruthy();
      expect(
        screen.getByRole('link', { name: /Google Maps.*Resepsi/i }),
      ).toBeTruthy();

      // Authored venue content stays intact
      expect(screen.getByText('Pendopo Agung')).toBeTruthy();
      expect(screen.getByText('Jl. Kemang Raya No. 12, Jakarta')).toBeTruthy();
    },
  );

  it.each(['en', 'id'] as const)(
    'distinguishes repeated Gifts copy & store controls in %s while preserving payment & wishlist data',
    (locale) => {
      const wedding = makeWedding(locale);
      render(<Gifts wedding={wedding} />);

      const copyPrefix = locale === 'id' ? 'Salin nomor' : 'Copy number';
      expect(
        screen.getByRole('button', {
          name: new RegExp(`${copyPrefix}.*BCA`, 'i'),
        }),
      ).toBeTruthy();
      expect(
        screen.getByRole('button', {
          name: new RegExp(`${copyPrefix}.*Mandiri`, 'i'),
        }),
      ).toBeTruthy();

      const storePrefix = locale === 'id' ? 'Lihat di toko' : 'View at store';
      expect(
        screen.getByRole('link', {
          name: new RegExp(`${storePrefix}.*Espresso Machine`, 'i'),
        }),
      ).toBeTruthy();
      expect(
        screen.getByRole('link', {
          name: new RegExp(`${storePrefix}.*Linen Duvet Set`, 'i'),
        }),
      ).toBeTruthy();

      // Payment and authored wishlist details stay intact
      expect(screen.getByText('1234567890')).toBeTruthy();
      expect(screen.getByText('Nadia Putri')).toBeTruthy();
      expect(screen.getByText('Matte black finish please')).toBeTruthy();
    },
  );

  it('keeps RSVP and Wishes copy concise, localized, and privacy-clear in en and id', () => {
    expect(rsvpCopy.en.notice).toMatch(/Events/);
    expect(rsvpCopy.en.selectAttendanceHint).toMatch(/Event/);
    expect(rsvpCopy.id.notice).toMatch(/acara/i);
    expect(rsvpErrorMessage('uninvited_occasion', 'en')).toMatch(/Events?/i);
    expect(rsvpErrorMessage('uninvited_occasion', 'id')).toMatch(/acara/i);

    expect(wishesCopy.en.tokenOnlyNotice).toMatch(/personal invitation link/i);
    expect(wishesCopy.id.tokenOnlyNotice).toMatch(/tautan undangan pribadi/i);
    expect(wishErrorMessage('links_not_allowed', 'en')).toMatch(/try again/i);
    expect(wishErrorMessage('links_not_allowed', 'id')).toMatch(/coba lagi/i);
  });

  it.each(['en', 'id'] as const)(
    'renders localized permanent deletion wording in DeleteMedia (%s)',
    (locale) => {
      render(
        <DeleteMedia
          weddingId="w-1"
          id="m-1"
          label="hero.jpg"
          locale={locale}
        />,
      );
      const expected =
        locale === 'id'
          ? /Hapus permanen.*hero\.jpg/i
          : /Delete.*hero\.jpg.*permanently/i;
      const trigger = screen.getByRole('button', { name: expected });
      expect(trigger).toBeTruthy();
      expect(trigger.textContent).toContain(
        locale === 'id' ? 'Hapus permanen' : 'Delete permanently',
      );
    },
  );
});

describe('Account credit top-up payment copy', () => {
  it('uses Confirm payment distinct from Paid and adds context to repeated Cancel controls', () => {
    const orders = [
      {
        id: 'ord-1',
        status: 'pending_verification',
        totalIdr: 49000,
        transferReference: 'REF-1',
        coupleNote: null,
        submittedAt: '2026-10-01T00:00:00Z',
        createdAt: '2026-10-01T00:00:00Z',
        packLabel: 'Starter Pack',
        creditsGranted: 10,
      },
    ];
    render(
      <>
        <CreditTopupSection
          packs={[
            {
              code: 'credits_10',
              label: 'Starter Pack',
              description: '10 credits',
              priceIdr: 49000,
              creditsGranted: 10,
            },
          ]}
          orders={orders}
        />
        <TopupOrderHistoryCard orders={orders} />
      </>,
    );

    expect(
      screen.getByRole('button', { name: /Confirm payment \(Rp\s*49\.000\)/i }),
    ).toBeTruthy();
    expect(
      screen.getByText(/Only verification marks your order Paid/i),
    ).toBeTruthy();
    expect(screen.getByText('Pending verification')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Cancel Starter Pack order/i }),
    ).toBeTruthy();
  });
});

describe('Settings Collaborators copy and accessible names', () => {
  it('uses Collaborator terminology, preserves Owner only limits, and distinguishes repeated controls', () => {
    render(
      <Team
        id="w-1"
        owner
        members={[
          { id: 'u-1', name: 'Nadia · 12345678 (you)', editor: false },
          { id: 'u-2', name: 'Dimas · 87654321', editor: true },
          { id: 'u-3', name: 'Rina · 11223344', editor: true },
        ]}
        invites={[
          {
            id: 'inv-1',
            email: 'planner@example.com',
            created_at: '2026-10-01T00:00:00Z',
            expires_at: '2026-10-08T00:00:00Z',
          },
        ]}
      />,
    );

    expect(screen.getByLabelText('Collaborator email')).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: /Remove Collaborator Dimas · 87654321/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: /Remove Collaborator Rina · 11223344/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: /Revoke invite for planner@example\.com/i,
      }),
    ).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\bEditor\b/);
  });
});

describe('Shared Gallery & SaaS Admin contextual accessible names', () => {
  it('gives GalleryCard footer Preview link and RemixPickerDialog clear context', () => {
    render(
      <>
        <GalleryCard
          item={{
            designId: 'd-1',
            designVersionId: 'dv-1',
            name: 'Ivory Botanical',
            kind: 'studio',
            tier: 'open',
            studioPriceIdr: 50000,
            remixCount: 3,
            creatorDisplayName: 'ThyWedding Studio',
            creatorAvatarUrl: null,
            publishedAt: '2026-10-01T00:00:00Z',
            canRemix: true,
          }}
        />
        <RemixPickerDialog
          design={{
            designId: 'd-1',
            designVersionId: 'dv-1',
            name: 'Ivory Botanical',
            kind: 'studio',
            tier: 'open',
            studioPriceIdr: 50000,
            remixCount: 3,
            creatorDisplayName: 'ThyWedding Studio',
            creatorAvatarUrl: null,
            publishedAt: '2026-10-01T00:00:00Z',
            googleFonts: [],
            themeConfig: defaultThemeConfig,
            sanitizerVersion: 'v1',
            canRemix: true,
          }}
          weddings={[
            {
              id: 'w-1',
              slug: 'nadia-dimas',
              label: 'Nadia & Dimas',
              role: 'editor',
              designCount: 2,
              isFull: false,
            },
          ]}
          autoOpen
        />
      </>,
    );

    const previewLinks = screen.getAllByRole('link', {
      name: /Preview Ivory Botanical/i,
    });
    expect(previewLinks.length).toBe(2);
    expect(screen.getByText('Collaborator')).toBeTruthy();
  });

  it('distinguishes repeated SaaS Admin row controls with context', () => {
    render(
      <>
        <PaymentsQueue
          pendingOrders={[
            {
              id: 'ord-1',
              order_kind: 'initial_publish',
              status: 'pending_verification',
              total_idr: 99000,
              transfer_reference: 'BCA-1',
              couple_note: null,
              submitted_at: '2026-10-01T00:00:00Z',
              paid_at: null,
              created_at: '2026-10-01T00:00:00Z',
              updated_at: '2026-10-01T00:00:00Z',
              buyer_user_id: 'u-1',
              buyer_name: 'Nadia',
              buyer_email: 'nadia@example.com',
              wedding_id: 'w-1',
              wedding_slug: 'nadia-dimas',
              items: [],
            },
          ]}
          paidOrders={[]}
          cancelledOrders={[]}
        />
        <PricingCatalogManager
          items={[
            {
              id: 'cat-1',
              code: 'base_wedding',
              item_type: 'base_wedding',
              label: 'Base Wedding',
              description: 'Core invitation',
              price_idr: 99000,
              credits_granted: 0,
              is_active: true,
              updated_at: '2026-10-01T00:00:00Z',
            },
          ]}
        />
        <StudioDesignsManager
          designs={[
            {
              id: 'sd-1',
              name: 'Ivory Botanical',
              studio_price_idr: 50000,
              studio_published: false,
              remix_count: 0,
              current_version_id: 'v-1',
              active_version_number: 1,
              studio_published_version_id: null,
              published_version_number: null,
              updated_at: '2026-10-01T00:00:00Z',
            },
          ]}
        />
        <WeddingsConsole
          weddings={[
            {
              id: 'w-1',
              slug: 'nadia-dimas',
              status: 'draft',
              is_paid: false,
              starter_credits_remaining: 5,
              published_design_version_id: null,
              published_at: null,
              created_at: '2026-10-01T00:00:00Z',
              owner_id: 'u-1',
              owner_name: 'Nadia',
              owner_email: 'nadia@example.com',
              owner_wallet_credits: 0,
            },
          ]}
          users={[
            {
              id: 'u-1',
              display_name: 'Nadia',
              email: 'nadia@example.com',
              wallet_credits_balance: 0,
              created_at: '2026-10-01T00:00:00Z',
              wedding_count: 1,
            },
          ]}
          paymentHistories={[]}
          creditTransactions={[]}
          paidOrders={[]}
        />
      </>,
    );

    expect(
      screen.getByRole('button', { name: /Mark Paid.*Initial Publish/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: /Reject \/ Cancel.*Initial Publish/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Edit Base Wedding/i }),
    ).toBeTruthy();
    expect(document.body.textContent).not.toContain('billing_order_items');
    expect(
      screen.getByRole('link', { name: /Open Canvas for Ivory Botanical/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Edit Ivory Botanical/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Publish Ivory Botanical/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Inspect nadia-dimas/i }),
    ).toBeTruthy();
  });
});
