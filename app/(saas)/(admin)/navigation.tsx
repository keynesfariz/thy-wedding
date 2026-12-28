'use client';

import {
  ActivityIcon,
  CreditCardIcon,
  HeartIcon,
  LayoutDashboardIcon,
  PaletteIcon,
  TagIcon,
  type LucideIcon,
} from 'lucide-react';
import { usePathname } from 'next/navigation';
import { ShellBreadcrumb, SidebarNav } from '@/components/saas-shell-nav';

type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact: boolean;
};

const ADMIN_NAV_GROUPS: { label: string; items: AdminNavItem[] }[] = [
  {
    label: 'Operations',
    items: [
      {
        href: '/admin',
        label: 'Overview',
        icon: LayoutDashboardIcon,
        exact: true,
      },
      {
        href: '/admin/payments',
        label: 'Verification Queue',
        icon: CreditCardIcon,
        exact: false,
      },
      {
        href: '/admin/weddings',
        label: 'Weddings & Credits',
        icon: HeartIcon,
        exact: false,
      },
    ],
  },
  {
    label: 'Catalog',
    items: [
      {
        href: '/admin/studio-designs',
        label: 'Studio Designs',
        icon: PaletteIcon,
        exact: false,
      },
      {
        href: '/admin/pricing',
        label: 'Pricing Catalog',
        icon: TagIcon,
        exact: false,
      },
    ],
  },
  {
    label: 'Insights',
    items: [
      {
        href: '/admin/telemetry',
        label: 'AI Telemetry',
        icon: ActivityIcon,
        exact: false,
      },
    ],
  },
];

const ALL_ADMIN_ITEMS = ADMIN_NAV_GROUPS.flatMap((group) => group.items);

function isActiveRoute(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNavigation() {
  const pathname = usePathname();
  const groups = ADMIN_NAV_GROUPS.map((group) => ({
    label: group.label,
    items: group.items.map(({ href, label, icon, exact }) => ({
      href,
      label,
      icon,
      active: isActiveRoute(pathname, href, exact),
    })),
  }));

  return (
    <SidebarNav
      ariaLabel="SaaS Admin"
      navId="admin-nav-links"
      groups={groups}
    />
  );
}

export function AdminBreadcrumb() {
  const pathname = usePathname();
  const current =
    ALL_ADMIN_ITEMS.find((item) =>
      isActiveRoute(pathname, item.href, item.exact),
    )?.label ?? 'Overview';

  return (
    <ShellBreadcrumb
      rootHref="/admin"
      rootLabel="Admin"
      currentLabel={current}
    />
  );
}
