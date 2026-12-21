'use client';

import {
  ActivityIcon,
  ArrowLeftIcon,
  CreditCardIcon,
  HeartIcon,
  LayoutDashboardIcon,
  MenuIcon,
  PaletteIcon,
  TagIcon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayoutEffect, useState } from 'react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';

const ADMIN_NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboardIcon, exact: true },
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
  {
    href: '/admin/telemetry',
    label: 'AI Telemetry',
    icon: ActivityIcon,
    exact: false,
  },
] as const;

function isActiveRoute(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNavigation() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit md:hidden"
        aria-expanded={open}
        aria-controls="admin-nav-links"
        onClick={() => setOpen((prev) => !prev)}>
        {open ? (
          <XIcon data-icon="inline-start" aria-hidden="true" />
        ) : (
          <MenuIcon data-icon="inline-start" aria-hidden="true" />
        )}
        {open ? 'Close Menu' : 'Admin Menu'}
      </Button>
      <nav
        id="admin-nav-links"
        aria-label="SaaS Admin"
        className={cn('hidden flex-col gap-1 md:flex', open && 'flex')}>
        {ADMIN_NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
          const active = isActiveRoute(pathname, href, exact);
          return (
            <Button
              key={href}
              className="justify-start"
              variant={active ? 'default' : 'ghost'}
              render={
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  onNavigate={(event) => {
                    if (active) event.preventDefault();
                    setOpen(false);
                  }}
                />
              }>
              <Icon data-icon="inline-start" aria-hidden="true" />
              {label}
            </Button>
          );
        })}
        <Button
          className="mt-2 justify-start"
          variant="outline"
          render={<Link href="/dashboard" onNavigate={() => setOpen(false)} />}>
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Back to Dashboard
        </Button>
      </nav>
    </div>
  );
}
