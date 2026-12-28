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
import { deleteMedia, uploadMedia, type MediaScope } from '@/lib/media/client';
import {
  raster,
  maxRaster,
  type LibraryImage,
  type MediaCategory,
} from '@/lib/media/common';
import { MediaPicker } from './media-picker';
import { toLibraryImage, useStorage } from './media-storage';

export {
  StorageProvider,
  useMediaDraft,
  useSharingImage,
  usePhoto,
  prunePortraits,
} from './media-storage';

export function mediaScope(props: MediaScope): MediaScope {
  return 'studioDesignId' in props
    ? { studioDesignId: props.studioDesignId }
    : { weddingId: props.weddingId };
}

export type MediaControl = MediaScope & {
  locale?: string;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
};

type Props = MediaControl & {
  category: MediaCategory;
  label: string;
  multiple?: boolean;
  exclude?: string[];
  onUploaded?: (asset: { id: string; url: string }) => void;
  onPick?: (asset: LibraryImage) => void;
};

export const mediaCopy = {
  en: {
    drop: 'Drop files here',
    full: 'Storage full',
    complete: 'Upload complete',
    upload: 'Uploading ',
    of: ' of ',
    invalid: 'Check image format and size (5 MB maximum).',
    remove: 'Delete ',
    confirm: 'Permanently delete ',
    warning: '? This cannot be undone.',
  },
  id: {
    drop: 'Letakkan berkas di sini',
    full: 'Penyimpanan penuh',
    complete: 'Unggahan selesai',
    upload: 'Mengunggah ',
    of: ' dari ',
    invalid: 'Periksa format dan ukuran gambar (maksimal 5 MB).',
    remove: 'Hapus ',
    confirm: 'Hapus ',
    warning: ' secara permanen? Tindakan ini tidak dapat dibatalkan.',
  },
};

export function mediaFeedback(
  locale: string | undefined,
  error: unknown,
  upload: boolean,
) {
  if (locale === 'id')
    return upload
      ? 'Gagal mengunggah gambar. Periksa ukuran dan ruang penyimpanan.'
      : 'Gagal menghapus gambar. Coba lagi.';
  if (error instanceof Error) return error.message;
  return upload ? 'Upload failed' : 'Deletion failed';
}

export function MediaUpload(props: Props) {
  const {
    disabled,
    category,
    label,
    multiple,
    onUploaded,
    onPick = onUploaded,
    exclude,
  } = props;
  const { full, images, rememberUpload } = useStorage();
  const [busy, setBusy] = useState(false);
  const copy = mediaCopy[props.locale === 'id' ? 'id' : 'en'];
  const [message, setMessage] = useState(copy.drop);

  async function upload(files: readonly File[]) {
    setBusy(true);
    props.onBusyChange?.(true);
    try {
      for (const [index, file] of files.entries()) {
        const progress = (percent: number) =>
          setMessage(
            copy.upload +
              (index + 1) +
              copy.of +
              files.length +
              ' · ' +
              percent +
              '%',
          );
        progress(0);
        const asset = await uploadMedia(
          mediaScope(props),
          category,
          file,
          progress,
        );
        if (category !== 'ai_reference') {
          rememberUpload(toLibraryImage(asset, file, category));
        }
        onUploaded?.(asset);
        window.dispatchEvent(new Event('media-change'));
        if (asset.remaining_bytes === 0) {
          setMessage(copy.full);
          return;
        }
      }
      setMessage(copy.complete);
    } catch (error) {
      setMessage(mediaFeedback(props.locale, error, true));
    } finally {
      setBusy(false);
      props.onBusyChange?.(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      <FileInput
        value={[]}
        disabled={disabled || busy || full}
        accept={
          category === 'logo'
            ? ['image/svg+xml', 'image/webp', 'image/png']
            : [...raster]
        }
        multiple={multiple}
        maxSize={maxRaster}
        onValueChange={upload}
        onReject={() => setMessage(copy.invalid)}>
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
            {full ? copy.full : message}
          </span>
        </FileInputDropzone>
      </FileInput>
      {onPick && category !== 'ai_reference' && (
        <MediaPicker
          weddingId={'weddingId' in props ? props.weddingId : undefined}
          choose={onPick}
          disabled={Boolean(disabled || busy)}
          images={images}
          label={label}
          category={category}
          exclude={exclude}
        />
      )}
    </div>
  );
}

export function DeleteMedia(
  props: MediaControl & {
    id: string;
    label: string;
    uses?: LibraryImage['uses'];
    onDeleted?: () => void;
  },
) {
  const { id, label, uses = [], onDeleted, disabled } = props;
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
    props.onBusyChange?.(true);
    try {
      await deleteMedia(
        mediaScope(props),
        id,
        uses.map((use) => use.id),
      );
      setOpen(false);
      onDeleted?.();
    } catch (err) {
      setError(mediaFeedback(props.locale, err, false));
      setBusy(false);
      window.dispatchEvent(new Event('media-change'));
    } finally {
      props.onBusyChange?.(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger
          render={
            <Button
              disabled={disabled || busy}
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
