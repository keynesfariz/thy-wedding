'use client';

import Link from 'next/link';
import { useLayoutEffect, useState } from 'react';
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';

const toggleClass =
  'flex h-9 flex-1 items-center justify-center px-3 text-xs font-medium tracking-wider uppercase hover:bg-muted data-pressed:bg-secondary data-pressed:text-secondary-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

export function RenameDesignDialog({
  id,
  name,
  open,
  pending,
  onOpenChange,
  onRename,
}: {
  id: string;
  name: string;
  open: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onRename: (value: string, done: () => void) => void;
}) {
  useLayoutEffect(() => () => onOpenChange(false), [onOpenChange]);
  const inputId = `rename-design-${id}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename Design</DialogTitle>
          <DialogDescription>
            Choose a clear name for this Design.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          action={(form) => {
            onRename(String(form.get('name')), () => onOpenChange(false));
          }}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={inputId}>Design name</FieldLabel>
              <Input
                id={inputId}
                name="name"
                required
                maxLength={100}
                defaultValue={name}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GallerySettingsSheet({
  id,
  weddingId,
  name,
  open,
  isOwner,
  isLivePublished,
  tier,
  exclusiveBillingStatus,
  showcaseInGallery,
  pending,
  onOpenChange,
  onTierChange,
  onShowcaseChange,
}: {
  id: string;
  weddingId: string;
  name: string;
  open: boolean;
  isOwner: boolean;
  isLivePublished: boolean;
  tier: 'open' | 'exclusive';
  exclusiveBillingStatus: string;
  showcaseInGallery: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onTierChange: (tier: 'open' | 'exclusive') => void;
  onShowcaseChange: (showcase: boolean) => void;
}) {
  useLayoutEffect(() => () => onOpenChange(false), [onOpenChange]);
  const locked = !isOwner || pending;
  const showcaseId = `showcase-${id}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Gallery settings</SheetTitle>
          <SheetDescription className="wrap-anywhere">
            Shared Gallery tier, payment, and listing for {name}.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 pb-6">
          {!isOwner && (
            <div className="bg-muted/60 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                Only the Wedding owner can change these settings.
              </span>
              <Badge variant="outline" className="shrink-0">
                Owner only
              </Badge>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Sharing tier</span>
            <ToggleGroup
              className="border-border flex overflow-hidden rounded-xl border"
              aria-label="Design sharing tier"
              value={[tier]}
              deselectable={false}
              disabled={locked}
              onValueChange={([value]) => {
                if (value === 'open' || value === 'exclusive') {
                  onTierChange(value);
                }
              }}>
              <Toggle value="open" disabled={locked} className={toggleClass}>
                Open
              </Toggle>
              <Toggle
                value="exclusive"
                disabled={locked}
                className={toggleClass}>
                Exclusive
              </Toggle>
            </ToggleGroup>
            <p className="text-muted-foreground text-xs">
              {tier === 'open'
                ? 'Free. When published, others can remix this Design in the Shared Gallery.'
                : 'One-time upgrade. Remixing is permanently disabled.'}
            </p>
          </div>

          {tier === 'exclusive' && (
            <>
              <Separator />
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-medium">Exclusive upgrade</span>
                  {exclusiveBillingStatus === 'paid' ? (
                    <p className="text-muted-foreground text-xs">
                      Exclusive upgrade paid. Remixing is permanently disabled.
                    </p>
                  ) : (
                    <p className="text-muted-foreground text-xs">
                      Pay the one-time Exclusive upgrade before publishing.{' '}
                      <Link
                        href={`/dashboard/weddings/${weddingId}/billing`}
                        className="text-foreground underline underline-offset-3">
                        Billing &amp; Features
                      </Link>
                    </p>
                  )}
                </div>

                <div className="flex items-start justify-between gap-3 pt-1">
                  <label
                    htmlFor={showcaseId}
                    className="flex flex-col gap-0.5 text-sm">
                    <span className="font-medium">
                      Showcase in Shared Gallery
                    </span>
                    <span className="text-muted-foreground text-xs">
                      List as non-remixable inspiration when published.
                    </span>
                  </label>
                  <Switch
                    id={showcaseId}
                    checked={showcaseInGallery}
                    disabled={locked}
                    onCheckedChange={(checked) =>
                      onShowcaseChange(Boolean(checked))
                    }
                  />
                </div>
              </div>
            </>
          )}

          {isLivePublished && (
            <>
              <Separator />
              <div className="flex flex-col gap-1 text-xs">
                <span className="text-foreground font-medium">
                  Anonymized preview link
                </span>
                <p className="text-muted-foreground">
                  The preview link shows demo wedding content and is separate
                  from your Wedding URL.
                </p>
              </div>
            </>
          )}
        </div>
        <SheetFooter>
          <SheetClose render={<Button variant="outline" />}>Done</SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export function DeleteDesignDialog({
  id,
  name,
  open,
  pending,
  onOpenChange,
  onDelete,
}: {
  id: string;
  name: string;
  open: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (done: () => void) => void;
}) {
  const [confirmName, setConfirmName] = useState('');
  const inputId = `delete-design-${id}`;
  const matches = confirmName.trim() === name.trim();

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setConfirmName('');
    onOpenChange(nextOpen);
  }

  useLayoutEffect(
    () => () => {
      setConfirmName('');
      onOpenChange(false);
    },
    [onOpenChange],
  );

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">
            Delete {name}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes the Design and all its versions. Type{' '}
            <span className="text-foreground font-medium">{name}</span> to
            confirm.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={inputId}>Design name</FieldLabel>
            <Input
              id={inputId}
              value={confirmName}
              onChange={(event) => setConfirmName(event.target.value)}
              placeholder={name}
              autoComplete="off"
            />
          </Field>
        </FieldGroup>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending || !matches}
            onClick={() => onDelete(() => handleOpenChange(false))}>
            Delete Design
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
