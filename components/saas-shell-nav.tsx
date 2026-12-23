'use client';

import { MenuIcon, XIcon, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import {
  useLayoutEffect,
  useState,
  type ReactNode,
  type MouseEventHandler,
} from 'react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';

type SidebarNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
};

type SidebarNavGroup = {
  label: string;
  items: SidebarNavItem[];
};

function SidebarNavItemButton({
  item,
  onClose,
}: {
  item: SidebarNavItem;
  onClose: () => void;
}) {
  const { href, label, icon: Icon, active } = item;
  return (
    <Button
      size="sm"
      className={cn(
        'h-8 w-full justify-start gap-2.5 px-2.5 text-sm font-medium',
        active
          ? 'bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
      )}
      variant={active ? 'default' : 'ghost'}
      render={
        <Link
          href={href}
          aria-current={active ? 'page' : undefined}
          onNavigate={(event) => {
            if (active) event.preventDefault();
            onClose();
          }}
        />
      }>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </Button>
  );
}

export function SidebarNav({
  ariaLabel,
  menuLabel = 'Menu',
  closeMenuLabel = 'Menu',
  navId,
  groups,
  mobileFooter,
}: {
  ariaLabel: string;
  menuLabel?: string;
  closeMenuLabel?: string;
  navId?: string;
  groups: SidebarNavGroup[];
  mobileFooter?: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  const close = () => setOpen(false);
  const toggle = open
    ? { label: closeMenuLabel, Icon: XIcon }
    : { label: menuLabel, Icon: MenuIcon };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full justify-between md:hidden"
        aria-expanded={open}
        aria-controls={navId}
        onClick={() => setOpen((prev) => !prev)}>
        <span>{toggle.label}</span>
        <toggle.Icon className="size-4" aria-hidden="true" />
      </Button>
      <nav
        id={navId}
        aria-label={ariaLabel}
        className={cn('hidden space-y-4 pt-2 md:block', open && 'block pt-3')}>
        {groups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <p className="text-muted-foreground px-2.5 pb-1 text-xs font-medium tracking-wider uppercase">
              {group.label}
            </p>
            {group.items.map((item) => (
              <SidebarNavItemButton
                key={item.href}
                item={item}
                onClose={close}
              />
            ))}
          </div>
        ))}
        {mobileFooter && (
          <div className="border-t pt-2 md:hidden">{mobileFooter(close)}</div>
        )}
      </nav>
    </>
  );
}

type BreadcrumbLink = {
  label: string;
  href: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

type BreadcrumbProps = { currentLabel: string } & (
  { rootHref: string; rootLabel: string } | { parents: BreadcrumbLink[] }
);

export function ShellBreadcrumb(props: BreadcrumbProps) {
  const parents =
    'parents' in props
      ? props.parents
      : [{ label: props.rootLabel, href: props.rootHref }];
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-sm">
      {parents.map(({ label, href, onClick }: BreadcrumbLink) => (
        <span
          key={href}
          className="flex max-w-full min-w-0 items-center gap-1.5">
          <Link
            className="text-muted-foreground hover:text-foreground truncate transition-colors"
            href={href}
            onClick={onClick}>
            {label}
          </Link>
          <span className="text-muted-foreground/60" aria-hidden="true">
            /
          </span>
        </span>
      ))}
      <span
        aria-current="page"
        className="text-foreground truncate font-medium">
        {props.currentLabel}
      </span>
    </nav>
  );
}
