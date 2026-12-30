'use client';

import { ChevronDown, EyeOff, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import {
  useLayoutEffect,
  useState,
  type MouseEventHandler,
  type ReactNode,
} from 'react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useSaasShell } from './saas-shell-state';

type SidebarNavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  muted?: boolean;
  badge?: ReactNode;
  tooltipNote?: string;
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
      <EyeOff
        data-feature-cue="disabled"
        className="size-3.5 shrink-0 opacity-75"
        aria-hidden="true"
      />
    );
  }
  if (status === 'unpaid') {
    return (
      <span
        data-feature-cue="unpaid"
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          active ? 'bg-primary-foreground' : 'bg-destructive',
        )}
        aria-hidden="true"
      />
    );
  }
  return null;
}

function RailFeatureStatusCue({
  status,
  active,
}: {
  status?: SidebarNavLink['featureStatus'];
  active: boolean;
}) {
  if (status === 'disabled') {
    return (
      <span
        data-feature-cue="disabled"
        aria-hidden="true"
        className={cn(
          'absolute right-0.5 bottom-0.5 flex size-3.5 items-center justify-center rounded-full',
          active
            ? 'bg-primary text-primary-foreground'
            : 'bg-background text-muted-foreground',
        )}>
        <EyeOff className="size-2.5" aria-hidden="true" />
      </span>
    );
  }
  if (status === 'unpaid') {
    return (
      <span
        data-feature-cue="unpaid"
        aria-hidden="true"
        className={cn(
          'absolute top-1.5 right-1.5 size-2 rounded-full',
          active ? 'bg-primary-foreground' : 'bg-destructive',
        )}
      />
    );
  }
  return null;
}

function isNavItemMuted(item: SidebarNavLink): boolean {
  return (
    !item.active && (item.muted === true || item.featureStatus === 'disabled')
  );
}

function SidebarNavItemButton({
  item,
  onNavigate,
}: {
  item: SidebarNavLink;
  onNavigate: () => void;
}) {
  const { href, label, icon: Icon, active, badge, featureStatus } = item;
  const button = (
    <Button
      size="sm"
      className={cn(
        'h-8 w-full justify-start gap-2.5 px-2.5 text-sm font-medium',
        active
          ? 'bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
        isNavItemMuted(item) && 'opacity-65',
      )}
      variant={active ? 'default' : 'ghost'}
      render={
        <Link
          href={href}
          aria-current={active ? 'page' : undefined}
          data-feature-state={featureStatus}
          onNavigate={(event) => {
            if (active) event.preventDefault();
            onNavigate();
          }}
        />
      }>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      {badge ?? <FeatureStatusCue status={featureStatus} active={active} />}
    </Button>
  );

  const hasStatusTooltip =
    (featureStatus === 'disabled' || featureStatus === 'unpaid') &&
    Boolean(item.featureTooltip);
  if (!hasStatusTooltip) return button;
  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent side="right">{item.featureTooltip}</TooltipContent>
    </Tooltip>
  );
}

function RailNavItemButton({
  item,
  onNavigate,
}: {
  item: SidebarNavLink;
  onNavigate: () => void;
}) {
  const {
    href,
    label,
    icon: Icon,
    active,
    muted,
    tooltipNote,
    featureStatus,
    featureTooltip,
  } = item;
  const isMuted = (muted || featureStatus === 'disabled') && !active;
  const note = tooltipNote ?? featureTooltip;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant={active ? 'default' : 'ghost'}
            className={cn(
              'relative size-9',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
              isMuted && 'opacity-65',
            )}
            render={
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                data-feature-state={featureStatus}
                onNavigate={(event) => {
                  if (active) event.preventDefault();
                  onNavigate();
                }}
              />
            }
          />
        }>
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <RailFeatureStatusCue status={featureStatus} active={active} />
      </TooltipTrigger>
      <TooltipContent side="right">
        <span>{label}</span>
        {note && <span className="text-background/75"> · {note}</span>}
      </TooltipContent>
    </Tooltip>
  );
}

function RailSubgroupFlyout({
  subgroup,
  onNavigate,
}: {
  subgroup: SidebarNavSubgroup;
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const hasActive = subgroup.items.some((item) => item.active);
  const Icon = subgroup.icon;

  // Close transient flyout when a cached route hides under <Activity>.
  useLayoutEffect(() => () => setOpen(false), []);

  const closeAndNavigate = () => {
    setOpen(false);
    onNavigate();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  size="icon-sm"
                  variant={hasActive ? 'secondary' : 'ghost'}
                  aria-label={subgroup.label}
                  className={cn(
                    'size-9',
                    hasActive
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )}
                />
              }
            />
          }>
          <Icon className="size-4 shrink-0" aria-hidden="true" />
        </TooltipTrigger>
        {!open && (
          <TooltipContent side="right">{subgroup.label}</TooltipContent>
        )}
      </Tooltip>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={8}
        className="w-52">
        <PopoverTitle className="text-muted-foreground px-2 pb-1.5 text-xs font-medium tracking-wider uppercase">
          {subgroup.label}
        </PopoverTitle>
        <div className="flex flex-col gap-0.5">
          {subgroup.items.map((item) => (
            <SidebarNavItemButton
              key={item.href}
              item={item}
              onNavigate={closeAndNavigate}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SidebarNavSubgroupSection({
  subgroup,
  onNavigate,
}: {
  subgroup: SidebarNavSubgroup;
  onNavigate: () => void;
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
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              key={subgroup.id}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="overflow-hidden">
              <div className="mt-0.5 ml-4 flex flex-col gap-0.5 border-l pl-2">
                {subgroup.items.map((item) => (
                  <SidebarNavItemButton
                    key={item.href}
                    item={item}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CollapsibleContent>
    </Collapsible>
  );
}

function RailNavGroups({
  groups,
  onNavigate,
}: {
  groups: SidebarNavGroup[];
  onNavigate: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5 pt-1">
      {groups.map((group, index) => (
        <div
          key={group.label}
          className="flex w-full flex-col items-center gap-1">
          {index > 0 && <Separator className="my-0.5 w-6" />}
          <span className="sr-only">{group.label}</span>
          {group.items.map((entry) =>
            isSubgroup(entry) ? (
              <RailSubgroupFlyout
                key={entry.id}
                subgroup={entry}
                onNavigate={onNavigate}
              />
            ) : (
              <RailNavItemButton
                key={entry.href}
                item={entry}
                onNavigate={onNavigate}
              />
            ),
          )}
        </div>
      ))}
    </div>
  );
}

export function SidebarNav({
  ariaLabel,
  navId,
  groups,
}: {
  ariaLabel: string;
  navId?: string;
  groups: SidebarNavGroup[];
}) {
  const { collapsed, closeMobile } = useSaasShell();

  if (collapsed) {
    return (
      <nav id={navId} aria-label={ariaLabel}>
        <RailNavGroups groups={groups} onNavigate={closeMobile} />
      </nav>
    );
  }

  return (
    <nav id={navId} aria-label={ariaLabel} className="flex flex-col gap-4 pt-2">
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
                onNavigate={closeMobile}
              />
            ) : (
              <SidebarNavItemButton
                key={entry.href}
                item={entry}
                onNavigate={closeMobile}
              />
            ),
          )}
        </div>
      ))}
    </nav>
  );
}

export type BreadcrumbLink = {
  label: string;
  href: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

type BreadcrumbProps = { currentLabel: string } & (
  | { rootHref: string; rootLabel: string; parentLabel?: string }
  | { parents: BreadcrumbLink[] }
);

export function ShellBreadcrumb(props: BreadcrumbProps) {
  const parents: BreadcrumbLink[] =
    'parents' in props
      ? props.parents
      : [{ label: props.rootLabel, href: props.rootHref }];
  const staticParent = 'parentLabel' in props ? props.parentLabel : undefined;

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-sm">
      {parents.map(({ label, href, onClick }) => (
        <span
          key={`${href}:${label}`}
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
      {staticParent && (
        <span className="flex max-w-full min-w-0 items-center gap-1.5">
          <span className="text-muted-foreground truncate">{staticParent}</span>
          <span className="text-muted-foreground/60" aria-hidden="true">
            /
          </span>
        </span>
      )}
      <span
        aria-current="page"
        className="text-foreground truncate font-medium">
        {props.currentLabel}
      </span>
    </nav>
  );
}
