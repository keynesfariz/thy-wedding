// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';

const mocks = vi.hoisted(() => ({
  mockSegment: vi.fn<() => string | null>(() => 'hero'),
  mockSignOut: vi.fn(),
  mockCookiesGet: vi.fn(),
  mockGetWedding: vi.fn(),
  mockGetMemberships: vi.fn(),
  mockRequireUser: vi.fn(),
  mockGetProfile: vi.fn(),
  mockStorage: vi.fn(),
  mockLoadWeddingBanner: vi.fn(),
  mockWeddingFeatures: vi.fn<
    () => {
      feature_key: string;
      enabled: boolean;
      billing_status: string;
      is_paid_feature: boolean;
    }[]
  >(() => []),
  mockFeaturesEqCalls: [] as [string, unknown][],
}));

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => mocks.mockSegment(),
  usePathname: () => '/dashboard/weddings/w-123/hero',
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => mocks.mockCookiesGet(name),
  }),
}));

vi.mock('@/lib/auth/actions', () => ({
  signOut: mocks.mockSignOut,
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: (...args: unknown[]) => mocks.mockGetWedding(...args),
  getMemberships: () => mocks.mockGetMemberships(),
  requireUser: () => mocks.mockRequireUser(),
  getProfile: () => mocks.mockGetProfile(),
}));

vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/storage',
  () => ({
    storage: (...args: unknown[]) => mocks.mockStorage(...args),
  }),
);

vi.mock('@/lib/billing/wedding-data', () => ({
  loadWeddingBanner: (...args: unknown[]) =>
    mocks.mockLoadWeddingBanner(...args),
  loadWeddingPublishState: vi.fn(async () => ({
    canPublish: true,
    hasPendingOrder: false,
    unpaidFeatureKeys: [],
    hasUnpaidFeatures: false,
  })),
}));

vi.mock('@/components/billing/publish-controls', () => ({
  PublishReadinessCard: () => <div data-testid="publish-readiness" />,
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    from: (table: string) => {
      if (table === 'wedding_features') {
        const chain = {
          eq: (column: string, value: unknown) => {
            mocks.mockFeaturesEqCalls.push([column, value]);
            return chain;
          },
          in: () => ({
            throwOnError: async () => ({
              data: [
                { feature_key: 'smart_rsvp', enabled: true },
                { feature_key: 'wishes', enabled: false },
              ],
            }),
          }),
          throwOnError: async () => ({ data: mocks.mockWeddingFeatures() }),
        };
        return {
          select: () => chain,
        };
      }
      if (table === 'occasions') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: () => ({
                  throwOnError: async () => ({ data: null }),
                }),
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            throwOnError: async () => ({ data: [] }),
          }),
        }),
      };
    },
  }),
}));

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent:
      '[popover]:not([hidden]) { display: block !important } [hidden] { display: none !important }',
  }),
);

import { SaasShell } from '@/components/saas-shell';
import { SIDEBAR_COLLAPSED_COOKIE } from '@/components/saas-shell-constants';
import { SaasTopbarShell } from '@/components/saas-topbar-shell';
import { ShellBreadcrumb } from '@/components/saas-shell-nav';
import { Navigation } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/navigation';
import { SidebarResources } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/sidebar-resources';
import WeddingLayout from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/layout';
import Overview from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/page';

const BASE = '/dashboard/weddings/w-123';

function clearSidebarCookie() {
  document.cookie = `${SIDEBAR_COLLAPSED_COOKIE}=; path=/; max-age=0`;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.mockSegment.mockReturnValue('hero');
  mocks.mockWeddingFeatures.mockReturnValue([]);
  mocks.mockFeaturesEqCalls.length = 0;
  clearSidebarCookie();
});

afterEach(cleanup);

describe('SaasShell persistent desktop rail & keyboard shortcut (#113)', () => {
  it('renders expanded (256px) or collapsed (56px) from initialCollapsed without flash and persists toggle to cookie', () => {
    const { rerender } = render(
      <SaasShell
        collapsible
        initialCollapsed={false}
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} />}
        headerLeft={<span>Breadcrumb</span>}>
        <div>Page body</div>
      </SaasShell>,
    );

    const aside = screen.getByRole('complementary');
    expect(aside.getAttribute('data-sidebar-state')).toBe('expanded');
    expect(aside.className).toContain('md:w-64');

    const collapseBtn = screen.getByRole('button', {
      name: 'Collapse sidebar',
    });
    fireEvent.click(collapseBtn);

    expect(aside.getAttribute('data-sidebar-state')).toBe('collapsed');
    expect(aside.className).toContain('md:w-14');
    expect(document.cookie).toContain(`${SIDEBAR_COLLAPSED_COOKIE}=1`);

    const expandBtn = screen.getByRole('button', { name: 'Expand sidebar' });
    fireEvent.click(expandBtn);
    expect(aside.getAttribute('data-sidebar-state')).toBe('expanded');
    expect(document.cookie).toContain(`${SIDEBAR_COLLAPSED_COOKIE}=0`);

    rerender(
      <SaasShell
        collapsible
        initialCollapsed={true}
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} />}
        headerLeft={<span>Breadcrumb</span>}>
        <div>Page body</div>
      </SaasShell>,
    );
    expect(aside.getAttribute('data-sidebar-state')).toBe('expanded');
  });

  it('starts collapsed when server passes initialCollapsed={true}', () => {
    render(
      <SaasShell
        collapsible
        initialCollapsed={true}
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} />}
        headerLeft={<span>Breadcrumb</span>}>
        <div>Page body</div>
      </SaasShell>,
    );

    const aside = screen.getByRole('complementary');
    expect(aside.getAttribute('data-sidebar-state')).toBe('collapsed');
    expect(aside.className).toContain('md:w-14');
  });

  it('toggles rail with Ctrl+B and Meta+B but ignores editable inputs', () => {
    render(
      <SaasShell
        collapsible
        initialCollapsed={false}
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} />}
        headerLeft={<span>Breadcrumb</span>}>
        <input aria-label="Couple quote" />
      </SaasShell>,
    );

    const aside = screen.getByRole('complementary');
    expect(aside.getAttribute('data-sidebar-state')).toBe('expanded');

    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    expect(aside.getAttribute('data-sidebar-state')).toBe('collapsed');
    expect(document.cookie).toContain(`${SIDEBAR_COLLAPSED_COOKIE}=1`);

    const input = screen.getByLabelText('Couple quote');
    fireEvent.keyDown(input, { key: 'b', metaKey: true });
    expect(aside.getAttribute('data-sidebar-state')).toBe('collapsed');

    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    expect(aside.getAttribute('data-sidebar-state')).toBe('expanded');
    expect(document.cookie).toContain(`${SIDEBAR_COLLAPSED_COOKIE}=0`);
  });

  it('opens popover flyouts for nested groups in 56px rail mode and names every control', () => {
    mocks.mockSegment.mockReturnValue('partners');
    render(
      <SaasShell
        collapsible
        initialCollapsed={true}
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} />}
        sidebarFooterTop={
          <SidebarResources
            credits={{ starter: 8, wallet: 12 }}
            storage={{ mb: 42, label: '42.0 / 50 MB' }}
            mediaHref={`${BASE}/media`}
          />
        }
        headerLeft={<span>Breadcrumb</span>}>
        <div>Page body</div>
      </SaasShell>,
    );

    const aside = screen.getByRole('complementary');
    const coupleBtn = within(aside).getByRole('button', {
      name: 'Couple & People',
    });
    fireEvent.click(coupleBtn);

    const flyout = screen.getByRole('dialog', { name: 'Couple & People' });
    expect(
      within(flyout)
        .getByRole('link', { name: 'Couple' })
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(
      within(flyout)
        .getByRole('link', { name: 'Entourage' })
        .getAttribute('href'),
    ).toBe(`${BASE}/entourage`);
    expect(
      within(flyout)
        .getByRole('link', { name: 'Love Story' })
        .getAttribute('href'),
    ).toBe(`${BASE}/love-story`);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(coupleBtn.getAttribute('aria-expanded')).toBe('false');

    const agent = createAgent();
    expectNamedControls(agent);
  });
});

describe('Mobile Sheet drawer from sticky header (#113)', () => {
  it('opens full navigation, resources, and Sign out inside a Sheet dialog', () => {
    render(
      <SaasShell
        collapsible
        initialCollapsed={true}
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} />}
        sidebarFooterTop={
          <SidebarResources
            credits={{ starter: 5, wallet: 10 }}
            storage={{ mb: 12.5, label: '12.5 / 50 MB' }}
            mediaHref={`${BASE}/media`}
          />
        }
        headerLeft={<span>Breadcrumb</span>}>
        <div>Page body</div>
      </SaasShell>,
    );

    const menuButton = screen.getByRole('button', { name: 'Menu' });
    fireEvent.click(menuButton);

    const sheet = screen.getByRole('dialog', { name: 'Navigation' });
    expect(within(sheet).getByRole('link', { name: 'Overview' })).toBeTruthy();
    expect(
      within(sheet).getByRole('link', { name: /AI Credits/i }),
    ).toBeTruthy();
    expect(within(sheet).getByRole('link', { name: /Storage/i })).toBeTruthy();
    expect(
      within(sheet).getByRole('button', { name: 'Sign out' }),
    ).toBeTruthy();
  });
});

describe('SidebarResources AI Credits & Storage rows and 80% warning dot (#113)', () => {
  it('links AI Credits to Account and Storage to Media Library in expanded mode', () => {
    render(
      <SaasShell
        collapsible
        initialCollapsed={false}
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} />}
        sidebarFooterTop={
          <SidebarResources
            credits={{ starter: 10, wallet: 25 }}
            storage={{ mb: 20, label: '20.0 / 50 MB' }}
            mediaHref={`${BASE}/media`}
          />
        }
        headerLeft={<span>Breadcrumb</span>}>
        <div>Page body</div>
      </SaasShell>,
    );

    const aside = screen.getByRole('complementary');
    const creditsLink = within(aside).getByRole('link', {
      name: /AI Credits/i,
    });
    expect(creditsLink.getAttribute('href')).toBe('/dashboard/account');
    expect(creditsLink.textContent).toContain('35');

    const storageLink = within(aside).getByRole('link', { name: /Storage/i });
    expect(storageLink.getAttribute('href')).toBe(`${BASE}/media`);
    expect(storageLink.textContent).toContain('20.0 / 50 MB');
  });

  it('shows a storage warning dot at 80% (40 MB) or higher in 56px rail mode and hides it below 80%', () => {
    const { rerender } = render(
      <SaasShell
        collapsible
        initialCollapsed={true}
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} />}
        sidebarFooterTop={
          <SidebarResources
            credits={{ starter: 10, wallet: 25 }}
            storage={{ mb: 39.9, label: '39.9 / 50 MB' }}
            mediaHref={`${BASE}/media`}
          />
        }
        headerLeft={<span>Breadcrumb</span>}>
        <div>Page body</div>
      </SaasShell>,
    );

    const aside = screen.getByRole('complementary');
    expect(within(aside).queryByTestId('storage-warning-dot')).toBeNull();

    rerender(
      <SaasShell
        collapsible
        initialCollapsed={true}
        sidebarHeader={<span>ThyWedding</span>}
        sidebarNav={<Navigation base={BASE} />}
        sidebarFooterTop={
          <SidebarResources
            credits={{ starter: 10, wallet: 25 }}
            storage={{ mb: 40, label: '40.0 / 50 MB' }}
            mediaHref={`${BASE}/media`}
          />
        }
        headerLeft={<span>Breadcrumb</span>}>
        <div>Page body</div>
      </SaasShell>,
    );

    expect(within(aside).getByTestId('storage-warning-dot')).toBeTruthy();
  });
});

describe('WeddingLayout, Overview deduplication, and lightweight topbar shell (#113, #176)', () => {
  function seedLayoutMocks(status: string, banner: string | null = null) {
    mocks.mockGetWedding.mockResolvedValue({
      wedding: {
        id: 'w-123',
        slug: 'ada-grace',
        status,
        starter_credits_remaining: 15,
      },
      role: 'owner',
    });
    mocks.mockGetMemberships.mockResolvedValue([]);
    mocks.mockRequireUser.mockResolvedValue({
      id: 'u-1',
      app_metadata: {},
    });
    mocks.mockGetProfile.mockResolvedValue({
      wallet_credits_balance: 5,
    });
    mocks.mockStorage.mockResolvedValue({
      images: [],
      mb: 41.2,
      label: '41.2 / 50 MB',
      categories: {},
    });
    mocks.mockLoadWeddingBanner.mockResolvedValue(banner);
  }

  it('renders Preview Draft for unpublished weddings (draft, unpublished, archived) and loads all free & paid feature states', async () => {
    mocks.mockCookiesGet.mockReturnValue({ value: '1' });
    mocks.mockWeddingFeatures.mockReturnValue([
      {
        feature_key: 'occasions',
        enabled: false,
        billing_status: 'free',
        is_paid_feature: false,
      },
      {
        feature_key: 'wishes',
        enabled: true,
        billing_status: 'unpaid',
        is_paid_feature: true,
      },
    ]);

    for (const status of ['draft', 'unpublished', 'archived']) {
      cleanup();
      mocks.mockFeaturesEqCalls.length = 0;
      seedLayoutMocks(
        status,
        status === 'draft' ? 'Payment required before publishing' : null,
      );

      const element = await WeddingLayout({
        params: Promise.resolve({ weddingId: 'w-123' }),
        children: <div>Child page</div>,
      });
      render(element);

      // Queries all wedding_features without filtering to paid-only features
      expect(mocks.mockFeaturesEqCalls).toEqual([['wedding_id', 'w-123']]);

      const aside = screen.getByRole('complementary');
      expect(aside.getAttribute('data-sidebar-state')).toBe('collapsed');
      expect(within(aside).queryByText(status)).toBeNull();

      // Free disabled feature (Events) gets EyeOff cue in sidebar
      const eventsLink = within(aside).getByRole('link', { name: 'Events' });
      expect(eventsLink.getAttribute('data-feature-state')).toBe('disabled');
      expect(
        eventsLink.querySelector('[data-feature-cue="disabled"]'),
      ).toBeTruthy();

      const header = screen.getByRole('banner');
      if (status === 'draft') {
        const badgeLink = within(header).getByRole('link', {
          name: /draft: Payment required before publishing/i,
        });
        expect(badgeLink.getAttribute('href')).toBe(`${BASE}/billing`);
      }

      const previewLink = within(header).getByRole('link', {
        name: 'Preview Draft',
      });
      expect(previewLink.getAttribute('href')).toBe(
        '/preview/canvas?weddingId=w-123&mode=full',
      );
      expect(previewLink.getAttribute('target')).toBe('_blank');
      expect(
        within(header).queryByRole('link', { name: '/wedding/ada-grace' }),
      ).toBeNull();
    }

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('renders a direct clickable /wedding/${slug} link in a new tab with no copy icon for published weddings', async () => {
    mocks.mockCookiesGet.mockReturnValue({ value: '0' });
    seedLayoutMocks('published');

    const element = await WeddingLayout({
      params: Promise.resolve({ weddingId: 'w-123' }),
      children: <div>Child page</div>,
    });
    render(element);

    const header = screen.getByRole('banner');
    expect(within(header).getByText('Live')).toBeTruthy();

    const liveLink = within(header).getByRole('link', {
      name: '/wedding/ada-grace',
    });
    expect(liveLink.getAttribute('href')).toBe('/wedding/ada-grace');
    expect(liveLink.getAttribute('target')).toBe('_blank');
    expect(liveLink.getAttribute('rel')).toContain('noopener');

    expect(within(header).queryByRole('link', { name: /Preview/i })).toBeNull();
    expect(within(header).queryByRole('button', { name: /Copy/i })).toBeNull();

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('removes duplicate AI Credits and Storage metric cards from Overview', async () => {
    mocks.mockGetWedding.mockResolvedValue({
      wedding: {
        id: 'w-123',
        slug: 'ada-grace',
        status: 'draft',
        partners: [{ name: 'Ada' }, { name: 'Grace' }],
        primary_countdown_occasion_id: 'occ-1',
        published_design_version_id: null,
        is_paid: false,
        starter_credits_remaining: 15,
      },
      role: 'owner',
    });

    const element = await Overview({
      params: Promise.resolve({ weddingId: 'w-123' }),
      searchParams: Promise.resolve({}),
    });
    render(element);

    expect(screen.queryByText('AI Credits')).toBeNull();
    expect(screen.queryByText('Storage')).toBeNull();
    expect(screen.getByText('Guest parties')).toBeTruthy();
  });

  it('renders a lightweight sticky top bar without a Wedding sidebar for Account and New Wedding', () => {
    render(
      <SaasTopbarShell currentLabel="Account & AI Wallet">
        <div>Account body</div>
      </SaasTopbarShell>,
    );

    expect(screen.queryByRole('complementary')).toBeNull();
    const header = screen.getByRole('banner');
    expect(
      within(header).getByRole('link', { name: 'ThyWedding' }),
    ).toBeTruthy();
    expect(within(header).getByText('Account & AI Wallet')).toBeTruthy();
    expect(
      within(header).getByRole('button', { name: 'Sign out' }),
    ).toBeTruthy();
  });

  it('renders wrapping clickable parent links and aria-current="page" on ShellBreadcrumb (#123)', () => {
    const onEvents = vi.fn((e: React.MouseEvent<HTMLAnchorElement>) =>
      e.preventDefault(),
    );
    const onTitle = vi.fn((e: React.MouseEvent<HTMLAnchorElement>) =>
      e.preventDefault(),
    );
    render(
      <ShellBreadcrumb
        parents={[
          { label: 'Events', href: '#events', onClick: onEvents },
          { label: 'Holy Matrimony', href: '#matrimony', onClick: onTitle },
        ]}
        currentLabel="Guest list"
      />,
    );

    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(nav.className).toContain('flex-wrap');
    fireEvent.click(within(nav).getByRole('link', { name: 'Events' }));
    fireEvent.click(within(nav).getByRole('link', { name: 'Holy Matrimony' }));
    expect(onEvents).toHaveBeenCalledTimes(1);
    expect(onTitle).toHaveBeenCalledTimes(1);

    const current = within(nav).getByText('Guest list');
    expect(current.getAttribute('aria-current')).toBe('page');
  });
});
