'use client';

import { LockKeyhole } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { Tables } from '@/lib/supabase/database.types';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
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
import {
  CompactReorderArrows,
  CompactReorderHandle,
  CompactReorderItem,
  compactReorderStyles,
} from '@/components/compact-reorder';

export type FeatureRow = Tables<'wedding_features'>;

export const HOME_FEATURE_NAMES: Record<string, string> = {
  opening_cover: 'Opening cover',
  hero: 'Hero',
  couple_intro: 'Couple introduction',
  entourage: 'Entourage',
  countdown: 'Countdown',
  occasions: 'Events',
  love_story: 'Love Story',
  photo_gallery: 'Photo Gallery',
  video_embed: 'Video Embed',
  wishes: 'Wishes',
  footer: 'Footer',
  smart_rsvp: 'RSVP',
  cash_fund_registry: 'Gifts',
  faq: 'FAQ',
};

export const FIXED_TOP_KEYS = ['opening_cover', 'hero'] as const;
export const FIXED_BOTTOM_KEYS = ['footer'] as const;
export const DEDICATED_PAGE_KEYS = [
  'smart_rsvp',
  'cash_fund_registry',
  'faq',
] as const;

const FIXED_AND_PAGE_KEYS = new Set<string>([
  ...FIXED_TOP_KEYS,
  ...FIXED_BOTTOM_KEYS,
  ...DEDICATED_PAGE_KEYS,
]);

export function isMovableFeature(featureKey: string) {
  return !FIXED_AND_PAGE_KEYS.has(featureKey);
}

function featureVisibility(
  item: FeatureRow,
  shown: boolean,
  owner: boolean,
): { status: string; locked: boolean } {
  if (item.billing_status === 'pending_verification') {
    return { status: 'In review', locked: true };
  }
  if (item.is_paid_feature && !owner) {
    return { status: 'Owner only', locked: true };
  }
  if (!shown) {
    return { status: 'Hidden', locked: false };
  }
  if (item.billing_status === 'unpaid') {
    return { status: 'Unpaid draft', locked: false };
  }
  if (item.billing_status === 'paid') {
    return { status: 'Paid', locked: false };
  }
  return { status: 'Visible', locked: false };
}

export type RowSettings = {
  owner: boolean;
  enabledMap: Record<string, boolean>;
  busyMap: Record<string, boolean>;
  helpId: string;
  onToggle: (item: FeatureRow, enabled: boolean) => void;
};

function VisibilitySwitch({
  item,
  name,
  shown,
  locked,
  busy,
  onToggle,
}: {
  item: FeatureRow;
  name: string;
  shown: boolean;
  locked: boolean;
  busy: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const requiresPaidConfirm =
    item.is_paid_feature && item.billing_status === 'paid';

  return (
    <div className="flex w-16 shrink-0 items-center justify-center">
      <Switch
        aria-label={'Show ' + name}
        checked={shown}
        disabled={locked || busy}
        onCheckedChange={(checked, details) => {
          if (!checked && requiresPaidConfirm) {
            details.cancel();
            setConfirmOpen(true);
            return;
          }
          onToggle(checked);
        }}
      />
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hide {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              You’ve paid for this feature. Guests won’t see it until you turn
              it back on.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmOpen(false);
                onToggle(false);
              }}>
              Hide {name}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function FeatureRowLine({
  item,
  settings,
  start,
  moves,
}: {
  item: FeatureRow;
  settings: RowSettings;
  start?: React.ReactNode;
  moves?: React.ReactNode;
}) {
  const name = HOME_FEATURE_NAMES[item.feature_key] ?? item.feature_key;
  const shown = settings.enabledMap[item.feature_key] ?? item.enabled;
  const busy = Boolean(settings.busyMap[item.feature_key]);
  const { status, locked } = featureVisibility(item, shown, settings.owner);

  return (
    <div
      className={cn(
        compactReorderStyles.line,
        'flex min-h-13 items-center px-0.5 py-1 text-sm sm:px-2',
      )}>
      {start}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col px-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3',
          !start && 'pl-3',
        )}>
        <span
          className={cn(
            'font-medium wrap-anywhere',
            !shown && 'text-muted-foreground',
          )}>
          {name}
        </span>
        <span className="text-foreground/65 flex items-center gap-1 text-xs wrap-anywhere">
          {locked && <LockKeyhole aria-hidden className="size-3 shrink-0" />}
          {status}
        </span>
      </div>
      <div className={cn(compactReorderStyles.controls, 'flex items-center')}>
        <VisibilitySwitch
          item={item}
          name={name}
          shown={shown}
          locked={locked}
          busy={busy}
          onToggle={(enabled) => settings.onToggle(item, enabled)}
        />
        {moves}
      </div>
    </div>
  );
}

export function FixedFeatureGroup({
  items,
  settings,
  page = false,
}: {
  items: FeatureRow[];
  settings: RowSettings;
  page?: boolean;
}) {
  return (
    <div className={cn('@container divide-y', !page && 'bg-muted/55')}>
      {items.map((item) => (
        <FeatureRowLine
          key={item.feature_key}
          item={item}
          settings={settings}
          start={
            !page && (
              <span className="text-muted-foreground grid size-10 shrink-0 place-items-center">
                <LockKeyhole className="size-3.5" aria-label="Fixed position" />
              </span>
            )
          }
          moves={!page && <span className="w-18 shrink-0" />}
        />
      ))}
    </div>
  );
}

export function MovableFeatureRow({
  item,
  index,
  total,
  active,
  settings,
}: {
  item: FeatureRow;
  index: number;
  total: number;
  active: boolean;
  settings: RowSettings;
}) {
  const name = HOME_FEATURE_NAMES[item.feature_key] ?? item.feature_key;

  return (
    <CompactReorderItem
      value={item.feature_key}
      data-landing={'Position ' + (index + 1) + ' of ' + total}
      className={cn(compactReorderStyles.row, 'bg-card @container rounded-lg')}>
      <motion.div
        layout={active ? false : 'position'}
        transition={{ duration: 0.16, ease: 'easeOut' }}>
        <FeatureRowLine
          item={item}
          settings={settings}
          start={
            <CompactReorderHandle
              value={item.feature_key}
              name={name}
              describedBy={settings.helpId}
            />
          }
          moves={
            <CompactReorderArrows
              value={item.feature_key}
              name={name}
              index={index}
              total={total}
            />
          }
        />
      </motion.div>
    </CompactReorderItem>
  );
}
