'use client';
import {
  FileInput,
  FileInputDropzone,
  FileInputTrigger,
} from '@ui-sdk/react/file-input';
import { useLayoutEffect, useState } from 'react';
import { Trash2Icon } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { deleteMedia, uploadMedia } from '@/lib/media/client';
import {
  raster,
  maxRaster,
  type LibraryImage,
  type MediaCategory,
} from '@/lib/media/common';
import { MediaPicker } from './media-picker';
import { useStorage } from './media-storage';

export {
  StorageProvider,
  useMediaDraft,
  useSharingImage,
  usePhoto,
  prunePortraits,
} from './media-storage';

type Props = {
  weddingId: string;
  category: MediaCategory;
  label: string;
  multiple?: boolean;
  exclude?: string[];
  onUploaded?: (asset: { id: string; url: string }) => void;
  onPick?: (asset: LibraryImage) => void;
};

export function MediaUpload({
  weddingId,
  category,
  label,
  multiple,
  onUploaded,
  onPick = onUploaded,
  exclude,
}: Props) {
  const { full, images, rememberUpload } = useStorage();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('Drop files here');

  async function upload(files: readonly File[]) {
    setBusy(true);
    try {
      for (const [index, file] of files.entries()) {
        const progress = (percent: number) =>
          setMessage(`Uploading ${index + 1} of ${files.length} · ${percent}%`);
        progress(0);
        const asset = await uploadMedia(weddingId, category, file, progress);
        if (category !== 'ai_reference') {
          rememberUpload({
            id: asset.id,
            url: asset.url,
            label: file.name || category.replaceAll('_', ' '),
            category,
            mime_type: file.type || 'image/webp',
            uses: [],
          });
        }
        onUploaded?.(asset);
        window.dispatchEvent(new Event('media-change'));
        if (!asset.remaining_bytes) {
          setMessage('Storage full');
          return;
        }
      }
      setMessage('Upload complete');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      <FileInput
        value={[]}
        disabled={busy || full}
        accept={
          category === 'logo'
            ? ['image/svg+xml', 'image/webp', 'image/png']
            : [...raster]
        }
        multiple={multiple}
        maxSize={maxRaster}
        onValueChange={upload}
        onReject={() =>
          setMessage('Check image format and size (5 MB maximum).')
        }>
        <FileInputDropzone className="flex flex-wrap items-center gap-3 border border-dashed p-4">
          <FileInputTrigger
            render={
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-10 max-w-full whitespace-normal"
              />
            }>
            {label}
          </FileInputTrigger>
          <span role="status" className="text-muted-foreground text-sm">
            {full ? 'Storage full' : message}
          </span>
        </FileInputDropzone>
      </FileInput>
      {onPick && category !== 'ai_reference' && (
        <MediaPicker
          weddingId={weddingId}
          choose={onPick}
          disabled={busy}
          images={images}
          label={label}
          category={category}
          exclude={exclude}
        />
      )}
    </div>
  );
}

export function DeleteMedia({
  weddingId,
  id,
  label,
  uses = [],
  onDeleted,
}: {
  weddingId: string;
  id: string;
  label: string;
  uses?: LibraryImage['uses'];
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);

  const warning = uses.length
    ? ' This will also remove it from ' +
      uses.map((use) => use.label).join(', ') +
      '.'
    : '';

  async function confirmDelete() {
    setBusy(true);
    setError('');
    try {
      await deleteMedia(
        weddingId,
        id,
        uses.map((use) => use.id),
      );
      setOpen(false);
      onDeleted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deletion failed');
      setBusy(false);
      window.dispatchEvent(new Event('media-change'));
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger
          render={
            <Button
              disabled={busy}
              variant="destructive"
              size="sm"
              type="button"
              aria-label={'Delete ' + label + ' permanently'}
              className="h-auto min-h-9 max-w-full whitespace-normal"
            />
          }>
          <Trash2Icon data-icon="inline-start" />
          Delete permanently
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {label} permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the file from your Wedding Media Library and reclaims
              its storage quota. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {uses.length > 0 ? (
            <div className="bg-destructive/10 text-destructive rounded-lg p-3 text-sm">
              <p className="font-medium">
                It will be removed from {uses.length}{' '}
                {uses.length === 1 ? 'placement' : 'placements'}:
              </p>
              <ul className="mt-1 list-inside list-disc">
                {uses.map((use) => (
                  <li key={use.id}>{use.label}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              This file is not currently used in any section.
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              data-agent-confirm={
                'Permanently deletes ' + label + '.' + warning
              }
              onClick={confirmDelete}>
              {busy ? 'Deleting…' : 'Delete permanently'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {error && (
        <span role="alert" className="text-destructive text-xs">
          {error}
        </span>
      )}
    </div>
  );
}
