'use client';

import {
  ChevronDown,
  EyeOff,
  MenuIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

type SidebarNavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  featureStatus?: 'disabled' | 'unpaid' | 'normal';
  featureTooltip?: string;
};

type SidebarNavSubgroup = {
  id: string;
  label: string;
  icon: LucideIcon;
  items: SidebarNavLink[];
};

export type SidebarNavEntry = SidebarNavLink | SidebarNavSubgroup;

export type SidebarNavGroup = {
  label: string;
  items: SidebarNavEntry[];
};

function isSubgroup(entry: SidebarNavEntry): entry is SidebarNavSubgroup {
  return 'items' in entry;
}

function FeatureStatusCue({
  status,
  active,
}: {
  status?: SidebarNavLink['featureStatus'];
  active: boolean;
}) {
  if (status === 'disabled') {
    return (
      <EyeOff className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
    );
  }
  if (status === 'unpaid') {
    return (
      <span
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          active ? 'bg-primary-foreground' : 'bg-primary/80',
        )}
        aria-hidden="true"
      />
    );
  }
  return null;
}

function SidebarNavItemButton({
  item,
  onClose,
}: {
  item: SidebarNavLink;
  onClose: () => void;
}) {
  const {
    href,
    label,
    icon: Icon,
    active,
    featureStatus,
    featureTooltip,
  } = item;
  const muted = featureStatus === 'disabled' && !active;
  const button = (
    <Button
      size="sm"
      className={cn(
        'h-8 w-full justify-start gap-2.5 px-2.5 text-sm font-medium',
        active
          ? 'bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
        muted && 'opacity-60',
      )}
      variant={active ? 'default' : 'ghost'}
      render={
        <Link
          href={href}
          aria-current={active ? 'page' : undefined}
          data-feature-state={featureStatus}
          onNavigate={(event) => {
            if (active) event.preventDefault();
            onClose();
          }}
        />
      }>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="flex-1 truncate text-left">{label}</span>
      <FeatureStatusCue status={featureStatus} active={active} />
    </Button>
  );

  if (featureStatus === 'unpaid' && featureTooltip) {
    return (
      <Tooltip>
        <TooltipTrigger render={button} />
        <TooltipContent side="right">{featureTooltip}</TooltipContent>
      </Tooltip>
    );
  }
  return button;
}

function SidebarNavSubgroupSection({
  subgroup,
  onClose,
}: {
  subgroup: SidebarNavSubgroup;
  onClose: () => void;
}) {
  const hasActive = subgroup.items.some((item) => item.active);
  const [expanded, setExpanded] = useState(hasActive);
  const [wasActive, setWasActive] = useState(hasActive);
  if (hasActive !== wasActive) {
    setWasActive(hasActive);
    if (hasActive) setExpanded(true);
  }
  const Icon = subgroup.icon;

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <CollapsibleTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              'h-8 w-full justify-between gap-2 px-2.5 text-sm font-medium',
              hasActive
                ? 'text-foreground hover:bg-muted/60'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
            )}
          />
        }>
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{subgroup.label}</span>
        </span>
        <ChevronDown
          className={cn(
            'size-3.5 shrink-0 transition-transform motion-reduce:transition-none',
            expanded && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-0.5 ml-4 flex flex-col gap-0.5 border-l pl-2">
          {subgroup.items.map((item) => (
            <SidebarNavItemButton
              key={item.href}
              item={item}
              onClose={onClose}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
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
        className={cn(
          'hidden flex-col gap-4 pt-2 md:flex',
          open && 'flex pt-3',
        )}>
        {groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            <p className="text-muted-foreground px-2.5 pb-1 text-xs font-medium tracking-wider uppercase">
              {group.label}
            </p>
            {group.items.map((entry) =>
              isSubgroup(entry) ? (
                <SidebarNavSubgroupSection
                  key={entry.id}
                  subgroup={entry}
                  onClose={close}
                />
              ) : (
                <SidebarNavItemButton
                  key={entry.href}
                  item={entry}
                  onClose={close}
                />
              ),
            )}
          </div>
        ))}
        {mobileFooter && (
          <div className="border-t pt-2 md:hidden">{mobileFooter(close)}</div>
        )}
      </nav>
    </>
  );
}

export function ShellBreadcrumb({
  rootHref,
  rootLabel,
  parentLabel,
  currentLabel,
}: {
  rootHref: string;
  rootLabel: string;
  parentLabel?: string;
  currentLabel: string;
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
      <Link
        className="text-muted-foreground hover:text-foreground truncate transition-colors"
        href={rootHref}>
        {rootLabel}
      </Link>
      {parentLabel && (
        <>
          <span className="text-muted-foreground/60" aria-hidden="true">
            /
          </span>
          <span className="text-muted-foreground truncate">{parentLabel}</span>
        </>
      )}
      <span className="text-muted-foreground/60" aria-hidden="true">
        /
      </span>
      <span className="text-foreground shrink-0 font-medium">
        {currentLabel}
      </span>
    </nav>
  );
}
