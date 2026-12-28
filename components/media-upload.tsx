'use client';
import {
  FileInput,
  FileInputDropzone,
  FileInputTrigger,
} from '@ui-sdk/react/file-input';
import { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { deleteMedia, uploadMedia, type MediaScope } from '@/lib/media/client';
import { MediaPicker } from './media-picker';
import { raster, maxRaster, type LibraryImage } from '@/lib/media/common';

const Storage = createContext<{
  full: boolean;
  images: LibraryImage[];
  removed: Set<string>;
}>({
  full: false,
  images: [],
  removed: new Set(),
});
export function StorageProvider({
  full,
  images,
  children,
}: {
  full: boolean;
  images: LibraryImage[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [previous, remember] = useState(images);
  const [removed, setRemoved] = useState(new Set<string>());
  if (previous !== images) {
    remember(images);
    const current = new Set(images.map((image) => image.id));
    const missing = previous.filter((image) => !current.has(image.id));
    if (missing.length)
      setRemoved(new Set([...removed, ...missing.map((image) => image.id)]));
  }
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener('media-change', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('media-change', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [router]);
  return <Storage value={{ full, images, removed }}>{children}</Storage>;
}
function mediaScope(props: MediaScope) {
  return 'studioDesignId' in props
    ? { studioDesignId: props.studioDesignId }
    : { weddingId: props.weddingId };
}
type MediaControl = MediaScope & {
  locale?: string;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
};
type Props = MediaControl & {
  category: Parameters<typeof uploadMedia>[1];
  label: string;
  multiple?: boolean;
  exclude?: string[];
  onUploaded?: (asset: { id: string; url: string }) => void;
  onPick?: (asset: LibraryImage) => void;
};
const mediaCopy = {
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
function mediaFeedback(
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
  const { full, images } = useContext(Storage);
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

export function DeleteMedia(
  props: MediaControl & {
    id: string;
    label: string;
    uses?: LibraryImage['uses'];
    onDeleted?: () => void;
  },
) {
  const { id, label, uses = [], onDeleted, disabled } = props;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const copy = mediaCopy[props.locale === 'id' ? 'id' : 'en'];
  const warning = uses.length
    ? ' This will also remove it from ' +
      uses.map((use) => use.label).join(', ') +
      '.'
    : '';
  const prompt = copy.confirm + label + copy.warning + warning;
  return (
    <>
      <Button
        disabled={disabled || busy}
        variant="destructive"
        data-agent-confirm={prompt}
        size="sm"
        type="button"
        className="h-auto min-h-9 max-w-full whitespace-normal"
        onClick={async () => {
          if (!confirm(prompt)) return;
          setBusy(true);
          props.onBusyChange?.(true);
          try {
            await deleteMedia(
              mediaScope(props),
              id,
              uses.map((use) => use.id),
            );
            onDeleted?.();
          } catch (error) {
            setError(mediaFeedback(props.locale, error, false));
            setBusy(false);
            window.dispatchEvent(new Event('media-change'));
          } finally {
            props.onBusyChange?.(false);
          }
        }}>
        {copy.remove}
        {label}
      </Button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}

// Next keeps inactive editors mounted. Reconcile only assets removed from the
// library so a refresh cannot wipe other drafts or a just-uploaded image.
export function useMediaDraft<T>(
  initial: T | (() => T),
  prune: (value: T, removed: Set<string>) => T,
) {
  const { removed } = useContext(Storage);
  const [previous, remember] = useState(removed);
  const [value, set] = useState(initial);
  if (previous !== removed) {
    remember(removed);
    set((current) => prune(current, removed));
  }
  return [value, set] as const;
}

// Cover and Settings edit the same column. Undefined follows the saved value,
// while null is an explicit detach that must be submitted.
export function useSharingImage(saved: string | null) {
  const [draft, select] = useMediaDraft<string | null | undefined>(
    undefined,
    (id, removed) => (id && removed.has(id) ? undefined : id),
  );
  if (draft === saved) select(undefined);
  return {
    id: draft === undefined ? saved : draft,
    select,
    changes: draft === undefined ? {} : { og_image_media_id: draft },
  };
}

export function usePhoto(initial: string | null) {
  return useMediaDraft(initial, (id, removed) =>
    id && removed.has(id) ? null : id,
  );
}

export function prunePortraits<T extends { photo_media_id?: string | null }>(
  rows: T[],
  removed: Set<string>,
) {
  return rows.map((row) =>
    row.photo_media_id && removed.has(row.photo_media_id)
      ? { ...row, photo_media_id: null }
      : row,
  );
}
