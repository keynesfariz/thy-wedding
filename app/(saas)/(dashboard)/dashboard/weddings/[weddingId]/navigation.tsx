'use client';

import { ShellBreadcrumb, SidebarNav } from '@/components/saas-shell-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  FileText,
  Info,
  LayoutDashboard,
  MessageSquareHeart,
  Palette,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { useState, useSyncExternalStore, type ReactNode } from 'react';

type NavItem = {
  path: string;
  name: string;
  icon: LucideIcon;
};

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Workspace',
    items: [
      { path: '', name: 'Overview', icon: LayoutDashboard },
      { path: 'content', name: 'Content & Layout', icon: FileText },
      { path: 'events', name: 'Events', icon: CalendarDays },
      { path: 'designs', name: 'Designs', icon: Palette },
    ],
  },
  {
    label: 'Guests',
    items: [
      { path: 'guests', name: 'Guests & RSVP', icon: Users },
      { path: 'wishes', name: 'Wishes', icon: MessageSquareHeart },
    ],
  },
  {
    label: 'Manage',
    items: [
      { path: 'billing', name: 'Billing & Features', icon: CreditCard },
      { path: 'settings', name: 'Settings & Team', icon: Settings },
    ],
  },
];

const titles: Record<string, string> = Object.fromEntries(
  navGroups.flatMap((group) =>
    group.items.map((item) => [item.path, item.name]),
  ),
);

// The server shell can arrive well before the switcher's click handler.
const subscribeToHydration = () => () => {};
export function WeddingSwitcher({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  return (
    <div className="my-3">
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={!hydrated}
          render={
            <Button
              variant="outline"
              size="sm"
              className="h-9 w-full justify-between px-2.5 py-1 font-medium"
            />
          }
          aria-label="Wedding Switcher">
          <span className="truncate">{slug}</span>
          <ChevronDown
            className="text-muted-foreground size-4 shrink-0"
            data-icon="inline-end"
            aria-hidden="true"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="p-2">{children}</DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function Navigation({ base }: { base: string }) {
  const current = useSelectedLayoutSegment() ?? '';
  const groups = navGroups.map((group) => ({
    label: group.label,
    items: group.items.map(({ path, name, icon }) => ({
      href: path ? base + '/' + path : base,
      label: name,
      icon,
      active: path === current,
    })),
  }));
  return <SidebarNav ariaLabel="Wedding" groups={groups} />;
}

export function Breadcrumb({ base, slug }: { base: string; slug: string }) {
  const current = useSelectedLayoutSegment() ?? '';
  return (
    <ShellBreadcrumb
      rootHref={base}
      rootLabel={slug}
      currentLabel={current === 'media' ? 'Media' : titles[current]}
    />
  );
}

export function CopyLink({ path }: { path: string }) {
  const [label, setLabel] = useState('Copy link');
  const copied = label === 'Copied';
  return (
    <div className="bg-muted/30 flex min-w-0 items-center gap-2 border px-2.5 py-1.5">
      <code className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
        {path}
      </code>
      <Button
        variant="outline"
        size="sm"
        className="h-7 shrink-0 gap-1.5 px-2.5 text-xs"
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.origin + path);
            setLabel('Copied');
          } catch {
            setLabel('Copy manually');
          }
        }}>
        {copied ? (
          <Check className="size-3.5" aria-hidden="true" />
        ) : (
          <Copy className="size-3.5" aria-hidden="true" />
        )}
        <span>{label}</span>
      </Button>
    </div>
  );
}

export function WeddingStatusBadge({
  status,
  banner,
  billingHref,
}: {
  status: string;
  banner: string | null;
  billingHref: string;
}) {
  const label = status === 'published' ? 'Live' : status;
  if (!banner) {
    return (
      <Badge
        variant="secondary"
        className="inline-flex items-center gap-1.5 text-xs font-medium capitalize">
        {status === 'published' && (
          <span
            className="bg-foreground size-1.5 rounded-full"
            aria-hidden="true"
          />
        )}
        <span>{label}</span>
      </Badge>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            href={billingHref}
            aria-label={`${label}: ${banner}. Open Billing & Features`}
            className="border-border bg-secondary/60 text-foreground hover:bg-secondary focus-visible:ring-ring inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-medium capitalize transition-colors outline-none focus-visible:ring-2"
          />
        }>
        <span
          className="bg-primary size-1.5 shrink-0 rounded-full"
          aria-hidden="true"
        />
        <span>{label}</span>
        <Info
          className="text-muted-foreground size-3.5 shrink-0"
          aria-hidden="true"
        />
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        align="end"
        className="flex flex-col items-start gap-0.5 py-2">
        <span className="font-medium">{banner}</span>
        <span className="text-background/75 text-xs">
          Click to open Billing &amp; Features
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
