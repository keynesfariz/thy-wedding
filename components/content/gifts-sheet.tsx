'use client';

import { useEffect, useRef } from 'react';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

function GiftEditorFormBody({
  saving,
  error,
  hasStaleConflict,
  canLoadLatest,
  alertRef,
  onRequestClose,
  onSave,
  onLoadLatest,
  children,
}: {
  saving: boolean;
  error: string;
  hasStaleConflict: boolean;
  canLoadLatest: boolean;
  alertRef: React.RefObject<HTMLDivElement | null>;
  onRequestClose: () => void;
  onSave: () => void;
  onLoadLatest: () => void;
  children: React.ReactNode;
}) {
  const saveLabel = saving
    ? 'Saving…'
    : hasStaleConflict
      ? 'Overwrite with my changes'
      : 'Save changes';

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
        {error && (
          <Alert
            ref={alertRef}
            tabIndex={-1}
            variant="destructive"
            className="focus-visible:ring-ring outline-none focus-visible:ring-2">
            <AlertCircle />
            <AlertDescription className="flex flex-col gap-2">
              <span>{error}</span>
              {hasStaleConflict && canLoadLatest && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  disabled={saving}
                  onClick={onLoadLatest}>
                  Load latest
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}
        {children}
      </div>
      <SheetFooter className="shrink-0 flex-row justify-end gap-2 border-t px-6 py-4">
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={onRequestClose}>
          Cancel
        </Button>
        <Button type="button" disabled={saving} onClick={onSave}>
          {saveLabel}
        </Button>
      </SheetFooter>
    </>
  );
}

export function GiftEditorSheet({
  open,
  title,
  description,
  pickerView = false,
  onBackFromPicker,
  pickerContent,
  saving,
  error,
  hasStaleConflict,
  canLoadLatest,
  alertRef,
  onRequestClose,
  onSave,
  onLoadLatest,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  pickerView?: boolean;
  onBackFromPicker?: () => void;
  pickerContent?: React.ReactNode;
  saving: boolean;
  error: string;
  hasStaleConflict: boolean;
  canLoadLatest: boolean;
  alertRef: React.RefObject<HTMLDivElement | null>;
  onRequestClose: () => void;
  onSave: () => void;
  onLoadLatest: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (error) alertRef.current?.focus();
  }, [error, alertRef]);

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !saving) onRequestClose();
      }}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="inset-0 h-dvh w-full max-w-none border-l-0 p-0 sm:inset-y-0 sm:right-0 sm:left-auto sm:w-full sm:max-w-lg sm:border-l">
        <SheetHeader className="shrink-0 border-b px-6 py-4">
          {pickerView && onBackFromPicker && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-2 w-fit"
              onClick={onBackFromPicker}>
              <ArrowLeft data-icon="inline-start" />
              Back
            </Button>
          )}
          <SheetTitle>{pickerView ? 'Select gift photo' : title}</SheetTitle>
          <SheetDescription>
            {pickerView
              ? 'Choose a saved image or upload a new one. Your draft stays intact.'
              : description}
          </SheetDescription>
        </SheetHeader>
        {pickerView ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
            {pickerContent}
          </div>
        ) : (
          <GiftEditorFormBody
            saving={saving}
            error={error}
            hasStaleConflict={hasStaleConflict}
            canLoadLatest={canLoadLatest}
            alertRef={alertRef}
            onRequestClose={onRequestClose}
            onSave={onSave}
            onLoadLatest={onLoadLatest}>
            {children}
          </GiftEditorFormBody>
        )}
      </SheetContent>
    </Sheet>
  );
}

export function DiscardConfirmDialog({
  open,
  onKeepEditing,
  onDiscard,
}: {
  open: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onKeepEditing();
      }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
          <AlertDialogDescription>
            Your edits to this item have not been saved yet.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onKeepEditing}>
            Keep editing
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>
            Discard changes
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function RemoveConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const alertRef = useRef<HTMLDivElement | null>(null);
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !busy) onCancel();
      }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <Alert ref={alertRef} tabIndex={-1} variant="destructive">
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} onClick={onCancel}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={busy}
            onClick={onConfirm}>
            {busy ? 'Removing…' : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
