'use client';

import {
  useId,
  useRef,
  useCallback,
  useLayoutEffect,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Clock,
  EyeOff,
  MoreHorizontal,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import { cn } from 'cn';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { PageHeader } from '@/components/saas-page-header';
import { saveContent } from '@/lib/content/actions';
import {
  FEATURE_NAMES,
  getFeatureBannerState,
  type FeatureBannerState,
} from '@/lib/content/feature-meta';
import type { Tables } from '@/lib/supabase/database.types';
import {
  DisplaySettingsDrawer,
  FeatureLockBadges,
  type DrawerVisibilityControl,
  type ExtraSettings,
} from './feature-display-settings';
import type { Media } from './fields';

type FeatureRow = Pick<
  Tables<'wedding_features'>,
  'feature_key' | 'is_paid_feature' | 'enabled' | 'billing_status'
>;

type FeatureSecondaryAction = {
  id?: string;
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  disabled?: boolean;
};

type FeatureVisibilityResult = {
  ok: boolean;
  enabled: boolean;
  error?: string;
};

type FeatureVisibilityState = DrawerVisibilityControl & {
  switchLabel: string;
  pending: boolean;
  confirmDisable: boolean;
  setConfirmDisable: (open: boolean) => void;
  confirmDisableAction: () => void;
};

function useFeatureVisibility(
  weddingId: string,
  item: FeatureRow,
  owner: boolean,
  label?: string,
  callbacks?: {
    onEnabledChange?: (enabled: boolean) => void;
    onResult?: (result: FeatureVisibilityResult) => void;
  },
): FeatureVisibilityState {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [enabled, setEnabled] = useState(item.enabled);
  const [syncedEnabled, setSyncedEnabled] = useState(item.enabled);
  const [error, setError] = useState<string | null>(null);
  const [confirmDisable, setConfirmDisable] = useState(false);

  if (item.enabled !== syncedEnabled) {
    setSyncedEnabled(item.enabled);
    setEnabled(item.enabled);
  }

  useLayoutEffect(() => () => setConfirmDisable(false), []);

  const name = FEATURE_NAMES[item.feature_key] ?? item.feature_key;
  const switchLabel = label ?? `Show ${name}`;
  const lockedByOwner = item.is_paid_feature && !owner;
  const lockedByPending = item.billing_status === 'pending_verification';
  const disabled = lockedByOwner || lockedByPending || pending;

  function rollback(previous: boolean, message: string) {
    setEnabled(previous);
    callbacks?.onEnabledChange?.(previous);
    setError(message);
    callbacks?.onResult?.({ ok: false, enabled: previous, error: message });
  }

  function commitToggle(nextEnabled: boolean) {
    const previous = enabled;
    setError(null);
    setEnabled(nextEnabled);
    callbacks?.onEnabledChange?.(nextEnabled);
    setConfirmDisable(false);

    startTransition(async () => {
      try {
        const err = await saveContent(weddingId, {
          feature: item.feature_key,
          enabled: nextEnabled,
        });
        if (err) {
          rollback(previous, err);
          return;
        }
        callbacks?.onResult?.({ ok: true, enabled: nextEnabled });
        router.refresh();
      } catch {
        rollback(previous, 'Unable to update visibility. Please try again.');
      }
    });
  }

  function handleCheckedChange(nextChecked: boolean) {
    if (disabled) return;
    if (!nextChecked && item.billing_status === 'paid' && enabled) {
      setConfirmDisable(true);
      return;
    }
    commitToggle(nextChecked);
  }

  return {
    name,
    switchLabel,
    enabled,
    pending,
    error,
    lockedByOwner,
    lockedByPending,
    disabled,
    confirmDisable,
    setConfirmDisable,
    handleCheckedChange,
    confirmDisableAction: () => commitToggle(false),
  };
}

export function ConfirmDisablePaidDialog({
  open,
  onOpenChange,
  name,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  pending: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disable {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Disabling this paid feature hides it from your live invitation
            without issuing a refund. Its Paid status is preserved, so you can
            re-enable it later without paying again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={onConfirm}>
            Disable Feature (No Refund)
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function FeatureVisibilitySwitch({
  weddingId,
  item,
  owner,
  label,
  hideLabel = false,
  onEnabledChange,
  onResult,
}: {
  weddingId: string;
  item: FeatureRow;
  owner: boolean;
  label?: string;
  hideLabel?: boolean;
  onEnabledChange?: (enabled: boolean) => void;
  onResult?: (result: FeatureVisibilityResult) => void;
}) {
  const id = useId();
  const visibility = useFeatureVisibility(weddingId, item, owner, label, {
    onEnabledChange,
    onResult,
  });

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <FeatureLockBadges
          lockedByOwner={visibility.lockedByOwner}
          lockedByPending={visibility.lockedByPending}
        />
        <div className="flex items-center gap-2">
          <Switch
            id={id}
            checked={visibility.enabled}
            disabled={visibility.disabled}
            onCheckedChange={visibility.handleCheckedChange}
          />
          <label
            htmlFor={id}
            className={cn(
              'text-sm leading-none font-medium select-none',
              hideLabel && 'sr-only',
            )}>
            {visibility.switchLabel}
          </label>
        </div>
      </div>
      {visibility.error && (
        <span role="alert" className="text-destructive text-xs">
          {visibility.error}
        </span>
      )}
      <ConfirmDisablePaidDialog
        open={visibility.confirmDisable}
        onOpenChange={visibility.setConfirmDisable}
        name={visibility.name}
        pending={visibility.pending}
        onConfirm={visibility.confirmDisableAction}
      />
    </div>
  );
}

const BANNER_PRESENTATION: Record<
  FeatureBannerState['kind'],
  {
    tone: 'muted' | 'warning';
    icon: LucideIcon;
    surface: string;
    description: string;
  }
> = {
  disabled: {
    tone: 'muted',
    icon: EyeOff,
    surface: 'border-dashed border-border bg-muted/40 text-muted-foreground',
    description: 'text-muted-foreground',
  },
  unpaid: {
    tone: 'warning',
    icon: AlertTriangle,
    surface: 'border-warning/40 bg-warning/10 text-warning-foreground',
    description: 'text-warning-foreground/80',
  },
  pending_verification: {
    tone: 'warning',
    icon: Clock,
    surface: 'border-warning/40 bg-warning/10 text-warning-foreground',
    description: 'text-warning-foreground/80',
  },
};

function FeatureStatusBanner({
  banner,
  billingHref,
}: {
  banner: FeatureBannerState;
  billingHref: string;
}) {
  const style = BANNER_PRESENTATION[banner.kind];
  const Icon = style.icon;
  return (
    <Alert
      role="status"
      data-feature-banner={banner.kind}
      data-banner-tone={style.tone}
      className={cn(
        'flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between',
        style.surface,
      )}>
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon
          data-banner-icon={banner.kind}
          className="mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <AlertTitle className="text-sm">{banner.title}</AlertTitle>
          <AlertDescription className={cn('text-xs', style.description)}>
            {banner.description}
          </AlertDescription>
        </div>
      </div>
      {banner.showBillingLink && (
        <Button
          size="sm"
          variant="outline"
          className="bg-background text-foreground shrink-0"
          render={<Link href={billingHref} />}>
          Billing &amp; Features
        </Button>
      )}
    </Alert>
  );
}

function getHeaderSwitchTooltip(visibility: FeatureVisibilityState): string {
  if (visibility.lockedByPending) {
    return 'Pending verification — visibility is locked';
  }
  if (visibility.lockedByOwner) {
    return 'Owner only — only the wedding owner can change visibility';
  }
  if (visibility.enabled) {
    return 'Shown on invitation — click to hide';
  }
  return 'Hidden on invitation — click to show';
}

function SecondaryActionsControl({
  actions,
}: {
  actions?: readonly FeatureSecondaryAction[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  useLayoutEffect(() => () => setMenuOpen(false), []);

  if (!actions || actions.length === 0) return null;

  if (actions.length === 1) {
    const action = actions[0]!;
    const Icon = action.icon;
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              id={action.id}
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={action.disabled}
              aria-label={action.label}
              onClick={action.onSelect}
            />
          }>
          <Icon aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>{action.label}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="More actions"
                />
              }
            />
          }>
          <MoreHorizontal aria-hidden="true" />
        </TooltipTrigger>
        {!menuOpen && <TooltipContent>More actions</TooltipContent>}
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <DropdownMenuItem
                key={action.label}
                disabled={action.disabled}
                onSelect={action.onSelect}>
                <Icon aria-hidden="true" />
                {action.label}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function HeaderVisibilityControl({
  visibility,
}: {
  visibility: FeatureVisibilityState;
}) {
  return (
    <div className="flex items-center gap-2">
      <FeatureLockBadges
        lockedByOwner={visibility.lockedByOwner}
        lockedByPending={visibility.lockedByPending}
      />
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              aria-label={visibility.switchLabel}
              className="inline-flex items-center pl-0.5"
            />
          }>
          <Switch
            checked={visibility.enabled}
            disabled={visibility.disabled}
            aria-label={visibility.switchLabel}
            onCheckedChange={visibility.handleCheckedChange}
          />
        </TooltipTrigger>
        <TooltipContent>{getHeaderSwitchTooltip(visibility)}</TooltipContent>
      </Tooltip>
    </div>
  );
}

type FeatureHeaderProps = {
  drawerTitle?: string;
  extraSettings?: ExtraSettings;
  weddingId: string;
  title: string;
  description?: string;
  badge?: ReactNode;
  primaryAction?: ReactNode;
  secondaryActions?: readonly FeatureSecondaryAction[];
  feature: Tables<'wedding_features'> | null;
  media?: Media;
  owner: boolean;
  switchLabel?: string;
};

function FeatureHeaderWithFeature({
  drawerTitle,
  extraSettings,
  weddingId,
  title,
  description,
  badge,
  primaryAction,
  secondaryActions,
  feature,
  media,
  owner,
  switchLabel,
}: Omit<FeatureHeaderProps, 'feature'> & {
  feature: Tables<'wedding_features'>;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const scrollY = useRef<number | null>(null);
  const changeDrawer = useCallback((open: boolean) => {
    setDrawerOpen(open);
    if (open) {
      scrollY.current = window.scrollY;
      return;
    }
    const previous = scrollY.current;
    scrollY.current = null;
    queueMicrotask(() => {
      if (!trigger.current || previous === null) return;
      trigger.current.focus({ preventScroll: true });
      if (window.scrollY !== previous) window.scrollTo(0, previous);
    });
  }, []);
  const visibility = useFeatureVisibility(
    weddingId,
    feature,
    owner,
    switchLabel,
  );

  const banner = getFeatureBannerState(
    { ...feature, enabled: visibility.enabled },
    owner,
  );
  const billingHref = `/dashboard/weddings/${weddingId}/billing`;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <PageHeader
        title={title}
        description={description}
        badge={badge}
        actions={
          <>
            {primaryAction}
            <SecondaryActionsControl actions={secondaryActions} />
            {media && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Display & page settings"
                      ref={trigger}
                      onClick={() => changeDrawer(true)}
                    />
                  }>
                  <SlidersHorizontal aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent>Display &amp; page settings</TooltipContent>
              </Tooltip>
            )}
            <HeaderVisibilityControl visibility={visibility} />
          </>
        }
      />
      {visibility.error && !drawerOpen && (
        <span role="alert" className="text-destructive text-xs">
          {visibility.error}
        </span>
      )}
      {banner && (
        <FeatureStatusBanner banner={banner} billingHref={billingHref} />
      )}
      {media && (
        <DisplaySettingsDrawer
          title={drawerTitle}
          open={drawerOpen}
          onOpenChange={changeDrawer}
          extraSettings={extraSettings}
          item={feature}
          media={media}
          visibility={visibility}
        />
      )}
      <ConfirmDisablePaidDialog
        open={visibility.confirmDisable}
        onOpenChange={visibility.setConfirmDisable}
        name={visibility.name}
        pending={visibility.pending}
        onConfirm={visibility.confirmDisableAction}
      />
    </div>
  );
}

export function FeatureHeader(props: FeatureHeaderProps) {
  if (props.feature) {
    return <FeatureHeaderWithFeature {...props} feature={props.feature} />;
  }
  const hasActions = Boolean(
    props.primaryAction || props.secondaryActions?.length,
  );
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <PageHeader
        title={props.title}
        description={props.description}
        badge={props.badge}
        actions={
          hasActions ? (
            <>
              {props.primaryAction}
              <SecondaryActionsControl actions={props.secondaryActions} />
            </>
          ) : undefined
        }
      />
    </div>
  );
}
