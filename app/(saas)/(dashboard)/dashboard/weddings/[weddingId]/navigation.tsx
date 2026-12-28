'use client';

import {
  ShellBreadcrumb,
  SidebarNav,
  type SidebarNavEntry,
  type SidebarNavGroup,
} from '@/components/saas-shell-nav';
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
  CircleHelp,
  Copy,
  CreditCard,
  FolderOpen,
  Gift,
  HeartHandshake,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  ListOrdered,
  Palette,
  Settings,
  Sparkles,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import {
  NAV_PATH_TO_FEATURE_KEY,
  PAID_FEATURE_ICONS,
  getFeatureNavPresentation,
  type FeatureNavState,
} from '@/lib/content/feature-meta';
import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { useState, useSyncExternalStore, type ReactNode } from 'react';

type NavDestination = {
  path: string;
  name: string;
  icon: LucideIcon;
};

type NavSubgroup = {
  id: string;
  name: string;
  icon: LucideIcon;
  items: NavDestination[];
};

type NavEntry = NavDestination | NavSubgroup;

const navGroups: { label: string; items: NavEntry[] }[] = [
  {
    label: 'Wedding',
    items: [
      { path: '', name: 'Overview', icon: LayoutDashboard },
      { path: 'designs', name: 'Designs', icon: Palette },
    ],
  },
  {
    label: 'Invitation',
    items: [
      { path: 'hero', name: 'Hero & Branding', icon: Sparkles },
      { path: 'layout', name: 'Home Order & Features', icon: ListOrdered },
      {
        id: 'couple-people',
        name: 'Couple & People',
        icon: HeartHandshake,
        items: [
          { path: 'partners', name: 'Partners', icon: UserRound },
          { path: 'entourage', name: 'Entourage', icon: UsersRound },
          {
            path: 'love-story',
            name: 'Love Story',
            icon: PAID_FEATURE_ICONS.love_story,
          },
        ],
      },
      { path: 'events', name: 'Events', icon: CalendarDays },
      {
        id: 'gallery-media',
        name: 'Gallery & Media',
        icon: ImageIcon,
        items: [
          {
            path: 'gallery',
            name: 'Photo Gallery',
            icon: PAID_FEATURE_ICONS.photo_gallery,
          },
          {
            path: 'video',
            name: 'Video Embed',
            icon: PAID_FEATURE_ICONS.video_embed,
          },
          { path: 'media', name: 'Media Library', icon: FolderOpen },
        ],
      },
      {
        id: 'gifts-faqs',
        name: 'Gifts & FAQs',
        icon: Gift,
        items: [
          {
            path: 'gifts',
            name: 'Cash Fund & Registry',
            icon: PAID_FEATURE_ICONS.cash_fund_registry,
          },
          { path: 'faqs', name: 'FAQs', icon: CircleHelp },
        ],
      },
    ],
  },
  {
    label: 'Guests',
    items: [
      {
        path: 'guests',
        name: 'Guests & RSVP',
        icon: PAID_FEATURE_ICONS.smart_rsvp,
      },
      { path: 'wishes', name: 'Wishes', icon: PAID_FEATURE_ICONS.wishes },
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

type BreadcrumbMeta = { label: string; parentLabel?: string };

const breadcrumbs: Record<string, BreadcrumbMeta> = Object.fromEntries(
  navGroups.flatMap((group) =>
    group.items.flatMap((entry): [string, BreadcrumbMeta][] =>
      'items' in entry
        ? entry.items.map((item) => [
            item.path,
            { label: item.name, parentLabel: entry.name },
          ])
        : [[entry.path, { label: entry.name }]],
    ),
  ),
);

function mapDestination(
  base: string,
  current: string,
  featuresByKey: Map<string, FeatureNavState>,
  { path, name, icon }: NavDestination,
) {
  const featureKey = NAV_PATH_TO_FEATURE_KEY[path];
  const presentation = featureKey
    ? getFeatureNavPresentation(featuresByKey.get(featureKey))
    : undefined;
  return {
    href: path ? base + '/' + path : base,
    label: name,
    icon,
    active: path === current,
    featureStatus: presentation?.status,
    featureTooltip: presentation?.tooltip,
  };
}

function mapEntry(
  base: string,
  current: string,
  featuresByKey: Map<string, FeatureNavState>,
  entry: NavEntry,
): SidebarNavEntry {
  if ('items' in entry) {
    return {
      id: entry.id,
      label: entry.name,
      icon: entry.icon,
      items: entry.items.map((item) =>
        mapDestination(base, current, featuresByKey, item),
      ),
    };
  }
  return mapDestination(base, current, featuresByKey, entry);
}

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

export function Navigation({
  base,
  features = [],
}: {
  base: string;
  features?: FeatureNavState[];
}) {
  const current = useSelectedLayoutSegment() ?? '';
  const featuresByKey = new Map(features.map((f) => [f.feature_key, f]));
  const groups: SidebarNavGroup[] = navGroups.map((group) => ({
    label: group.label,
    items: group.items.map((entry) =>
      mapEntry(base, current, featuresByKey, entry),
    ),
  }));
  return <SidebarNav ariaLabel="Wedding" groups={groups} />;
}

export function Breadcrumb({ base, slug }: { base: string; slug: string }) {
  const current = useSelectedLayoutSegment() ?? '';
  const meta = breadcrumbs[current] ?? { label: current };
  return (
    <ShellBreadcrumb
      rootHref={base}
      rootLabel={slug}
      parentLabel={meta.parentLabel}
      currentLabel={meta.label}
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
          <span className="bg-primary size-2 rounded-full" aria-hidden="true" />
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
