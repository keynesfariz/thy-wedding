'use client';

import {
  useId,
  useLayoutEffect,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from 'react';
import { cn } from 'cn';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogTrigger,
  DialogTitle,
  DialogHeader,
  DialogContent,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { usePhoto } from '@/components/media-upload';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldGroup, FieldSet } from '@/components/ui/field';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { saveContent } from '@/lib/content/actions';
import {
  FEATURE_NAMES,
  FEATURE_PAGE_NAMES,
  hasSubpageBanner,
} from '@/lib/content/feature-meta';
import type { Tables } from '@/lib/supabase/database.types';
import { Photo, TextField, Toggle, type Media } from './fields';

type Feature = Tables<'wedding_features'>;

export type DrawerVisibilityControl = {
  name: string;
  enabled: boolean;
  disabled: boolean;
  lockedByOwner: boolean;
  lockedByPending: boolean;
  error: string | null;
  handleCheckedChange: (nextChecked: boolean) => void;
};

function getDisplayDescription(page: string | undefined, subpage: boolean) {
  if (subpage) {
    return 'Customize visibility, display title, subtitle, navigation label, and subpage banner.';
  }
  if (page) {
    return 'Customize visibility, display title, subtitle, and navigation label.';
  }
  return 'Customize visibility, display title, and subtitle shown on your invitation.';
}

function getVisibilityHelpText(
  name: string,
  hasSubpage: boolean,
  lockedByOwner: boolean,
  lockedByPending: boolean,
): string {
  if (lockedByPending) {
    return 'Visibility is locked while payment is pending verification.';
  }
  if (lockedByOwner) {
    return 'Only the wedding owner can change visibility for paid features.';
  }
  if (hasSubpage) {
    return `When off, guests cannot see ${name} or its navigation link on your invitation.`;
  }
  return `When off, ${name} is hidden from your live wedding invitation.`;
}

function useFeatureDisplayDraft(item: Feature, media: Media) {
  const feature = item.feature_key;
  const name = FEATURE_NAMES[feature] ?? feature;
  const page = FEATURE_PAGE_NAMES[feature];
  const subpage = hasSubpageBanner(feature);

  const [title, setTitle] = useState(item.display_title);
  const [subtitle, setSubtitle] = useState(item.subtitle);
  const [nav, setNav] = useState(item.nav_label);
  const [banner, setBanner] = usePhoto(item.banner_media_id);
  const [show, setShow] = useState(item.show_banner);

  function save() {
    const fields = {
      feature,
      display_title: title,
      subtitle,
      ...(page ? { nav_label: nav } : {}),
      ...(subpage ? { show_banner: show, banner_media_id: banner } : {}),
    };
    return saveContent(media.weddingId, fields);
  }

  return {
    name,
    page,
    subpage,
    title,
    setTitle,
    subtitle,
    setSubtitle,
    nav,
    setNav,
    banner,
    setBanner,
    show,
    setShow,
    save,
    saveChanges() {
      if (
        title === item.display_title &&
        subtitle === item.subtitle &&
        nav === item.nav_label &&
        banner === item.banner_media_id &&
        show === item.show_banner
      )
        return null;
      return save();
    },
  };
}

function FeatureDisplayFields({
  compact = false,
  draft,
  media,
}: {
  compact?: boolean;
  draft: ReturnType<typeof useFeatureDisplayDraft>;
  media: Media;
}) {
  return (
    <FieldGroup className="gap-4">
      <TextField
        label={compact ? 'Display title' : `${draft.name} display title`}
        value={draft.title}
        onChange={draft.setTitle}
        maxLength={120}
      />
      <TextField
        label={compact ? 'Subtitle' : `${draft.name} subtitle`}
        value={draft.subtitle}
        onChange={draft.setSubtitle}
        maxLength={280}
      />
      {draft.page && (
        <TextField
          label={`${draft.page} navigation label`}
          value={draft.nav}
          onChange={draft.setNav}
          maxLength={40}
        />
      )}
      {draft.subpage && (
        <>
          <Toggle
            label={`Show ${draft.page} banner`}
            checked={draft.show}
            onChange={draft.setShow}
          />
          <Photo
            media={media}
            category="page_banner"
            label={`${draft.page} banner`}
            id={draft.banner}
            onChange={draft.setBanner}
          />
        </>
      )}
    </FieldGroup>
  );
}

export function FeatureLockBadges({
  lockedByOwner,
  lockedByPending,
}: {
  lockedByOwner: boolean;
  lockedByPending: boolean;
}) {
  return (
    <>
      {lockedByOwner && <Badge variant="outline">Owner only</Badge>}
      {lockedByPending && (
        <Badge variant="secondary">Pending verification</Badge>
      )}
    </>
  );
}

function DrawerVisibilitySection({
  unbordered,
  visibility,
  hasSubpage,
}: {
  visibility: DrawerVisibilityControl;
  unbordered: boolean;
  hasSubpage: boolean;
}) {
  const switchId = useId();
  const helpText = getVisibilityHelpText(
    visibility.name,
    hasSubpage,
    visibility.lockedByOwner,
    visibility.lockedByPending,
  );
  const showLockBadges = visibility.lockedByOwner || visibility.lockedByPending;

  return (
    <div
      className={cn(
        'flex flex-col gap-2',
        !unbordered && 'bg-muted/35 rounded-xl border p-4',
      )}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <label
            htmlFor={switchId}
            className="text-sm leading-none font-medium select-none">
            Show on invitation
          </label>
          <p className="text-muted-foreground text-xs">{helpText}</p>
        </div>
        <Switch
          id={switchId}
          checked={visibility.enabled}
          disabled={visibility.disabled}
          onCheckedChange={visibility.handleCheckedChange}
        />
      </div>
      {showLockBadges && (
        <div className="flex flex-wrap items-center gap-2">
          <FeatureLockBadges
            lockedByOwner={visibility.lockedByOwner}
            lockedByPending={visibility.lockedByPending}
          />
        </div>
      )}
      {visibility.error && (
        <span role="alert" className="text-destructive text-xs">
          {visibility.error}
        </span>
      )}
    </div>
  );
}

export function FeatureCopyDialog({
  item,
  media,
}: {
  item: Feature;
  media: Media;
}) {
  const [open, setOpen] = useState(false);
  const name = FEATURE_NAMES[item.feature_key];
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  useLayoutEffect(() => () => setOpen(false), []);
  function submit(save: () => Promise<string | null>) {
    startTransition(async () => {
      setError('');
      try {
        const message = await save();
        if (message) return setError(message);
        router.refresh();
        setOpen(false);
      } catch {
        setError('Something went wrong. Refresh to check your changes.');
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setError('');
        setOpen(next);
      }}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Edit ${name}`}
          />
        }>
        Edit
      </DialogTrigger>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>Edit {name}</DialogTitle>
        </DialogHeader>
        {open && (
          <CopyForm
            item={item}
            media={media}
            pending={pending}
            error={error}
            submit={submit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CopyForm({
  item,
  media,
  pending,
  error,
  submit,
}: {
  item: Feature;
  media: Media;
  pending: boolean;
  error: string;
  submit: (save: () => Promise<string | null>) => void;
}) {
  const draft = useFeatureDisplayDraft(item, media);
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        submit(draft.save);
      }}>
      <FeatureDisplayFields compact draft={draft} media={media} />
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <DialogClose
          render={
            <Button type="button" variant="outline" disabled={pending} />
          }>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export type ExtraSettings = {
  fields: ReactNode;
  save: (form: FormData) => Promise<string | null>;
};

function DisplaySettingsDrawerForm({
  extraSettings,
  pending,
  startTransition,
  item,
  media,
  visibility,
  onClose,
}: {
  item: Feature;
  media: Media;
  visibility: DrawerVisibilityControl;
  extraSettings?: ExtraSettings;
  pending: boolean;
  startTransition: ReturnType<typeof useTransition>[1];
  onClose: () => void;
}) {
  const draft = useFeatureDisplayDraft(item, media);
  const [message, setMessage] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      setMessage('');
      try {
        if (!extraSettings) {
          setMessage((await draft.save()) ?? `${draft.name} saved`);
          return;
        }
        const displayError = await draft.saveChanges();
        const error = displayError || (await extraSettings.save(form));
        if (error) setMessage(error);
        else onClose();
      } catch {
        setMessage('Something went wrong. Refresh to check your changes.');
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <FieldSet
        disabled={pending}
        className="flex min-w-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
        {extraSettings?.fields}
        <DrawerVisibilitySection
          unbordered={item.feature_key === 'cash_fund_registry'}
          visibility={visibility}
          hasSubpage={draft.subpage}
        />
        <FeatureDisplayFields draft={draft} media={media} />
      </FieldSet>
      {message && (
        <p
          role="status"
          className="text-muted-foreground border-t px-6 py-2 text-xs">
          {message}
        </p>
      )}
      <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending
            ? 'Saving…'
            : extraSettings
              ? message
                ? 'Retry save'
                : 'Save settings'
              : `Save ${draft.name}`}
        </Button>
      </SheetFooter>
    </form>
  );
}

export function DisplaySettingsDrawer({
  title = 'Display & page settings',
  extraSettings,
  open,
  onOpenChange,
  item,
  media,
  visibility,
}: {
  title?: string;
  extraSettings?: ExtraSettings;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: Feature;
  media: Media;
  visibility: DrawerVisibilityControl;
}) {
  const [pending, startTransition] = useTransition();
  const [wasOpen, setWasOpen] = useState(open);
  const [session, setSession] = useState(0);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession((count) => count + 1);
  }

  useLayoutEffect(() => () => onOpenChange(false), [onOpenChange]);

  const page = FEATURE_PAGE_NAMES[item.feature_key];
  const subpage = hasSubpageBanner(item.feature_key);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}>
      <SheetContent
        side="right"
        className="p-0 data-[side=right]:w-full motion-reduce:transition-none data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b px-6 py-4 pr-14">
          <SheetTitle>
            {extraSettings ? `${visibility.name} settings` : title}
          </SheetTitle>
          <SheetDescription>
            {getDisplayDescription(page, subpage)}
          </SheetDescription>
        </SheetHeader>
        <DisplaySettingsDrawerForm
          key={session}
          extraSettings={extraSettings}
          pending={pending}
          startTransition={startTransition}
          item={item}
          media={media}
          visibility={visibility}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
